import { requireTestDatabaseUrl } from "./test-database.js";

/**
 * Runs once before any test file. The suite needs a real Postgres: without
 * TEST_DATABASE_URL the whole run stops here with one clear error, instead of
 * test files failing one by one (or being reported as skipped).
 */
export default function setup(): void {
  requireTestDatabaseUrl();
}
