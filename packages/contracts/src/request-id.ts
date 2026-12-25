/**
 * The request id that follows one request through nginx, the web app and the
 * API. Each side reuses a valid incoming id, or makes a new one, so the same
 * id shows up in every log line and error report of that request.
 */
export const REQUEST_ID_HEADER = "X-Request-Id";

// The Web Crypto global (browsers, Node.js, edge runtimes). Declared here
// because this package uses neither DOM nor Node types.
declare const crypto: { randomUUID(): string };

// Only short, header-safe ids from outside are trusted.
const VALID_REQUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Reuses a valid incoming request id, or generates a new one. */
export function resolveRequestId(incoming: string | null | undefined): string {
  return typeof incoming === "string" && VALID_REQUEST_ID.test(incoming)
    ? incoming
    : crypto.randomUUID();
}
