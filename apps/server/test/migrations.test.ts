import { fileURLToPath } from "node:url";

import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  logMigrationFailure,
  MIGRATIONS_APPLICATION_NAME,
  runMigrations,
  runMigrationsOrExit,
  UNLOGGABLE_MIGRATION_ERROR,
} from "../src/common/database/run-migrations.js";
import { createLogger } from "../src/common/logging/pino-options.js";
import { MemoryLogs } from "./support/create-test-app.js";
import {
  requireTestDatabaseUrl,
  UNREACHABLE_DATABASE_URL,
} from "./support/test-database.js";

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

/** The test database with a wrong password ("%40" is an encoded "@"). */
const WRONG_PASSWORD = "wrong-Pa55%40word";
function withWrongPassword(url: string): string {
  const parsed = new URL(url);
  parsed.password = WRONG_PASSWORD;
  return parsed.toString();
}

describe("migration failure at startup", () => {
  it.each([
    ["an unreachable database", UNREACHABLE_DATABASE_URL, /ECONNREFUSED/],
    [
      "a wrong password",
      withWrongPassword(databaseUrl),
      /password authentication failed/,
    ],
  ])(
    "with %s: one fatal JSON line (context Migrations), no secrets, exit 1",
    async (_label, url, cause) => {
      const exit = vi.spyOn(process, "exit").mockImplementation(() => {
        throw new Error("process.exit called");
      });
      const logs = new MemoryLogs();
      try {
        await expect(
          runMigrationsOrExit({
            databaseUrl: url,
            migrationsFolder,
            migrationsSchema,
            logger: createLogger({ pretty: false, destination: logs }),
          }),
        ).rejects.toThrow("process.exit called");
        expect(exit).toHaveBeenCalledWith(1);
      } finally {
        // Also clears the recorded calls: assert on them before this.
        exit.mockRestore();
      }

      const lines = logs.lines(); // parses every line as JSON
      expect(lines).toHaveLength(1);
      const [line] = lines;
      expect(line).toMatchObject({
        level: 60, // fatal
        context: "Migrations",
        msg: "Database migrations failed",
      });
      const err = line?.err as {
        type?: string;
        message?: string;
        stack?: string;
      };
      expect(err.type).not.toBe("Object"); // still the driver's error type
      expect(err.message).toMatch(cause);
      expect(err.stack).toBeDefined();

      const text = logs.text();
      expect(text).not.toContain(url);
      const password = new URL(url).password;
      expect(text).not.toContain(password);
      expect(text).not.toContain(decodeURIComponent(password));
    },
  );
});

describe("logMigrationFailure", () => {
  it("never throws: if censoring fails, it logs a generic fatal line without secrets", () => {
    const url = "postgres://app:s3cr3t-pw@db.internal:5432/qalib";
    const error = new Error(`failed on ${url}`);
    // Reading this property throws, so censoring the error fails.
    Object.defineProperty(error, "detail", {
      enumerable: true,
      get(): never {
        throw new Error(`getter failed for ${url}`);
      },
    });
    const logs = new MemoryLogs();

    expect(() => {
      logMigrationFailure(
        createLogger({ pretty: false, destination: logs }),
        error,
        url,
      );
    }).not.toThrow();

    const lines = logs.lines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      level: 60,
      context: "Migrations",
      msg: "Database migrations failed",
      err: { message: UNLOGGABLE_MIGRATION_ERROR },
    });
    expect(logs.text()).not.toContain("s3cr3t-pw");
    expect(logs.text()).not.toContain("db.internal");
  });
});
