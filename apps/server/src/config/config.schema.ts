import { z } from "zod";

/** A Postgres connection URL. SSL comes from its `sslmode` parameter. */
export const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

/** A whole number of milliseconds, from env (strings) or code. */
const milliseconds = (fallback: number) =>
  z.coerce.number().int().min(1).default(fallback);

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
  // Database: one pool per process. The formula for sizing it is in
  // docs/database.md (every process's pool counts against max_connections).
  DATABASE_URL: postgresUrl,
  // Migrations run with this URL (a user allowed to change the schema) when
  // set; otherwise with DATABASE_URL.
  MIGRATIONS_DATABASE_URL: postgresUrl.optional(),
  // Apply pending migrations at startup (self-hosted). Production sets false
  // and runs them as a release step instead (`pnpm db:migrate`).
  RUN_MIGRATIONS: z.stringbool().default(true),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).default(5),
  // Waiting for a free connection (or for a new one to connect).
  DATABASE_ACQUIRE_TIMEOUT_MS: milliseconds(5_000),
  // An idle connection is closed after this long.
  DATABASE_IDLE_TIMEOUT_MS: milliseconds(30_000),
  // Postgres cancels any statement that runs longer.
  DATABASE_STATEMENT_TIMEOUT_MS: milliseconds(15_000),
  // Postgres ends a session left idle inside an open transaction.
  DATABASE_IDLE_IN_TRANSACTION_TIMEOUT_MS: milliseconds(30_000),
  // Error tracking (Sentry, self-hosted Sentry or GlitchTip). Off when unset.
  SENTRY_DSN: z.url().optional(),
});

export type AppConfig = z.infer<typeof configSchema>;
export type Role = AppConfig["ROLE"];
