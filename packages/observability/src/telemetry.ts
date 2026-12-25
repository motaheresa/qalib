import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";

import type { Instrumentation } from "@opentelemetry/instrumentation";
import type { IMetricReader } from "@opentelemetry/sdk-metrics";
import type { SpanProcessor } from "@opentelemetry/sdk-trace";

/** Environment variables, as in process.env. */
export type Env = Record<string, string | undefined>;

/** Test seams: replace the OTLP exporters with in-memory ones. */
export interface TelemetryOverrides {
  spanProcessor?: SpanProcessor;
  metricReader?: IMetricReader;
}

export interface TelemetryOptions {
  /** service.name, unless OTEL_SERVICE_NAME overrides it. */
  serviceName: string;
  serviceVersion: string;
  /** Extra resource attributes; OTEL_RESOURCE_ATTRIBUTES overrides them. */
  attributes?: Record<string, string>;
  /**
   * Register the ESM loader hook (import-in-the-middle), so instrumentations
   * can patch ES modules. For apps Node runs from disk (the server). Off for
   * Next.js, which bundles its server code.
   */
  esmHook: boolean;
  /**
   * Instrumentations besides http and pino, e.g. the server's Express and
   * Nest. A function, so they are loaded only when telemetry is on.
   */
  instrumentations?: () => Promise<Instrumentation[]>;
}

let shutdownProviders: (() => Promise<void>) | undefined;

/**
 * Standard OTEL_TRACES_EXPORTER / OTEL_METRICS_EXPORTER: only "none" is
 * honoured (to turn one signal off, e.g. metrics straight to Prometheus,
 * which accepts no traces). Any other value means OTLP.
 */
function isSignalEnabled(value: string | undefined): boolean {
  return value?.trim().toLowerCase() !== "none";
}

/** The "version" of a package.json, or 0.0.0 without one. */
export function readPackageVersion(packageJsonUrl: URL): string {
  const packageJson = JSON.parse(readFileSync(packageJsonUrl, "utf8")) as {
    version?: string;
  };
  return packageJson.version ?? "0.0.0";
}

/**
 * Starts OpenTelemetry traces and metrics, pushed over OTLP (http/protobuf).
 * Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set: then nothing is started and
 * no SDK module is even loaded.
 *
 * Must run before the modules it instruments are loaded: instrumentations can
 * only patch modules loaded after this point.
 * The exporters read the standard OTEL_EXPORTER_OTLP_* variables themselves.
 */
export async function startTelemetry(
  env: Env,
  options: TelemetryOptions,
  overrides: TelemetryOverrides = {},
): Promise<boolean> {
  const tracesEnabled = isSignalEnabled(env.OTEL_TRACES_EXPORTER);
  const metricsEnabled = isSignalEnabled(env.OTEL_METRICS_EXPORTER);
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT || (!tracesEnabled && !metricsEnabled)) {
    return false;
  }

  if (options.esmHook) {
    // ESM hook (import-in-the-middle): lets instrumentations patch ES modules.
    // module.register() is deprecated in Node 26 in favour of registerHooks(),
    // but this hook is asynchronous and registerHooks() only takes synchronous
    // hooks. Switch once import-in-the-middle ships a registerHooks() version.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);
  }

  const [
    api,
    { AsyncLocalStorageContextManager },
    { getNumberFromEnv, W3CTraceContextPropagator },
    { registerInstrumentations },
    { detectResources, envDetector, resourceFromAttributes },
    { ATTR_SERVICE_INSTANCE_ID, ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION },
    { BatchSpanProcessor, TracerProvider },
    { MeterProvider, PeriodicExportingMetricReader },
    { OTLPTraceExporter },
    { OTLPMetricExporter },
    { HttpInstrumentation },
    { PinoInstrumentation },
    extraInstrumentations,
  ] = await Promise.all([
    import("@opentelemetry/api"),
    import("@opentelemetry/context-async-hooks"),
    import("@opentelemetry/core"),
    import("@opentelemetry/instrumentation"),
    import("@opentelemetry/resources"),
    import("@opentelemetry/semantic-conventions"),
    import("@opentelemetry/sdk-trace"),
    import("@opentelemetry/sdk-metrics"),
    import("@opentelemetry/exporter-trace-otlp-proto"),
    import("@opentelemetry/exporter-metrics-otlp-proto"),
    import("@opentelemetry/instrumentation-http"),
    import("@opentelemetry/instrumentation-pino"),
    options.instrumentations?.() ?? Promise.resolve([]),
  ]);

  // Our attributes first; OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES win.
  const resource = resourceFromAttributes({
    [ATTR_SERVICE_NAME]: options.serviceName,
    [ATTR_SERVICE_VERSION]: options.serviceVersion,
    // One id per process start: tells apart processes of the same service
    // (and the server's web and worker roles). OTEL_RESOURCE_ATTRIBUTES can
    // override it.
    [ATTR_SERVICE_INSTANCE_ID]: randomUUID(),
    ...options.attributes,
  }).merge(detectResources({ detectors: [envDetector] }));

  api.context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  );
  api.propagation.setGlobalPropagator(new W3CTraceContextPropagator());

  const tracerProvider = tracesEnabled
    ? new TracerProvider({
        resource,
        spanProcessors: [
          overrides.spanProcessor ??
            new BatchSpanProcessor({ exporter: new OTLPTraceExporter() }),
        ],
      })
    : undefined;
  if (tracerProvider) {
    api.trace.setGlobalTracerProvider(tracerProvider);
  }

  const meterProvider = metricsEnabled
    ? new MeterProvider({
        resource,
        readers: [
          overrides.metricReader ??
            new PeriodicExportingMetricReader({
              exporter: new OTLPMetricExporter(),
              exportIntervalMillis:
                getNumberFromEnv("OTEL_METRIC_EXPORT_INTERVAL") ?? 60_000,
            }),
        ],
      })
    : undefined;
  if (meterProvider) {
    api.metrics.setGlobalMeterProvider(meterProvider);
  }

  registerInstrumentations({
    instrumentations: [
      new HttpInstrumentation(),
      ...extraInstrumentations,
      // Adds trace_id, span_id and trace_flags to log lines inside a span.
      new PinoInstrumentation(),
    ],
  });

  shutdownProviders = async () => {
    await Promise.all([tracerProvider?.shutdown(), meterProvider?.shutdown()]);
  };
  return true;
}

/** Flushes pending spans and metrics and stops the SDK (no-op when off). */
export async function shutdownTelemetry(): Promise<void> {
  await shutdownProviders?.();
  shutdownProviders = undefined;
}
