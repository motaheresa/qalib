# 0002. Monorepo and tooling

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-2, QAL-11, QAL-7

## Context

Qalib is one product made of a server, a web app and shared packages (contracts, config, observability, template). The server and the web app share types such as the error contract, which must not drift between them. Supply-chain risk grows with every dependency and every install script it runs.

## Decision

- **pnpm workspaces + Turborepo.** `apps/*` and `packages/*` live in one repo; Turborepo runs each package's `build`, `lint`, `typecheck` and `test`, in dependency order and cached.
- **TypeScript strict**, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and friends, from `packages/config/tsconfig.base.json`.
- **ESM everywhere** (`"type": "module"`). The server (Nest included) and the packages use `module`/`moduleResolution: NodeNext`, with `.js` extensions in imports. The web app uses `ESNext` with `Bundler` resolution, which Next requires.
- **Exact dependency versions** (`saveExact`), the Node version pinned in `.nvmrc` (`engineStrict`). Dependency upgrades go in their own PR.
- **Dependencies' install scripts are denied by default.** `allowBuilds` in [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) lists every dependency with one; all are denied today (`@swc/core`, `esbuild`, `@parcel/watcher`), because each only checks or builds a native binary that a platform optional dependency already provides. A script is allowed by name, only when needed.

## Alternatives considered

- **Nx**: heavier than we need (its own project configuration, generators and plugins). Turborepo only runs the scripts each package already has.
- **Separate repositories** for the server, the web app and the contracts: the shared contracts would drift, and one change would need coordinated releases across repos.
- **CommonJS for Nest**: two module systems in one repo, and more ESM-only dependencies every year.

## Consequences

- Good: one PR changes the contracts, the server and the web app together; installs are reproducible; Turbo skips unchanged work.
- Good: a new install script can't run silently: it needs an `allowBuilds` decision.
- Bad: ESM in Nest needs `.js` extensions in imports, and dynamic imports where load order matters (telemetry in `main.ts`).
- Bad: the web app resolves modules differently (`Bundler`) from the rest of the repo.
