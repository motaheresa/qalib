# 0006. Migrations are an explicit step

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-6, QAL-19

## Context

Several processes start at once (two roles, several instances). A failed migration should stop a release, not crash-loop every instance, and the app itself shouldn't need the right to change the schema.

## Decision

- **drizzle-kit generates** SQL migrations in `apps/server/migrations`.
- **Only the migrate command applies them** (`pnpm --filter @qalib/server db:migrate`, or `node dist/migrate.js` in a build), on its own connection and under a Postgres advisory lock, so two runs never apply one migration twice.
- **The app never migrates.** `RUN_MIGRATIONS` was removed (QAL-19). At startup both roles check for pending migrations, read-only, with the same rule as Drizzle's migrator. If any is pending, or the database can't be reached or checked, the process logs one fatal line that names the command, and exits 1.
- **Production uses two users**: a DDL user only for the migrate command (`MIGRATIONS_DATABASE_URL`), and a DML user for the app, which needs read access to the migrations table. One owner role is fine for development, CI and the self-hosting compose.

Details: [database.md](../database.md#migrations).

## Alternatives considered

- **Migrate automatically on startup** (the default until QAL-19): a failed migration crash-loops every instance, there is no release step, and the app needs DDL rights.
- **Connecting as a superuser**: unlimited rights for the app, and for any SQL injection.

## Consequences

- Good: migrations run once per release, before the new code starts; a failure stops the release; the app runs with least privilege.
- Bad: one more step everywhere, development included (`db:migrate` after a pull that brings migrations).
- Bad: a process can't start while the database is unreachable, and breaking schema changes need expand/contract.
