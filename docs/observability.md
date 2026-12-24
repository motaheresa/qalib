# Observability

The Qalib server can send **traces and metrics** with OpenTelemetry and report **unexpected errors** to Sentry. Both are **off by default**: with none of the variables below set, nothing is started and nothing leaves the server. Set them in `apps/server/.env` or in the process environment.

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

## Notes

- **A deprecation warning at startup.** When OpenTelemetry is on, Node 26 prints one `DEP0205` warning about `module.register()`. It comes from the library OpenTelemetry uses to instrument ES modules, and it is harmless. To hide only this warning, start the server with `NODE_OPTIONS=--disable-warning=DEP0205`.
- **Shutdown takes at most 10 seconds.** On shutdown the server sends the last buffered spans, metrics and errors, within that 10-second limit. If the receiver is down, shutdown ends at the limit, and that data is lost.
