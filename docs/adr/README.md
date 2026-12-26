# Architecture decision records

An architecture decision record (ADR) is a short note that records one architectural decision: the problem, what we chose, what we rejected and why, and what follows from it. The code shows _what_ we built; ADRs keep _why_, so a later change can start from the reasons instead of guessing them.

## Rules

- **One decision per file**: `NNNN-kebab-title.md`, numbered from `0001`, with the sections in [template.md](template.md).
- **Short and factual.** An ADR records a decision; it doesn't re-document the code. Link to the `docs/` pages that hold the details.
- **Never edited after merge**, except to set its status to `Superseded by NNNN`. A changed decision gets a new ADR that supersedes the old one.
- **One ADR in the same PR as the change.** A task that makes an architectural decision adds its ADR in that PR.
- **Date** is the date the decision was implemented in its current form (from git history). **Implemented in** lists the task keys (e.g. `QAL-6`).
- **No links to our Jira site** in the repo. Task keys are fine.

A test in `packages/config/test/adr.test.ts` checks the index below against the files.

## Index

| Number                                                  | Title                                       | Status   |
| ------------------------------------------------------- | ------------------------------------------- | -------- |
| [0001](0001-record-architecture-decisions.md)           | Record architecture decisions               | Accepted |
| [0002](0002-monorepo-and-tooling.md)                    | Monorepo and tooling                        | Accepted |
| [0003](0003-modular-monolith-one-process-per-role.md)   | Modular monolith, one process per role      | Accepted |
| [0004](0004-web-app-nextjs-ui-only.md)                  | Web app: Next.js as its own server, UI only | Accepted |
| [0005](0005-database-access-postgresql-with-drizzle.md) | Database access: PostgreSQL with Drizzle    | Accepted |
| [0006](0006-migrations-are-an-explicit-step.md)         | Migrations are an explicit step             | Accepted |
| [0007](0007-configuration.md)                           | Configuration                               | Accepted |
| [0008](0008-errors-rfc-9457-problem-details.md)         | Errors: RFC 9457 problem details            | Accepted |
| [0009](0009-api-layout-and-health-checks.md)            | API layout and health checks                | Accepted |
| [0010](0010-routes-are-private-by-default.md)           | Routes are private by default               | Accepted |
| [0011](0011-observability.md)                           | Observability                               | Accepted |
| [0012](0012-module-and-feature-boundaries.md)           | Module and feature boundaries               | Accepted |
| [0013](0013-ci-jobs-and-the-ci-gate.md)                 | CI: jobs by purpose and one gate            | Accepted |
| [0014](0014-i18n-and-rtl-from-day-one.md)               | i18n and RTL from day one                   | Accepted |
| [0015](0015-docker-for-distribution-and-deploy.md)      | Docker for distribution and deploy          | Accepted |
| [0016](0016-license-agpl-3-0-only.md)                   | License: AGPL-3.0-only                      | Accepted |
| [0017](0017-releases.md)                                | Releases                                    | Accepted |
