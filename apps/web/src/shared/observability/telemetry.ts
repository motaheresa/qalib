import {
  type Env,
  startTelemetry,
  type TelemetryOverrides,
} from "@qalib/observability/telemetry";

import { SERVICE_NAME, SERVICE_VERSION } from "./service";

/**
 * OpenTelemetry for the Next server (setup in @qalib/observability): traces
 * and metrics over OTLP, with the same OTEL_* variables as the API server.
 * Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set. Node.js runtime only; Next
 * creates its own spans through the global tracer provider.
 */
export function startWebTelemetry(
  env: Env,
  nodeEnv: string,
  overrides: TelemetryOverrides = {},
): Promise<boolean> {
  return startTelemetry(
    env,
    {
      serviceName: SERVICE_NAME,
      serviceVersion: SERVICE_VERSION,
      attributes: { "deployment.environment.name": nodeEnv },
      // Next bundles its server code: no ES module loader hook.
      esmHook: false,
    },
    overrides,
  );
}
