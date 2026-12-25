# 0011. Observability

- Status: Accepted
- Date: 2026-12-25
- Implemented in: QAL-12, QAL-13, QAL-20

## Context

Self-hosters and the public service need logs, traces, metrics and error reports, without sending anything anywhere by default and without personal data. A request has to be followable from the web app into the API.

## Decision

- **Pino structured logs** (JSON), pretty only when `NODE_ENV` is exactly `development`. Sensitive headers and fields are redacted. Request bodies are never logged; the end-of-request line logs the request (method, URL, query, params and headers, with the sensitive headers redacted).
- **One request id end to end.** The `X-Request-Id` rule is in `@qalib/contracts`: reuse a safe incoming id, otherwise make a UUID. It flows from the web app's proxy to server components to Nest, is returned in responses and problem details, and appears in the log lines.
- **OpenTelemetry** traces and metrics, pushed over OTLP only, off unless an endpoint is set. No `/metrics` endpoint: the worker has no HTTP server. The setup is shared in `packages/observability`.
- **Sentry for unexpected errors only**: no Sentry tracing (OpenTelemetry owns tracing), no personal data (`dataCollection` off). The browser's DSN is a build argument, so published images have none.

Details: [observability.md](../observability.md).

## Alternatives considered

- **Prometheus pull** (`/metrics`): the worker has no HTTP server, and push works the same for every role and instance.
- **Sentry's own tracing**: a second tracing system next to OpenTelemetry, and a competing tracer provider.
- **`@vercel/otel`**: we wanted the web app on the same OpenTelemetry setup as the server, from one shared package.

## Consequences

- Good: one id follows a request across both apps; nothing leaves a process until it's configured; the server and the web app share one setup.
- Bad: metrics need an OTLP receiver, and browser stack traces are minified until source maps are uploaded.
- Bad: request headers (the non-sensitive ones) add volume to the logs.
