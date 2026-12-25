import {
  type Env,
  shutdownTelemetry,
  startTelemetry as startSharedTelemetry,
  type TelemetryOverrides,
} from "@qalib/observability/telemetry";

import { configSchema } from "../../config/config.schema.js";
import { getServiceVersion, SERVICE_NAME } from "./service-info.js";

export { shutdownTelemetry, type TelemetryOverrides };

/**
 * The server's OpenTelemetry (setup in @qalib/observability). Off unless
 * OTEL_EXPORTER_OTLP_ENDPOINT is set.
 *
 * Must run before Nest, Express and Pino are imported (see main.ts): the
 * instrumentations can only patch modules loaded after this point.
 */
export function startTelemetry(
  env: Env,
  overrides: TelemetryOverrides = {},
): Promise<boolean> {
  // Only the fields telemetry needs: the rest of the config (e.g. a missing
  // DATABASE_URL) is validated later, and must not drop these attributes.
  const config = configSchema
    .pick({ NODE_ENV: true, ROLE: true })
    .safeParse(env);
  return startSharedTelemetry(
    env,
    {
      serviceName: SERVICE_NAME,
      serviceVersion: getServiceVersion(),
      attributes: config.success
        ? {
            "deployment.environment.name": config.data.NODE_ENV,
            "qalib.role": config.data.ROLE,
          }
        : {},
      // Node runs the server from dist: ES modules need the loader hook.
      esmHook: true,
      // Only what we use; database instrumentation comes with the database.
      instrumentations: async () => {
        const [{ ExpressInstrumentation }, { NestInstrumentation }] =
          await Promise.all([
            import("@opentelemetry/instrumentation-express"),
            import("@opentelemetry/instrumentation-nestjs-core"),
          ]);
        return [new ExpressInstrumentation(), new NestInstrumentation()];
      },
    },
    overrides,
  );
}
