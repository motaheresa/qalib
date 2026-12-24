import { readFileSync } from "node:fs";

/** Default service name, overridden by OTEL_SERVICE_NAME for telemetry. */
export const SERVICE_NAME = "qalib-server";

let cachedVersion: string | undefined;

/**
 * The server's version, from apps/server/package.json. The relative path is
 * the same from src/common/observability (tests) and dist/common/observability.
 */
export function getServiceVersion(): string {
  if (cachedVersion === undefined) {
    const packageJson = JSON.parse(
      readFileSync(new URL("../../../package.json", import.meta.url), "utf8"),
    ) as { version?: string };
    cachedVersion = packageJson.version ?? "0.0.0";
  }
  return cachedVersion;
}
