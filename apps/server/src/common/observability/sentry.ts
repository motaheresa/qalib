import * as Sentry from "@sentry/node";

import type { AppConfig } from "../../config/config.schema.js";
import { getServiceVersion, SERVICE_NAME } from "./service-info.js";

/** Test seam: replace the network transport to inspect what would be sent. */
export interface SentryOverrides {
  transport?: Sentry.NodeOptions["transport"];
}

/**
 * Error tracking for unexpected errors only. Off unless SENTRY_DSN is set.
 * SENTRY_DSN can point to Sentry, a self-hosted Sentry or GlitchTip.
 */
export function initSentry(
  config: AppConfig,
  overrides: SentryOverrides = {},
): boolean {
  if (config.SENTRY_DSN === undefined) {
    return false;
  }
  Sentry.init({
    dsn: config.SENTRY_DSN,
    release: `${SERVICE_NAME}@${getServiceVersion()}`,
    environment: config.NODE_ENV,
    // Every event says which process sent it (web or worker).
    initialScope: { tags: { role: config.ROLE } },
    // Our OpenTelemetry setup owns tracing: Sentry must not register a tracer
    // provider (the v11 default, kept explicit), and tracing stays off
    // (no tracesSampleRate / tracesSampler).
    enableOpenTelemetrySetup: false,
    // We only capture errors by hand, so Sentry doesn't need to transform
    // modules like Express at load time next to OpenTelemetry.
    enableRuntimeChannelInjection: false,
    // No personal data. v11 replaced sendDefaultPii with dataCollection,
    // whose defaults collect user info, cookies, headers, bodies and query.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    ...(overrides.transport !== undefined && {
      transport: overrides.transport,
    }),
  });
  return true;
}

/** Reports an unexpected error (the 500 path), tagged with the request id. */
export function captureUnexpectedError(
  error: unknown,
  requestId: string | undefined,
): void {
  if (!Sentry.isInitialized()) {
    return;
  }
  Sentry.captureException(
    error,
    requestId === undefined ? undefined : { tags: { request_id: requestId } },
  );
}

/** Sends queued events and stops Sentry (no-op when off). */
export async function closeSentry(timeoutMs: number): Promise<void> {
  if (Sentry.isInitialized()) {
    await Sentry.close(timeoutMs);
  }
}
