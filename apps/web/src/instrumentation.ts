import * as Sentry from "@sentry/nextjs";

/** Runs once when the Next server starts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { validateEnvOrExit } = await import("./shared/config/env-schema");
  const env = validateEnvOrExit(process.env);

  const { startWebTelemetry } =
    await import("./shared/observability/telemetry");
  await startWebTelemetry(process.env, env.NODE_ENV);

  const { initServerSentry } =
    await import("./shared/observability/sentry-server");
  initServerSentry(env.SENTRY_DSN, env.NODE_ENV);
}

// Unexpected errors while rendering or in route handlers (a no-op while
// Sentry is off).
export const onRequestError = Sentry.captureRequestError;
