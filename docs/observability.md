# Observability

The Qalib server and the web app can send **traces and metrics** with OpenTelemetry and report **unexpected errors** to Sentry. Both are **off by default**: with none of the variables below set, nothing is started and nothing leaves the process. Set them in the process environment, or in `apps/server/.env` and `apps/web/.env.local`. Both apps share the same logging and OpenTelemetry setup (`packages/observability`). The web app is covered in [its own section](#the-web-app).

## Environment variables

| Variable                              | Effect                                                                                                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | Turns OpenTelemetry on. Base URL of an OTLP/HTTP receiver, e.g. `http://localhost:4318`. Traces go to `<endpoint>/v1/traces`, metrics to `<endpoint>/v1/metrics`. |
| `OTEL_EXPORTER_OTLP_HEADERS`          | Extra headers, e.g. `authorization=Bearer <token>`.                                                                                                               |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`  | Full URL for traces only (overrides the base endpoint for traces).                                                                                                |
| `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` | Full URL for metrics only (overrides the base endpoint for metrics).                                                                                              |
| `OTEL_TRACES_EXPORTER=none`           | Sends no traces (metrics still go out).                                                                                                                           |
| `OTEL_METRICS_EXPORTER=none`          | Sends no metrics (traces still go out).                                                                                                                           |
| `OTEL_METRIC_EXPORT_INTERVAL`         | Milliseconds between metric pushes. Default `60000`.                                                                                                              |
| `OTEL_SERVICE_NAME`                   | Service name. Default `qalib-server`.                                                                                                                             |
| `OTEL_RESOURCE_ATTRIBUTES`            | Extra resource attributes, e.g. `service.instance.id=web-1`.                                                                                                      |
| `SENTRY_DSN`                          | Turns error tracking on. A DSN from Sentry, a self-hosted Sentry or GlitchTip.                                                                                    |

These are the standard OpenTelemetry variables. Two limits:

- Only the **OTLP/HTTP protobuf** protocol is supported, not gRPC.
- `OTEL_EXPORTER_OTLP_ENDPOINT` must be set for OpenTelemetry to start, even when you also use the per-signal endpoints.

Every trace and metric carries `service.name`, `service.version`, `deployment.environment.name` (from `NODE_ENV`) and `qalib.role` (from `ROLE`).

## What is collected

- **Traces**: incoming HTTP requests through the HTTP, Express and NestJS layers.
- **Metrics**: HTTP server metrics such as `http.server.request.duration`, pushed every `OTEL_METRIC_EXPORT_INTERVAL`. The server exposes no `/metrics` endpoint: metrics are always pushed.
- **Logs** stay JSON on stdout. Inside a traced request, each line has `trace_id` and `span_id` next to `request_id`, so you can go from a log line to its trace.

## Sending metrics to Prometheus

### Directly to Prometheus 3

Prometheus 3 can receive OTLP metrics itself:

1. Start Prometheus with `--web.enable-otlp-receiver`.
2. Point the server at it, and turn traces off, because Prometheus accepts metrics only:

   ```sh
   OTEL_EXPORTER_OTLP_ENDPOINT=http://<prometheus-host>:9090/api/v1/otlp
   OTEL_TRACES_EXPORTER=none
   ```

   Metrics then go to `http://<prometheus-host>:9090/api/v1/otlp/v1/metrics`.

### Through an OpenTelemetry Collector

Use a Collector when you also want traces, or want to send to several backends. The server sends everything to the Collector, and the Collector routes each signal:

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318

exporters:
  otlphttp/prometheus:
    metrics_endpoint: http://<prometheus-host>:9090/api/v1/otlp/v1/metrics
  otlphttp/traces:
    endpoint: http://<traces-backend>:4318 # e.g. Tempo or Jaeger

service:
  pipelines:
    metrics:
      receivers: [otlp]
      exporters: [otlphttp/prometheus]
    traces:
      receivers: [otlp]
      exporters: [otlphttp/traces]
```

Then set `OTEL_EXPORTER_OTLP_ENDPOINT=http://<collector-host>:4318` on the server.

## Error tracking with Sentry or GlitchTip

Set `SENTRY_DSN` to a DSN from any Sentry-compatible service:

- Sentry (sentry.io)
- a self-hosted Sentry
- GlitchTip

What gets reported:

- **Only unexpected errors**, the ones answered with `500 INTERNAL_ERROR`. Expected errors (4xx such as 401, 404, 422) are never reported.
- **What each event carries**: the error, its stack trace, the `request_id` tag (also returned to the client in the `X-Request-Id` header), the release (`qalib-server@<version>`) and the environment (`NODE_ENV`).
- **What it never carries**: user data, cookies, request headers, request bodies or query strings.

Sentry does not trace anything: tracing is OpenTelemetry's job.

## The web app

The web app (Next.js) has the same three parts, with the same rules. Its settings go in `apps/web/.env.local` (or the web container's environment).

### Logs and the request id

- The Next server logs JSON lines through the same Pino setup: secrets redacted, pretty only when `NODE_ENV` is exactly `development`. Next's own lines (startup, compile) stay as Next writes them.
- A bad web config is one fatal line, then exit 1, like the server.
- Every page request gets an `X-Request-Id`: the web app keeps a safe incoming one (letters, digits, `_` and `-`, up to 64) or makes a new one, and returns it in the response. Server components send it to the API, which keeps it. So **one id follows a request through the web app and the API**: each API call is one web log line (`"msg":"API call"`, with `path`, `status`, `duration_ms`) carrying the same `request_id` as the API's lines.

### OpenTelemetry

The same `OTEL_*` variables as the server turn it on, on the Next server only (not in the browser). Every trace and metric carries `service.name=qalib-web` (`OTEL_SERVICE_NAME` overrides it), `service.version`, `deployment.environment.name` and a `service.instance.id` per process. There is no `qalib.role`: the service name already tells the web app apart. Next adds its own spans for rendering and routing.

### Sentry

Two DSNs, because the browser can only read values built into its code:

| Variable                 | Read when  | Effect                                                                                          |
| ------------------------ | ---------- | ----------------------------------------------------------------------------------------------- |
| `SENTRY_DSN`             | at runtime | Reports unexpected errors on the Next server (rendering, route handlers).                       |
| `NEXT_PUBLIC_SENTRY_DSN` | at build   | Reports unexpected errors in the browser. Built into the browser code, so set it for the build. |

The DSN is not a secret: Sentry designs browser DSNs to be public. Use a separate project for the web app (for example `qalib-web`).

- **Error monitoring only**: no tracing, session replay, logs or profiling, and no trace headers on requests. The release is `qalib-web@<version>`.
- **Never collected**: user data, cookies, request headers, bodies or query strings.
- **API errors are not reported again**: the web app shows them on the page, and the API already reports its own unexpected errors.
- **Browser stack traces are minified**: source maps are not uploaded yet.

## Notes

- **A deprecation warning at startup.** When OpenTelemetry is on, Node 26 prints one `DEP0205` warning about `module.register()`. It comes from the library OpenTelemetry uses to instrument ES modules, and it is harmless. To hide only this warning, start the server with `NODE_OPTIONS=--disable-warning=DEP0205`.
- **Shutdown takes at most 10 seconds.** On shutdown the server sends the last buffered spans, metrics and errors, within that 10-second limit. If the receiver is down, shutdown ends at the limit, and that data is lost.
