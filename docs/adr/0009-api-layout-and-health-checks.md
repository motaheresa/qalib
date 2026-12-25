# 0009. API layout and health checks

- Status: Accepted
- Date: 2026-12-24
- Implemented in: QAL-11, QAL-6

## Context

The API shares its domain with the web app ([0004](0004-web-app-nextjs-ui-only.md)). The public API, used with API keys, has to evolve without breaking integrations, while the dashboard deploys together with the server. Process managers and orchestrators need to know whether a process is alive and whether it can serve.

## Decision

- **Everything under `/api`.**
- **URI versioning** for the public API used with API keys (`/api/v1/...`). There is no default version: dashboard-only endpoints and health are version-neutral, since the web app and the server deploy together.
- **Health**: `GET /api/health` is liveness and never touches the database; `GET /api/health/ready` runs `SELECT 1` (2-second timeout) and answers `503 SERVICE_UNAVAILABLE` when it fails. See [database.md](../database.md#health-checks).

## Alternatives considered

- **Header or media-type versioning**: invisible in URLs and logs, and harder to try by hand.
- **Versioning every endpoint, the dashboard's included**: they ship with the web app that calls them, so versions would only add copies.
- **One health endpoint that checks the database**: a short database outage would make healthy processes restart.

## Consequences

- Good: the public API can have a `v2` next to `v1`; probes tell "alive" from "ready".
- Bad: two kinds of endpoints (versioned and version-neutral) to keep apart in review.
