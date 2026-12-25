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
}
