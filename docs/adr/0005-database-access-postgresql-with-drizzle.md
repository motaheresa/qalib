# 0005. Database access: PostgreSQL with Drizzle

- Status: Accepted
- Date: 2026-12-24
- Implemented in: QAL-6

## Context

Our features need a lot of SQL: guarded state transitions, advisory locks, and jobs written in the same transaction as the data they belong to. Every tenant-owned query must be scoped by `workspace_id` (AGENTS.md).

## Decision

- **PostgreSQL**, accessed with **Drizzle ORM** over node-postgres.
- **snake_case in the database, camelCase in code**, through Drizzle's `casing: "snake_case"` (in the app and in `drizzle.config.ts`).
- **Schema files per module** (`src/modules/<name>/*.schema.ts`), private to that module ([0012](0012-module-and-feature-boundaries.md)).
- **One pool per process**, with its size and timeouts from env (`DATABASE_POOL_MAX`, `DATABASE_*_TIMEOUT_MS`).

Details: [database.md](../database.md).

## Alternatives considered

- **Prisma**: less control over the SQL and the transactions we need.

## Consequences

- Good: queries stay close to SQL and typed; transactions and locks are fully available.
- Bad: more SQL written by hand, and casing has to be configured in both the app and drizzle-kit.
