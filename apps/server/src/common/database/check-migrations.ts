import { readMigrationFiles } from "drizzle-orm/migrator";
import pg from "pg";
import type { Logger } from "pino";

import {
  DEFAULT_MIGRATIONS_FOLDER,
  logMigrationFailure,
} from "./run-migrations.js";

/** Drizzle's defaults, where migrate() records what it applied. */
const DEFAULT_MIGRATIONS_SCHEMA = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";

/** Visible in pg_stat_activity while the check runs. */
export const MIGRATIONS_CHECK_APPLICATION_NAME = "qalib-migrations-check";

/** What to run when migrations are pending (no deploy tool named here). */
export const MIGRATE_COMMAND_HINT =
  "Run the migrations first: `pnpm --filter @qalib/server db:migrate`, or `node dist/migrate.js` from a build.";

export interface CheckMigrationsOptions {
  /** The app's DATABASE_URL: it only reads the migrations table. */
  databaseUrl: string;
  /** Tests point these at fixtures; the app uses the defaults. */
  migrationsFolder?: string;
  migrationsSchema?: string;
}

/** undefined_table, invalid_schema_name: nothing was ever migrated here. */
function isMissingMigrationsTable(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "42P01" || code === "3F000";
}

/**
 * How many of the folder's migrations the database hasn't applied yet. The
 * same rule as Drizzle's migrate(): a migration is pending when it is newer
 * than the last one recorded in the migrations table. Read-only, on a
 * connection of its own, closed afterwards.
 */
export async function countPendingMigrations(
  options: CheckMigrationsOptions,
): Promise<number> {
  const migrations = readMigrationFiles({
    migrationsFolder: options.migrationsFolder ?? DEFAULT_MIGRATIONS_FOLDER,
  });
  const client = new pg.Client({
    connectionString: options.databaseUrl,
    application_name: MIGRATIONS_CHECK_APPLICATION_NAME,
  });
  await client.connect();
  try {
    const table = `${client.escapeIdentifier(
      options.migrationsSchema ?? DEFAULT_MIGRATIONS_SCHEMA,
    )}.${client.escapeIdentifier(MIGRATIONS_TABLE)}`;
    let lastApplied: number | undefined;
    try {
      const { rows } = await client.query<{ created_at: string }>(
        `SELECT created_at FROM ${table} ORDER BY created_at DESC LIMIT 1`,
      );
      lastApplied =
        rows[0] === undefined ? undefined : Number(rows[0].created_at);
    } catch (error: unknown) {
      if (!isMissingMigrationsTable(error)) {
        throw error;
      }
    }
    return migrations.filter(
      (migration) =>
        lastApplied === undefined || lastApplied < migration.folderMillis,
    ).length;
  } finally {
    await client.end();
  }
}

/**
 * At startup (both roles): the server never applies migrations itself. If any
 * are pending, or the database can't be checked (unreachable, no permission),
 * it logs one fatal line and exits with code 1 instead of running against a
 * schema it doesn't know. The connection URL and password never reach the log.
 */
export async function checkMigrationsOrExit(
  options: CheckMigrationsOptions & { logger: Logger },
): Promise<void> {
  let pending: number;
  try {
    pending = await countPendingMigrations(options);
  } catch (error: unknown) {
    logMigrationFailure(
      options.logger,
      error,
      options.databaseUrl,
      "Could not check the database for pending migrations",
    );
    process.exit(1);
  }

  const logger = options.logger.child({ context: "Migrations" });
  if (pending > 0) {
    logger.fatal(
      { pending },
      `The database has ${String(pending)} pending migration${pending === 1 ? "" : "s"}. ${MIGRATE_COMMAND_HINT}`,
    );
    process.exit(1);
  }
  logger.info("Database migrations are up to date");
}
