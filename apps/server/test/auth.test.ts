import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { ProblemDetails } from "../src/common/errors/problem-details.js";
import { createTestApp, type TestApp } from "./support/create-test-app.js";

describe("deny-by-default guard", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it("answers 401 UNAUTHENTICATED in RFC 9457 shape on a route without @Public()", async () => {
    const response = await request(testApp.app.getHttpServer()).get(
      "/api/test/private",
    );
    const body = response.body as ProblemDetails;

    expect(response.status).toBe(401);
    expect(response.headers["content-type"]).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.headers["www-authenticate"]).toBe("Bearer");
    expect(body).toEqual({
      type: "about:blank",
      title: "Unauthorized",
      status: 401,
      detail: "Authentication is required to access this resource.",
      instance: "/api/test/private",
      code: "UNAUTHENTICATED",
      request_id: response.headers["x-request-id"],
    });
  });

  it("still serves GET /api/health (marked @Public())", async () => {
    const response = await request(testApp.app.getHttpServer()).get(
      "/api/health",
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
