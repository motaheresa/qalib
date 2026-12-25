import * as Sentry from "@sentry/nextjs";

import { sharedSentryOptions } from "./sentry-options";

/**
 * Error monitoring for the Next server, from SENTRY_DSN in the runtime env.
 * Off without it. Only unexpected errors reach it (onRequestError in
 * src/instrumentation.ts): an API error answered by Nest is shown on the
 * page and not reported again, since Nest already reports its own.
 */
export function initServerSentry(
  dsn: string | undefined,
  environment: string,
): boolean {
  if (dsn === undefined) {
    return false;
  }
  Sentry.init({
    ...sharedSentryOptions(dsn, environment),
    // Our OpenTelemetry setup owns tracing. @sentry/nextjs registers its own
    // tracer provider by default (unlike @sentry/node): turn that off.
    enableOpenTelemetrySetup: false,
  });
  return true;
}
