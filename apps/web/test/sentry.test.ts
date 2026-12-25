import { beforeEach, describe, expect, it, vi } from "vitest";

const init = vi.fn();
vi.mock("@sentry/nextjs", () => ({ init }));

const { initServerSentry } =
  await import("../src/shared/observability/sentry-server");

describe("Sentry on the Next server", () => {
  beforeEach(() => {
    init.mockClear();
  });

  it("stays off without SENTRY_DSN", () => {
    expect(initServerSentry(undefined, "production")).toBe(false);
    expect(init).not.toHaveBeenCalled();
  });

  it("monitors errors only: no tracing, no personal data, no OpenTelemetry of its own", () => {
    expect(
      initServerSentry("https://key@sentry.example.com/1", "production"),
    ).toBe(true);
    const options = init.mock.calls[0]?.[0] as Record<string, unknown>;

    expect(options).toMatchObject({
      dsn: "https://key@sentry.example.com/1",
      environment: "production",
      release: expect.stringMatching(/^qalib-web@/) as unknown,
      enableOpenTelemetrySetup: false,
      tracePropagationTargets: [],
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
    });
    for (const off of [
      "tracesSampleRate",
      "tracesSampler",
      "replaysSessionSampleRate",
      "replaysOnErrorSampleRate",
      "profilesSampleRate",
      "enableLogs",
    ]) {
      expect(options).not.toHaveProperty(off);
    }
  });
});
