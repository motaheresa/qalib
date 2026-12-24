import { trace } from "@opentelemetry/api";
import * as Sentry from "@sentry/node";
import { describe, expect, it } from "vitest";

import { initSentry } from "../src/common/observability/sentry.js";
import { startTelemetry } from "../src/common/observability/telemetry.js";
import { configSchema } from "../src/config/config.schema.js";

describe("observability is off by default", () => {
  it("starts no OpenTelemetry SDK without OTEL_EXPORTER_OTLP_ENDPOINT", async () => {
    expect(await startTelemetry({ NODE_ENV: "test" })).toBe(false);

    // The API falls back to its no-op tracer: spans are never recorded.
    const span = trace.getTracer("test").startSpan("probe");
    expect(span.isRecording()).toBe(false);
    span.end();
  });

  it("starts no OpenTelemetry SDK when both signals are set to none", async () => {
    expect(
      await startTelemetry({
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
        OTEL_TRACES_EXPORTER: "none",
        OTEL_METRICS_EXPORTER: "none",
      }),
    ).toBe(false);
    expect(trace.getTracer("test").startSpan("probe").isRecording()).toBe(
      false,
    );
  });

  it("starts no Sentry without SENTRY_DSN", () => {
    expect(
      initSentry(
        configSchema.parse({
          NODE_ENV: "test",
          ROLE: "web",
          // Never connected to: initSentry only reads the config.
          DATABASE_URL: "postgres://unused@localhost/unused",
        }),
      ),
    ).toBe(false);
    expect(Sentry.isInitialized()).toBe(false);
  });
});
