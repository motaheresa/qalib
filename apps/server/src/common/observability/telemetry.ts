import { randomUUID } from "node:crypto";
import { register } from "node:module";

import type { IMetricReader } from "@opentelemetry/sdk-metrics";
import type { SpanProcessor } from "@opentelemetry/sdk-trace";

import { configSchema } from "../../config/config.schema.js";
import type { Env } from "../../config/load-config.js";
import { getServiceVersion, SERVICE_NAME } from "./service-info.js";

/** Test seams: replace the OTLP exporters with in-memory ones. */
export interface TelemetryOverrides {
  spanProcessor?: SpanProcessor;
  metricReader?: IMetricReader;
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

/**
 * Starts OpenTelemetry traces and metrics, pushed over OTLP (http/protobuf).
 * Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set: then nothing is started and
 * no SDK module is even loaded.
 *
 * Must run before Nest, Express and Pino are imported (see main.ts): the
 * instrumentations can only patch modules loaded after this point.
 * The exporters read the standard OTEL_EXPORTER_OTLP_* variables themselves.
 */
export async function startTelemetry(
  env: Env,
  overrides: TelemetryOverrides = {},
): Promise<boolean> {
  const tracesEnabled = isSignalEnabled(env.OTEL_TRACES_EXPORTER);
  const metricsEnabled = isSignalEnabled(env.OTEL_METRICS_EXPORTER);
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT || (!tracesEnabled && !metricsEnabled)) {
    return false;
  }

  // ESM hook (import-in-the-middle): lets instrumentations patch ES modules.
  // module.register() is deprecated in Node 26 in favour of registerHooks(),
  // but this hook is asynchronous and registerHooks() only takes synchronous
  // hooks. Switch once import-in-the-middle ships a registerHooks() version.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  register("@opentelemetry/instrumentation/hook.mjs", import.meta.url);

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
    { ExpressInstrumentation },
    { NestInstrumentation },
    { PinoInstrumentation },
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
    import("@opentelemetry/instrumentation-express"),
    import("@opentelemetry/instrumentation-nestjs-core"),
    import("@opentelemetry/instrumentation-pino"),
  ]);

  // Our attributes first; OTEL_SERVICE_NAME and OTEL_RESOURCE_ATTRIBUTES win.
  // Only the fields telemetry needs: the rest of the config (e.g. a missing
  // DATABASE_URL) is validated later, and must not drop these attributes.
  const config = configSchema
    .pick({ NODE_ENV: true, ROLE: true })
    .safeParse(env);
  const resource = resourceFromAttributes({
    [ATTR_SERVICE_NAME]: SERVICE_NAME,
    [ATTR_SERVICE_VERSION]: getServiceVersion(),
    // One id per process start: tells apart web and worker processes (and
    // instances of the same role). OTEL_RESOURCE_ATTRIBUTES can override it.
    [ATTR_SERVICE_INSTANCE_ID]: randomUUID(),
    ...(config.success && {
      "deployment.environment.name": config.data.NODE_ENV,
      "qalib.role": config.data.ROLE,
    }),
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

  // Only what we use; database instrumentation comes with the database.
  registerInstrumentations({
    instrumentations: [
      new HttpInstrumentation(),
      new ExpressInstrumentation(),
      new NestInstrumentation(),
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
