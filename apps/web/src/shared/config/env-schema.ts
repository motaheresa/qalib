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

/**
 * Validates the environment once at startup (see src/instrumentation.ts).
 * On invalid input it prints every issue and exits with code 1, like the
 * server: a misconfigured app must not start.
 */
export function validateEnvOrExit(env: Env): WebEnv {
  const parsed = parseEnv(env);
  if (!parsed.ok) {
    console.error(
      [
        "Invalid environment configuration:",
        ...parsed.issues.map((issue) => `  - ${issue}`),
      ].join("\n"),
    );
    process.exit(1);
  }
  return parsed.env;
}
