import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestApp, type TestApp } from "./support/create-test-app.js";

describe("log redaction", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
  });

  it("never logs the Authorization, Cookie or X-Api-Key header values", async () => {
    testApp.logs.clear();

    await request(testApp.app.getHttpServer())
      .get("/api/health")
      .set("Authorization", "Bearer auth-header-value")
      .set("Cookie", "session=cookie-header-value")
      .set("X-Api-Key", "x-api-key-header-value");

    await vi.waitFor(() => {
      expect(testApp.logs.text()).toContain("request completed");
    });
    const text = testApp.logs.text();
    expect(text).not.toContain("auth-header-value");
    expect(text).not.toContain("cookie-header-value");
    expect(text).not.toContain("x-api-key-header-value");
    expect(text).toContain("[REDACTED]");
  });

  it("censors password, token, secret and apiKey fields up to three levels deep", async () => {
    testApp.logs.clear();

    await request(testApp.app.getHttpServer()).get("/api/test/log");

    await vi.waitFor(() => {
      const line = testApp.logs
        .lines()
        .find((entry) => entry.msg === "inside handler");
      expect(line).toMatchObject({
        password: "[REDACTED]",
        apiKey: "[REDACTED]",
        nested: { token: "[REDACTED]", deeper: { secret: "[REDACTED]" } },
      });
    });
    const text = testApp.logs.text();
    for (const value of [
      "p4ssw0rd-value",
      "api-key-value",
      "token-value",
      "secret-value",
    ]) {
      expect(text).not.toContain(value);
    }
  });
});
