import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { apiFetch } from "../src/shared/api/client";

const okSchema = z.object({ status: z.literal("ok") });

function respond(body: string, status: number, contentType: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(body, {
          status,
          headers: { "content-type": contentType },
        }),
      ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("returns the data when the body matches the schema", async () => {
    respond(`{"status":"ok"}`, 200, "application/json; charset=utf-8");
    await expect(
      apiFetch("http://api", "/api/health", okSchema),
    ).resolves.toEqual({ ok: true, status: 200, data: { status: "ok" } });
  });

  it("calls the base URL plus the path, asking for JSON or problem details", async () => {
    respond(`{"status":"ok"}`, 200, "application/json");
    await apiFetch("http://api:3000/", "/api/health", okSchema);
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe("http://api:3000/api/health");
    expect(new Headers(init?.headers).get("accept")).toBe(
      "application/json, application/problem+json",
    );
  });

  it("reads an error response as problem details", async () => {
    const problem = {
      type: "about:blank",
      title: "Service Unavailable",
      status: 503,
      detail: "The database is not reachable.",
      instance: "/api/health/ready",
      code: "SERVICE_UNAVAILABLE",
      request_id: "req-1",
    };
    respond(JSON.stringify(problem), 503, "application/problem+json");
    await expect(apiFetch("", "/api/health/ready", okSchema)).resolves.toEqual({
      ok: false,
      status: 503,
      problem,
    });
  });

  it("reports a network error without throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
    );
    await expect(apiFetch("", "/api/health", okSchema)).resolves.toEqual({
      ok: false,
      status: null,
      problem: null,
      error: "fetch failed",
    });
  });

  it("reports an error body that is not problem details", async () => {
    respond("<html>Bad Gateway</html>", 502, "text/html");
    await expect(apiFetch("", "/api/health", okSchema)).resolves.toEqual({
      ok: false,
      status: 502,
      problem: null,
      error: "HTTP 502",
    });
  });

  it("reports a malformed problem body", async () => {
    respond(`{"oops":true}`, 503, "application/problem+json");
    await expect(apiFetch("", "/api/health", okSchema)).resolves.toMatchObject({
      ok: false,
      problem: null,
      error: "Malformed problem details",
    });
  });

  it("rejects a success body that doesn't match the schema", async () => {
    respond(`{"status":"maybe"}`, 200, "application/json");
    await expect(apiFetch("", "/api/health", okSchema)).resolves.toMatchObject({
      ok: false,
      status: 200,
      problem: null,
      error: "Unexpected response body",
    });
  });
});
