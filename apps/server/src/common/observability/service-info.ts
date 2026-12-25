import { readPackageVersion } from "@qalib/observability/telemetry";

/** Default service name, overridden by OTEL_SERVICE_NAME for telemetry. */
export const SERVICE_NAME = "qalib-server";

let cachedVersion: string | undefined;

/**
 * The server's version, from apps/server/package.json. The relative path is
 * the same from src/common/observability (tests) and dist/common/observability.
 */
export function getServiceVersion(): string {
  cachedVersion ??= readPackageVersion(
    new URL("../../../package.json", import.meta.url),
  );
  return cachedVersion;
}
