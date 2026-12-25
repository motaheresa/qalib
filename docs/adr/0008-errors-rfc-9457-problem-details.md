# 0008. Errors: RFC 9457 problem details

- Status: Accepted
- Date: 2026-12-24
- Implemented in: QAL-12

## Context

The web app and API clients need machine-readable errors with a stable identifier, the same shape on every endpoint, no internal details, and a way to find the matching log lines.

## Decision

- Errors are **RFC 9457 problem details** (`application/problem+json`): `type`, `title`, `status`, `detail`, `instance`, plus our `code`, `request_id` and, for `422 VALIDATION_FAILED`, `errors` (field, code, message).
- **`code` comes from a closed set**, `ERROR_CODES` in `@qalib/contracts`, shared with the web app.
- **Unknown errors become `500 INTERNAL_ERROR`** with a generic message; the details go only to the logs (and to Sentry, [0011](0011-observability.md)).
- A framework HTTP error with a **4xx status that has no entry** in `ERROR_CODES` gets the fallback code `HTTP_ERROR` (its status and title kept). **Any 5xx** without an application error behind it is `INTERNAL_ERROR`.

## Alternatives considered

- **Ad hoc `{ error: "..." }` bodies**: no stable code, and a different shape per endpoint.
- **A custom shape in Stripe's style**: a standard already exists, and clients and tools understand it.

## Consequences

- Good: one error shape, and stable codes the web app can translate; no internals leak.
- Bad: a new error code needs a change in contracts first, and problem details are more verbose than a bare message.
