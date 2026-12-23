import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ProblemDetails } from "../src/common/errors/problem-details.js";
import { createTestApp, type TestApp } from "./support/create-test-app.js";
import { SECRET_IN_ERROR } from "./support/test-routes.module.js";

describe("RFC 9457 errors", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it("answers an unknown route with 404 NOT_FOUND problem+json", async () => {
    const response = await request(testApp.app.getHttpServer()).get(
      "/api/does-not-exist?page=2",
    );
    const body = response.body as ProblemDetails;

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toMatch(
      /^application\/problem\+json/,
    );
    expect(body).toMatchObject({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      code: "NOT_FOUND",
      instance: "/api/does-not-exist",
    });
    expect(body.request_id).toBe(response.headers["x-request-id"]);
  });

  it("turns an unknown Error into 500 INTERNAL_ERROR with no internal details", async () => {
    testApp.logs.clear();

    const response = await request(testApp.app.getHttpServer()).get(
      "/api/test/boom",
    );
    const body = response.body as ProblemDetails;

    expect(response.status).toBe(500);
    expect(response.headers["content-type"]).toMatch(
      /^application\/problem\+json/,
    );
    expect(body).toEqual({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      detail: "An unexpected error occurred.",
      instance: "/api/test/boom",
      code: "INTERNAL_ERROR",
      request_id: response.headers["x-request-id"],
    });
    expect(response.text).not.toContain("hunter2");
    expect(response.text).not.toContain(".ts:");

    // The real error stays in the logs, tied to the request.
    await vi.waitFor(() => {
      const errorLine = testApp.logs
        .lines()
        .find((line) => JSON.stringify(line).includes(SECRET_IN_ERROR));
      expect(errorLine?.level).toBe(50);
      expect(errorLine?.request_id).toBe(response.headers["x-request-id"]);
    });
  });
});
