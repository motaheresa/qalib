# AGENTS.md

Rules for anyone (human or coding agent) working on this repo.

## What Qalib is

- Open-source (AGPL-3.0-only) service that turns templates into images and PDFs through a REST API and a visual editor.
- One codebase runs both self-hosted and as a public multi-tenant SaaS. The only difference is config and env.
- No Docker.
- Arabic/RTL is a first-class language.

## Stack

- pnpm workspaces + Turborepo.
- TypeScript strict, ESM everywhere (NodeNext).
- Zod.
- `apps/server`: NestJS modular monolith, started by `ROLE=web|worker` (one process per role).
- `apps/web`: Next.js App Router, Tailwind + shadcn/ui.
- Postgres + Drizzle.
- pg-boss queue.
- Pino logging.
- OpenTelemetry, Sentry and metrics: off by default.
- Tests: Vitest, Supertest, Playwright.

## Structure

```text
apps/
  server/src/
    modules/*                 NestJS feature modules
    common/*                  cross-cutting infrastructure (request context,
                              logging, errors, validation, auth guard)
  web/src/
    app/                      Next.js App Router
    features/
    shared/ui/
      atoms/
      molecules/
      organisms/
packages/
  template/
  contracts/
  config/
```

Dependency direction: modules may import from common; common never imports from src/modules/\*.

## Architecture rules

- Next.js is UI only. No business logic in route handlers or server actions. All data comes from the Nest API under `/api` on the same domain.
- Server modules talk only through their exported services. A module never reads another module's tables.
- Every tenant-owned table has `workspace_id`, and every query goes through the data access layer that applies it. A resource from another workspace returns 404, not 403.
- Deny by default: every route requires auth unless marked `@Public()`.
- Errors use RFC 9457 (`application/problem+json`) with a stable `code` and `request_id`.
- Validate all external input and env with Zod. Never trust the client.
- Database: snake_case tables and columns, camelCase in code. Migrations with drizzle-kit, expand/contract for breaking changes.
- Public API IDs are prefixed (`tpl_`, `gen_`, `key_`).
- Secrets live only in env and never appear in logs.
- Think about Arabic/RTL in every UI and rendering change.

## Conventions

- Exact dependency versions.
- Branch: `QAL-<n>-short-name`.
- Commits start with `QAL-<n>:`.
- Squash merge.
- Every feature comes with tests.
- Fill in the PR template.

## Commands

Run from the repo root:

```sh
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm format
pnpm format:check
```

## Working agreement

- Before starting a task, review it against the code and these rules. Raise any better approach, risk or disagreement first, then wait for a decision.
- Do only what the task asks. List out-of-scope work instead of doing it.
- Don't decide libraries, versions, structure or naming that the task doesn't specify.
- Never run destructive commands without asking.
- After finishing, explain what you did, each decision and why, and what to check in review.
