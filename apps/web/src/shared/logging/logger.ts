import "server-only";

import { REQUEST_ID_HEADER } from "@qalib/contracts";
import { createLogger, isPrettyLogging } from "@qalib/observability/logger";
import { headers } from "next/headers";

/**
 * The Next server's logger, the same setup as the API server: JSON with
 * secrets redacted, pretty only when NODE_ENV is exactly "development".
 * Next's own lines (startup, compile, request errors) stay as Next writes
 * them.
 */
export const logger = createLogger({
  pretty: isPrettyLogging(process.env.NODE_ENV),
});

export type Logger = typeof logger;

/**
 * The logger for the current request: every line carries its request_id
 * (set by src/proxy.ts), the same id the API server logs.
 */
export async function getRequestLogger(): Promise<Logger> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER);
  return requestId === null ? logger : logger.child({ request_id: requestId });
}
