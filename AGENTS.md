# AGENTS.md

Rules for anyone (human or coding agent) working on this repo.

## What Qalib is

- Open-source (AGPL-3.0-only) service that turns templates into images and PDFs through a REST API and a visual editor.
- One codebase runs both self-hosted and as a public multi-tenant SaaS. The only difference is config and env.
- Docker for distribution and deploy; development runs natively (`pnpm dev` with a local PostgreSQL). The code must not depend on Docker, and the non-Docker path stays supported.
- Arabic/RTL is a first-class language.

## Stack

- pnpm workspaces + Turborepo.
- TypeScript strict, ESM everywhere: NodeNext for the server and the packages, Bundler resolution in the web app (Next requires it).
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
    app/[locale]/             Next.js App Router (routes and layouts)
    features/<name>/          components, hooks, api, messages, index.ts
    i18n/                     next-intl routing, navigation, messages
    shared/                   used by every feature, never imports features
      ui/atoms/               shadcn/ui primitives
      ui/molecules/
      ui/organisms/
      api/                    the typed API client
    proxy.ts                  locale routing (Next 16 request proxy)
packages/
  template/
  contracts/
  config/
```

Dependency direction: modules may import from common; common never imports from src/modules/\*.

## Architecture rules

- Next.js is UI only. No business logic in route handlers or server actions. All data comes from the Nest API under `/api` on the same domain.
- Server modules talk only through their exported services. A module never reads another module's tables. See "Module boundaries".
- Every tenant-owned table has `workspace_id`, and every query goes through the data access layer that applies it. A resource from another workspace returns 404, not 403.
- Deny by default: every route requires auth unless marked `@Public()`.
- Errors use RFC 9457 (`application/problem+json`) with a stable `code` and `request_id`.
- Validate all external input and env with Zod. Never trust the client.
- Database: snake_case tables and columns, camelCase in code. Migrations with drizzle-kit, expand/contract for breaking changes.
- Public API IDs are prefixed (`tpl_`, `gen_`, `key_`).
- Secrets live only in env and never appear in logs.
- Think about Arabic/RTL in every UI and rendering change.

## Module boundaries

Checked by dependency-cruiser in `pnpm lint` (rules in `packages/config/dependency-cruiser.mjs`), except where marked "review".

- Each module in `apps/server/src/modules/<name>/` has an `index.ts`: its public API. It re-exports only the Nest module (`<name>.module.ts`), the service other modules may use (`<name>.service.ts`) and public types (`*.types.ts`).
- Everything outside a module imports it only from its `index.ts`, never from a file inside it.
- A module's Nest `exports` holds only that service (review).
- Tables are private: never import another module's `*.schema.ts`, and never query another module's tables with raw SQL (review). Use that module's service.
- No dependency cycles between modules.
- `src/common` never imports from `src/modules`. `main.ts` imports only the env loader and telemetry. `packages/contracts` imports no Node built-ins and no `@nestjs/*`.
- Web: each feature in `apps/web/src/features/<name>/` has an `index.ts`, its public API. Other code imports a feature only from `@/features/<name>`, never from a file inside it. `src/shared` never imports `src/features`.

## Web: i18n and RTL

- Every route has a locale prefix (`/en`, `/ar`). Link and redirect with `@/i18n/navigation`, not `next/link`, so the prefix stays.
- No hard-coded user-visible text. Each feature keeps its messages in `messages/en.json` and `messages/ar.json`. Add every key to both: typecheck fails on a missing or wrong key.
- Messages are ICU. Use `plural` for counts (Arabic has six forms: zero, one, two, few, many, other) and `select` for codes.
- `<html lang dir>` comes from the locale. Never set the direction by hand.
- Logical Tailwind classes only: `ms-`/`me-`, `ps-`/`pe-`, `inset-s-`/`inset-e-`, `text-start`/`text-end`, `rounded-s`/`rounded-e`, `border-s`/`border-e`. Lint (`qalib/no-physical-tailwind-classes`) fails on physical ones and fixes them.
- Data comes only from the Nest API: server components use `serverApi` (server-only), client components use `browserApi` (`/api`). Nothing secret goes in `NEXT_PUBLIC_*`.

## Conventions

- Exact dependency versions. Dependency upgrades go in their own PR.
- Branch: `QAL-<n>-short-name`.
- Commits start with `QAL-<n>:`.
- Squash merge.
- Every feature comes with tests.
- Fill in the PR template.

## Architecture decisions

Architecture decisions are recorded as ADRs in `docs/adr/` (rules and index: `docs/adr/README.md`). Read the ones that cover what you change.

- A task that makes an architectural decision adds its ADR in the same PR, from `docs/adr/template.md`.
- A merged ADR is never edited, except to mark it `Superseded by NNNN`. A changed decision gets a new ADR that supersedes the old one.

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
