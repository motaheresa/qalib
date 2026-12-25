import { SERVICE_NAME, SERVICE_VERSION } from "./service";

/**
 * Sentry options shared by the Next server and the browser: error monitoring
 * only, no personal data. No tracesSampleRate (no tracing), no replay, no
 * logs, no profiling.
 */
export function sharedSentryOptions(dsn: string, environment: string) {
  return {
    dsn,
    release: `${SERVICE_NAME}@${SERVICE_VERSION}`,
    environment,
    // v11 collects user info, cookies, headers, bodies and query strings
    // unless told otherwise: collect none of it.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    // No sentry-trace / baggage headers on outgoing requests: no tracing.
    tracePropagationTargets: [],
  };
}
