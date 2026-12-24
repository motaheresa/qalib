-- Test-only migration (see test/migrations.test.ts). Everything lives in the
-- qalib_test_fixture schema, which the tests drop afterwards.
CREATE SCHEMA IF NOT EXISTS "qalib_test_fixture";
--> statement-breakpoint
CREATE TABLE "qalib_test_fixture"."things" ("id" integer PRIMARY KEY);
--> statement-breakpoint
-- Keeps the migration running for a moment, so two runners started together
-- really overlap: without the advisory lock the second CREATE TABLE fails.
SELECT pg_sleep(0.5);
