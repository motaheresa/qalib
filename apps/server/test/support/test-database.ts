/**
 * The real Postgres the integration tests use. Missing means the test run
 * fails with this message; tests are never skipped silently.
 */
export function requireTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (url === undefined || url === "") {
    throw new Error(
      "TEST_DATABASE_URL is not set: create a test database (see CONTRIBUTING.md) " +
        "and set TEST_DATABASE_URL in apps/server/.env or in the environment.",
    );
  }
  return url;
}

/** A Postgres URL nothing listens on, to simulate a database that is down. */
export const UNREACHABLE_DATABASE_URL =
  "postgres://qalib:qalib@127.0.0.1:1/qalib_unreachable";
