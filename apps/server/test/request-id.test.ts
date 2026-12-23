import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestApp, type TestApp } from "./support/create-test-app.js";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("X-Request-Id", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  async function requestIdFor(incoming?: string): Promise<string> {
    const call = request(testApp.app.getHttpServer()).get("/api/health");
    const response = await (incoming === undefined
      ? call
      : call.set("X-Request-Id", incoming));
    return String(response.headers["x-request-id"]);
  }

  it("is generated (a UUID) when the request has none", async () => {
    expect(await requestIdFor()).toMatch(UUID);
  });

  it.each([["abc_DEF-123"], ["a".repeat(64)]])(
    "reuses a valid incoming id (%s)",
    async (incoming) => {
      expect(await requestIdFor(incoming)).toBe(incoming);
    },
  );

  it.each([["has space"], ["semi;colon"], ["a".repeat(65)], ["ümlaut"]])(
    "replaces an invalid incoming id (%s) with a new UUID",
    async (incoming) => {
      expect(await requestIdFor(incoming)).toMatch(UUID);
    },
  );

  it("is the same in the response header, the code path and every log line", async () => {
    testApp.logs.clear();

    const response = await request(testApp.app.getHttpServer())
      .get("/api/test/log")
      .set("X-Request-Id", "trace-42");

    expect(response.headers["x-request-id"]).toBe("trace-42");
    // Read through AsyncLocalStorage inside the handler.
    expect(response.body).toEqual({ requestId: "trace-42" });
    await vi.waitFor(() => {
      const lines = testApp.logs.lines();
      const handlerLine = lines.find((line) => line.msg === "inside handler");
      const requestLine = lines.find(
        (line) => line.msg === "request completed",
      );
      expect(handlerLine?.request_id).toBe("trace-42");
      expect(requestLine?.request_id).toBe("trace-42");
    });
  });
});
