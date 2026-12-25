# 0015. Docker for distribution and deploy

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-19, QAL-10

## Context

Self-hosters need a simple way to run Qalib, and our own deploy needs reproducible artifacts. Some self-hosters don't use Docker. Development needs fast feedback.

## Decision

- **Two images**: the server (both roles) and the web app.
  - Base: `node:26-slim` (Debian, glibc), pinned by digest.
  - Multi-stage and pruned to production dependencies (`turbo prune`, then `pnpm deploy` for the server and Next's standalone output for the web app).
  - A non-root user, with the code owned by root.
- **A self-hosting compose** ([`deploy/compose.yaml`](../../deploy/compose.yaml)) without a reverse proxy: ports published on `127.0.0.1` only, Postgres not published, and example nginx and Caddy configs in the docs. Migrations run as their own step ([0006](0006-migrations-are-an-explicit-step.md)).
- **Running without Docker stays supported**; the code doesn't depend on Docker.
- **Development runs natively** (`pnpm dev` with a local PostgreSQL). The dev compose added in QAL-19 was removed in QAL-10.

Details: [self-hosting.md](../self-hosting.md).

## Alternatives considered

- **Alpine**: musl breaks native binaries and Chromium.
- **Distroless**: no shell or package manager, which makes debugging and Chromium's system dependencies harder.
- **A reverse proxy inside the compose**: self-hosters already run their own, with their own domains and certificates.
- **A dev compose**: development runs natively, against a Postgres the developer manages.

## Consequences

- Good: one command for self-hosters; the same image for our deploy; Docker's published ports can't open the app to the internet behind the firewall's back.
- Bad: Debian-based images are larger than Alpine ones, and digests need updating by hand.
- Bad: developers install PostgreSQL themselves.
