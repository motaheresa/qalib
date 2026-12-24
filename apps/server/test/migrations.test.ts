import { fileURLToPath } from "node:url";

import pg from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  MIGRATIONS_APPLICATION_NAME,
  runMigrations,
} from "../src/common/database/run-migrations.js";
import { createLogger } from "../src/common/logging/pino-options.js";
import { MemoryLogs } from "./support/create-test-app.js";
import { requireTestDatabaseUrl } from "./support/test-database.js";

const databaseUrl = requireTestDatabaseUrl();
const migrationsFolder = fileURLToPath(
  new URL("./fixtures/migrations", import.meta.url),
);
// Test-owned schemas only: dropped before and after, nothing else is touched.
const migrationsSchema = "qalib_test_migrations";
const fixtureSchema = "qalib_test_fixture";

async function query<Row extends pg.QueryResultRow>(
  text: string,
): Promise<Row[]> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    return (await client.query<Row>(text)).rows;
  } finally {
    await client.end();
  }
}

async function dropTestSchemas(): Promise<void> {
  await query(
    `DROP SCHEMA IF EXISTS ${migrationsSchema}, ${fixtureSchema} CASCADE`,
  );
}

function run(logs = new MemoryLogs()): Promise<void> {
  return runMigrations({
    databaseUrl,
    migrationsFolder,
    migrationsSchema,
    logger: createLogger({ pretty: false, destination: logs }),
  });
}

async function appliedMigrations(): Promise<number> {
  const [row] = await query<{ count: number }>(
    `SELECT count(*)::int AS count FROM ${migrationsSchema}.__drizzle_migrations`,
  );
  return row?.count ?? 0;
}

describe("migration runner", () => {
  beforeEach(dropTestSchemas);
  afterAll(dropTestSchemas);

  it("applies each migration once when two runners start together (advisory lock)", async () => {
    // Like web and worker starting at the same time.
    await Promise.all([run(), run()]);

    expect(await appliedMigrations()).toBe(1);
    const [table] = await query<{ name: string | null }>(
      `SELECT to_regclass('${fixtureSchema}.things')::text AS name`,
    );
    expect(table?.name).toBe(`${fixtureSchema}.things`);
  });

  it("finds nothing to do on a later run", async () => {
    await run();
    await run();

    expect(await appliedMigrations()).toBe(1);
  });

  it("logs through Pino as JSON lines, with the Migrations context", async () => {
    const logs = new MemoryLogs();

    await run(logs);

    // lines() parses every line as JSON: a plain-text line would throw.
    expect(logs.lines()).toEqual([
      expect.objectContaining({
        level: 30,
        context: "Migrations",
        msg: "Applying database migrations",
      }),
      expect.objectContaining({
        level: 30,
        context: "Migrations",
        msg: "Database migrations are up to date",
      }),
    ]);
  });

  it("uses a connection of its own and closes it afterwards", async () => {
    await run();

    const open = await query<{ count: number }>(
      `SELECT count(*)::int AS count FROM pg_stat_activity
       WHERE application_name = '${MIGRATIONS_APPLICATION_NAME}'`,
    );
    expect(open[0]?.count).toBe(0);
  });
});
