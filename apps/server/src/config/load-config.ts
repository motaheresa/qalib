import { type AppConfig, configSchema } from "./config.schema.js";

export type Env = Record<string, string | undefined>;

export type ParseConfigResult =
  { success: true; config: AppConfig } | { success: false; issues: string[] };

/** Validates the environment and returns every issue, not only the first. */
export function parseConfig(env: Env): ParseConfigResult {
  const result = configSchema.safeParse(env);
  if (result.success) {
    return { success: true, config: result.data };
  }
  return {
    success: false,
    issues: result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    ),
  };
}

/** Returns the config, or prints every issue and exits with code 1. */
export function loadConfigOrExit(env: Env): AppConfig {
  const result = parseConfig(env);
  if (result.success) {
    return result.config;
  }
  console.error(
    [
      "Invalid environment configuration:",
      ...result.issues.map((issue) => `  - ${issue}`),
    ].join("\n"),
  );
  process.exit(1);
}
