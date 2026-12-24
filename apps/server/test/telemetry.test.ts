import { SpanKind } from "@opentelemetry/api";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace";
import type { Test } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { getServiceVersion } from "../src/common/observability/service-info.js";
import {
  shutdownTelemetry,
  startTelemetry,
} from "../src/common/observability/telemetry.js";
import type { TestApp } from "./support/create-test-app.js";

const spans = new InMemorySpanExporter();
const metrics = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
const metricReader = new PeriodicExportingMetricReader({
  exporter: metrics,
  exportIntervalMillis: 60_000, // exported on forceFlush() in the test
});

describe("OpenTelemetry (enabled, in-memory exporters)", () => {
  let testApp: TestApp;
  let get: (path: string) => Test;

  beforeAll(async () => {
    // Telemetry first, the app after: the same order as src/main.ts.
    const started = await startTelemetry(
      {
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
        NODE_ENV: "test",
        ROLE: "web",
      },
      {
        spanProcessor: new SimpleSpanProcessor({ exporter: spans }),
        metricReader,
      },
    );
    expect(started).toBe(true);

    const { createTestApp } = await import("./support/create-test-app.js");
    const { default: request } = await import("supertest");
    testApp = await createTestApp();
    get = (path) => request(testApp.app.getHttpServer()).get(path);
  });

  afterAll(async () => {
    await testApp.app.close();
    await shutdownTelemetry();
  });

  it("produces a server span with our resource attributes for a request", async () => {
    await get("/api/health").expect(200);

    await vi.waitFor(() => {
      const serverSpan = spans
        .getFinishedSpans()
        .find(
          (span) =>
            span.kind === SpanKind.SERVER &&
            span.attributes["http.route"] === "/api/health",
        );
      expect(serverSpan?.resource.attributes).toMatchObject({
        "service.name": "qalib-server",
        "service.version": getServiceVersion(),
        "deployment.environment.name": "test",
        "qalib.role": "web",
      });
      // A fresh id per process start.
      expect(serverSpan?.resource.attributes["service.instance.id"]).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });
  });

  it("records the http.server.request.duration metric", async () => {
    await get("/api/health").expect(200);
    await metricReader.forceFlush();

    const names = metrics
      .getMetrics()
      .flatMap((resourceMetrics) => resourceMetrics.scopeMetrics)
      .flatMap((scopeMetrics) => scopeMetrics.metrics)
      .map((metric) => metric.descriptor.name);
    expect(names).toContain("http.server.request.duration");
  });

  it("adds trace_id and span_id next to request_id in log lines of a traced request", async () => {
    testApp.logs.clear();

    await get("/api/test/log").set("X-Request-Id", "traced-1").expect(200);

    await vi.waitFor(() => {
      const line = testApp.logs
        .lines()
        .find((entry) => entry.msg === "inside handler");
      expect(line?.request_id).toBe("traced-1");
      expect(line?.trace_id).toMatch(/^[0-9a-f]{32}$/);
      expect(line?.span_id).toMatch(/^[0-9a-f]{16}$/);
    });
  });
});
