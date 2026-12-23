import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { ProblemDetails } from "../src/common/errors/problem-details.js";
import { createTestApp, type TestApp } from "./support/create-test-app.js";

describe("ZodValidationPipe", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it("answers invalid input with 422 VALIDATION_FAILED and one error per field", async () => {
    const response = await request(testApp.app.getHttpServer())
      .post("/api/test/things")
      .send({ name: "", quantity: "three" });
    const body = response.body as ProblemDetails;

    expect(response.status).toBe(422);
    expect(response.headers["content-type"]).toMatch(
      /^application\/problem\+json/,
    );
    expect(body).toMatchObject({
      type: "about:blank",
      title: "Unprocessable Content",
      status: 422,
      code: "VALIDATION_FAILED",
      instance: "/api/test/things",
    });
    expect(body.request_id).toBe(response.headers["x-request-id"]);
    expect(body.errors?.map(({ field, code }) => ({ field, code }))).toEqual([
      { field: "name", code: "TOO_SMALL" },
      { field: "quantity", code: "INVALID_TYPE" },
    ]);
    for (const error of body.errors ?? []) {
      expect(error.message.length).toBeGreaterThan(0);
    }
  });

  it("passes valid input through, parsed", async () => {
    const response = await request(testApp.app.getHttpServer())
      .post("/api/test/things")
      .send({ name: "box", quantity: 3 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ name: "box", quantity: 3 });
  });
});
