import { describe, expect, it } from "vitest";

import { startWebTelemetry } from "../src/shared/observability/telemetry";

describe("web OpenTelemetry", () => {
  it("stays off without OTEL_EXPORTER_OTLP_ENDPOINT", async () => {
    expect(await startWebTelemetry({}, "test")).toBe(false);
  });

  it("stays off when both signals are set to none", async () => {
    expect(
      await startWebTelemetry(
        {
          OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318",
          OTEL_TRACES_EXPORTER: "none",
          OTEL_METRICS_EXPORTER: "none",
        },
        "test",
      ),
    ).toBe(false);
  });
});
