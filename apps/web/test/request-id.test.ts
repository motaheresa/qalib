import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import proxy from "../src/proxy";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function request(path: string, requestId?: string): NextRequest {
  return new NextRequest(`http://localhost:3001${path}`, {
    headers: {
      "accept-language": "en",
      ...(requestId !== undefined && { "x-request-id": requestId }),
    },
  });
}

/** The X-Request-Id the app (server components) will see for the request. */
function forwardedToApp(response: Response): string | null {
  // Next passes headers changed by the proxy to the app this way.
  return response.headers.get("x-middleware-request-x-request-id");
}

describe("proxy: X-Request-Id", () => {
  it("keeps a safe incoming id, on the response and for the app", () => {
    const response = proxy(request("/en/status", "trace-42"));
    expect(response.headers.get("x-request-id")).toBe("trace-42");
    expect(forwardedToApp(response)).toBe("trace-42");
  });

  it("replaces an unsafe id with a new one", () => {
    const response = proxy(request("/en/status", "bad id!"));
    const id = response.headers.get("x-request-id");
    expect(id).toMatch(UUID);
    expect(forwardedToApp(response)).toBe(id);
  });

  it("generates one when there is none", () => {
    const response = proxy(request("/en/status"));
    expect(response.headers.get("x-request-id")).toMatch(UUID);
  });

  it("returns it on locale redirects too", () => {
    const response = proxy(request("/", "trace-43"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toMatch(/\/en$/);
    expect(response.headers.get("x-request-id")).toBe("trace-43");
  });
});

vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-request-id": "req-abc" })),
}));

describe("serverApi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("forwards the page request's X-Request-Id to the API", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(`{"status":"ok"}`, {
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { serverApi } = await import("../src/shared/api/server");

    const result = await serverApi(
      "/api/health/ready",
      z.object({ status: z.literal("ok") }),
    );

    expect(result.ok).toBe(true);
    const init = (fetchMock.mock.calls[0] as unknown[] | undefined)?.[1] as
      RequestInit | undefined;
    expect(new Headers(init?.headers).get("x-request-id")).toBe("req-abc");
  });
});
