import * as Sentry from "@sentry/nextjs";

import { sharedSentryOptions } from "@/shared/observability/sentry-options";

// Error monitoring in the browser. NEXT_PUBLIC_SENTRY_DSN is inlined at build
// time: without it (e.g. the published images), Sentry stays off.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn !== undefined && dsn !== "") {
  Sentry.init({
    ...sharedSentryOptions(dsn, process.env.NODE_ENV),
    // @sentry/nextjs adds browser tracing by default: errors only here.
    integrations: (defaults) =>
      defaults.filter((integration) => integration.name !== "BrowserTracing"),
  });
}
