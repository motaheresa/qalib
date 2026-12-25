# 0004. Web app: Next.js as its own server, UI only

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-7

## Context

The visual editor and the dashboard need a rich, server-rendered UI with Arabic and English ([0014](0014-i18n-and-rtl-from-day-one.md)). The business rules already have a home: the Nest API ([0003](0003-modular-monolith-one-process-per-role.md)). Rules in two places would drift.

## Decision

- `apps/web` is **Next.js (App Router), running as its own server** (`output: "standalone"`).
- **UI only**: no business logic in route handlers or server actions. All data comes from the Nest API.
- **One domain behind a reverse proxy**: `/api` goes to Nest, everything else to Next, so the session cookie works for both without CORS. In development a Next rewrite of `/api` stands in for the proxy (dev only).
- **Server components call Nest directly** at `API_INTERNAL_URL` (server-only code); browser code calls `/api` on the same domain.

Proxy examples are in [self-hosting.md](../self-hosting.md#reverse-proxy).

## Alternatives considered

- **Next.js as the full stack**: business logic would move into route handlers, and the worker would be tied to Next.
- **A plain React SPA**: no server rendering, and routing, locale handling and data loading to build by hand.

## Consequences

- Good: business rules live only in Nest; one origin, so no CORS and one cookie.
- Bad: two servers to run and deploy together, and a reverse proxy in production.
- Bad: server components make an extra network hop to Nest.
