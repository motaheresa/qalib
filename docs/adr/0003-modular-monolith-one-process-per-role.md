# 0003. Modular monolith, one process per role

- Status: Accepted
- Date: 2026-12-24
- Implemented in: QAL-11, QAL-6

## Context

Rendering will run untrusted templates in Chromium. It has to be isolatable (its own Linux user and memory limit) and must not take the API down when it crashes or runs out of memory. The same code serves self-hosters and the public multi-tenant service; only config differs. The team is small.

## Decision

- **One NestJS app**, `apps/server`, holds every feature module. Its internal boundaries are enforced by tooling ([0012](0012-module-and-feature-boundaries.md)).
- **One role per process**, chosen by `ROLE`, required, with no default:
  - `web`: the HTTP API (`NestFactory.create`);
  - `worker`: background jobs, no HTTP server (`NestFactory.createApplicationContext`).
- Run one process, or one container, per role, from the same build. See [database.md](../database.md) and [self-hosting.md](../self-hosting.md).

## Alternatives considered

- **The worker inside the web process**: Chromium's crashes and memory use would hit the API, and the worker couldn't be isolated.
- **`ROLE=all`** (removed in QAL-6): shared memory and crashes, two Nest contexts in one process with duplicate database pools, and in conflict with isolating the worker.
- **Separate services**: too early. Network contracts, separate deploys and data ownership across services, before we need any of them.

## Consequences

- Good: the worker can be isolated and scaled on its own; there is still one codebase, one build and one image.
- Bad: one database pool per process, so connections add up ([database.md](../database.md#how-many-connections-you-need)).
- Bad: more memory than a single process, and process managers or Compose run several processes.
