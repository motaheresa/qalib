import type { DestinationStream } from "pino";
import type { z } from "zod";

import {
  createLogger,
  isPrettyLogging,
} from "../common/logging/pino-options.js";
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

export interface LoadConfigOptions<Schema extends z.ZodType> {
  /** Defaults to the server's schema; the migrations script passes its own. */
  schema?: Schema;
  /** Where the error line goes. Only tests set it, to read it back. */
  logDestination?: DestinationStream;
}

/**
 * Returns the config, or logs every issue and exits with code 1.
 * The error is one Pino line at level fatal, like every other log line, so
 * production log tools can parse it and alert on it. It is pretty only when
 * NODE_ENV is exactly "development" (raw env: the config itself is invalid).
 */
export function loadConfigOrExit<
  Schema extends z.ZodType = typeof configSchema,
>(env: Env, options: LoadConfigOptions<Schema> = {}): z.output<Schema> {
  const result = parseConfig(env, options.schema);
  if (result.success) {
    return result.config;
  }
  const logger = createLogger({
    pretty: isPrettyLogging(env.NODE_ENV),
    ...(options.logDestination !== undefined && {
      destination: options.logDestination,
    }),
  });
  logger.fatal(
    { context: "Config", issues: result.issues },
    "Invalid environment configuration",
  );
  process.exit(1);
}
