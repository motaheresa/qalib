import type { z } from "zod";

import { type AppConfig, configSchema } from "./config.schema.js";

export type Env = Record<string, string | undefined>;

export type ParseConfigResult<Config = AppConfig> =
  { success: true; config: Config } | { success: false; issues: string[] };

/**
 * Validates the environment and returns every issue, not only the first.
 * The schema defaults to the server's; the migrations script passes its own.
 */
export function parseConfig<Schema extends z.ZodType = typeof configSchema>(
  env: Env,
  schema?: Schema,
): ParseConfigResult<z.output<Schema>> {
  const result = (schema ?? configSchema).safeParse(env);
  if (result.success) {
    return { success: true, config: result.data as z.output<Schema> };
  }
  return {
    success: false,
    issues: result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    ),
  };
}

/** Returns the config, or prints every issue and exits with code 1. */
export function loadConfigOrExit<
  Schema extends z.ZodType = typeof configSchema,
>(env: Env, schema?: Schema): z.output<Schema> {
  const result = parseConfig(env, schema);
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
