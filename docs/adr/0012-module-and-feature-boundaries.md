# 0012. Module and feature boundaries

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-14, QAL-7

## Context

The server will grow to many modules and the web app to many features. Coupling between them is cheap to prevent and expensive to undo; conventions alone erode.

## Decision

Architecture rules are enforced by **dependency-cruiser in each package's `lint`**, all in one config, [`packages/config/dependency-cruiser.mjs`](../../packages/config/dependency-cruiser.mjs):

- A **server module** or a **web feature** is used only through its `index.ts`. A module's `index.ts` re-exports only its Nest module, its service and `*.types.ts`.
- **Tables are private** to their module: no importing another module's `*.schema.ts`. (Raw SQL on another module's tables is caught in review.)
- **No cycles between server modules.**
- `src/common` (server) and `src/shared` (web) never import modules or features.
- `@qalib/contracts` stays free of Node built-ins and NestJS.
- The server's `main.ts` imports only the env loader and telemetry.

The rules are tested on fixtures in `packages/config`; each app checks that its own code passes, with every import resolved. Details: [CONTRIBUTING.md](../../CONTRIBUTING.md#module-boundaries).

## Alternatives considered

- **ESLint rules only** (`no-restricted-imports`): no cycle detection, and the rules end up scattered across packages.
- **Conventions without tooling**: they erode as the codebase grows.

## Consequences

- Good: boundary violations fail lint and CI, with a message that says what to do instead.
- Bad: new folders or packages may need new rules, and web features have no cycle rule yet.
