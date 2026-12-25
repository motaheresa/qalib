# 0010. Routes are private by default

- Status: Accepted
- Date: 2026-12-24
- Implemented in: QAL-12

## Context

Many modules will add routes over time, in a multi-tenant service. A route left unprotected by mistake must not become public.

## Decision

- **A global guard** (`APP_GUARD`) runs on every route and denies it, unless the route or its controller is marked **`@Public()`**: deny by default, fail closed.
- Until authentication exists, every non-public route answers `401 UNAUTHENTICATED` (problem details, [0008](0008-errors-rfc-9457-problem-details.md)).

## Alternatives considered

- **Guards per route**: a forgotten guard leaves a route open.
- **Authentication only in middleware**: it runs before routing, without the route's metadata, so exceptions end up as path rules.

## Consequences

- Good: a new route is private unless someone decides otherwise, and the public surface is easy to find (`@Public()`).
- Bad: every public route needs the decorator, and tests have to authenticate or use public routes.
