import {
  createLogger,
  type CreateLoggerOptions,
  isPrettyLogging,
} from "@qalib/observability/logger";
import { z } from "zod";

/**
 * Shape, allowed values and defaults of the web app's environment.
 * Server-side only: nothing here is NEXT_PUBLIC_, so none of it reaches the
 * browser bundle. .env.example documents it.
 */
export const envSchema = z.object({
  // Secure by default, like the server.
  NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
  // Where server-side code reaches the Nest API. Browser code never uses it:
  // it calls /api on the same domain (nginx in production, a dev rewrite).
  API_INTERNAL_URL: z
    .url({ protocol: /^https?$/ })
    .default("http://127.0.0.1:3000"),
  // Error monitoring for the Next server (Sentry, self-hosted Sentry or
  // GlitchTip). Off when unset. The browser's DSN is NEXT_PUBLIC_SENTRY_DSN,
  // read at build time.
  SENTRY_DSN: z.url().optional(),
});

export type WebEnv = z.infer<typeof envSchema>;

type Env = Record<string, string | undefined>;

export type ParsedEnv =
  { ok: true; env: WebEnv } | { ok: false; issues: string[] };

export function parseEnv(env: Env): ParsedEnv {
  const result = envSchema.safeParse(env);
  if (result.success) {
    return { ok: true, env: result.data };
  }
  return {
    ok: false,
    issues: result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    ),
  };
}

export interface ValidateEnvOptions {
  /** Where the error line goes. Only tests set it, to read it back. */
  logDestination?: CreateLoggerOptions["destination"];
}

/**
 * Validates the environment once at startup (see src/instrumentation.ts).
 * On invalid input it logs every issue as one Pino line at level fatal and
 * exits with code 1, like the server: a misconfigured app must not start.
 * The line is pretty only when NODE_ENV is exactly "development" (raw env:
 * the config itself is invalid).
 */
export function validateEnvOrExit(
  env: Env,
  options: ValidateEnvOptions = {},
): WebEnv {
  const parsed = parseEnv(env);
  if (!parsed.ok) {
    const logger = createLogger({
      pretty: isPrettyLogging(env.NODE_ENV),
      ...(options.logDestination !== undefined && {
        destination: options.logDestination,
      }),
    });
    logger.fatal(
      { context: "Config", issues: parsed.issues },
      "Invalid environment configuration",
    );
    process.exit(1);
  }
  return parsed.env;
}
