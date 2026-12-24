import { z } from "zod";

/**
 * Shape, allowed values and defaults of the server's environment.
 * This schema is the single source of truth; .env.example documents it.
 */
export const configSchema = z.object({
  // Secure by default: without an explicit value the server runs as production.
  NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
  // One process per role (the worker runs isolated, under its own user and
  // memory limit). No default: every process must say what it is.
  ROLE: z.enum(["web", "worker"]),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  // Localhost only by default; binding to all interfaces is an explicit choice.
  HOST: z.string().min(1).default("127.0.0.1"),
  // Error tracking (Sentry, self-hosted Sentry or GlitchTip). Off when unset.
  SENTRY_DSN: z.url().optional(),
});

export type AppConfig = z.infer<typeof configSchema>;
export type Role = AppConfig["ROLE"];
