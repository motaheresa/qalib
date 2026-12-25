import { trace } from "@opentelemetry/api";
import { describe, expect, it, vi } from "vitest";

import {
  readPackageVersion,
  startTelemetry,
  type TelemetryOptions,
} from "../src/telemetry.js";

function options(instrumentations = vi.fn(() => Promise.resolve([]))) {
  return {
    serviceName: "test-service",
    serviceVersion: "0.0.0",
    esmHook: false,
    instrumentations,
  } satisfies TelemetryOptions;
}

describe("startTelemetry stays off by default", () => {
  it("without OTEL_EXPORTER_OTLP_ENDPOINT: no SDK, no extra instrumentations loaded", async () => {
    const instrumentations = vi.fn(() => Promise.resolve([]));
    expect(await startTelemetry({}, options(instrumentations))).toBe(false);
    expect(instrumentations).not.toHaveBeenCalled();

    // The API falls back to its no-op tracer: spans are never recorded.
    const span = trace.getTracer("test").startSpan("probe");
    expect(span.isRecording()).toBe(false);
    span.end();
  });

  it("with both signals set to none", async () => {
    expect(
      await startTelemetry(
        {
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
          OTEL_TRACES_EXPORTER: "none",
          OTEL_METRICS_EXPORTER: "NONE",
        },
        options(),
      ),
    ).toBe(false);
    expect(trace.getTracer("test").startSpan("probe").isRecording()).toBe(
      false,
    );
  });
});

describe("readPackageVersion", () => {
  it("reads the version of a package.json", () => {
    expect(
      readPackageVersion(new URL("../package.json", import.meta.url)),
    ).toBe("0.0.0");
  });
});
