import request from "supertest";
import { describe, expect, it } from "vitest";

import { createTestApp } from "./support/create-test-app.js";
import { UNREACHABLE_DATABASE_URL } from "./support/test-database.js";

// Its own file: it reads logs, so its app must be the only one in this worker
// (see createTestApp).
describe("readiness logging while the database is down", () => {
  it("logs one warning per failed probe, with the real cause", async () => {
    const { app, logs } = await createTestApp({
      databaseUrl: UNREACHABLE_DATABASE_URL,
    });
    try {
      await request(app.getHttpServer()).get("/api/health/ready").expect(503);

      const warnings = logs.lines().filter((line) => line.level === 40);
      expect(warnings).toHaveLength(1);
      expect(String(warnings[0]?.msg)).toMatch(
        /^Database is not reachable: .*ECONNREFUSED/,
      );
    } finally {
      await app.close();
    }
  });
});
