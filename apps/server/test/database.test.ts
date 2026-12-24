import type pg from "pg";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { bootstrap, closeServer } from "../src/bootstrap.js";
import { DATABASE_POOL } from "../src/common/database/database.module.js";
import { configSchema } from "../src/config/config.schema.js";
import { createTestApp } from "./support/create-test-app.js";
import {
  requireTestDatabaseUrl,
  UNREACHABLE_DATABASE_URL,
} from "./support/test-database.js";

describe("database pool", () => {
  it("is closed when the app shuts down", async () => {
    const { app } = await createTestApp();
    const pool = app.get<pg.Pool>(DATABASE_POOL);
    await pool.query("select 1");

    await app.close();

    expect(pool.ended).toBe(true);
    await expect(pool.query("select 1")).rejects.toThrow();
  });

  it("is a separate pool in the worker process, closed on shutdown", async () => {
    const config = configSchema.parse({
      NODE_ENV: "test",
      ROLE: "worker",
      DATABASE_URL: requireTestDatabaseUrl(),
    });
    const handles = await bootstrap(config);
    const pool = handles.worker?.get<pg.Pool>(DATABASE_POOL);
    await pool?.query("select 1");

    await closeServer(handles);

    expect(pool?.ended).toBe(true);
  });
});

describe("health endpoints", () => {
  it("readiness answers 200 when the database answers", async () => {
    const { app } = await createTestApp();
    try {
      await request(app.getHttpServer())
        .get("/api/health/ready")
        .expect(200, { status: "ok" });
    } finally {
      await app.close();
    }
  });

  it("while the database is down: readiness 503 SERVICE_UNAVAILABLE, liveness still 200", async () => {
    const { app } = await createTestApp({
      databaseUrl: UNREACHABLE_DATABASE_URL,
    });
    try {
      const ready = await request(app.getHttpServer()).get("/api/health/ready");

      expect(ready.status).toBe(503);
      expect(ready.headers["content-type"]).toMatch(
        /^application\/problem\+json/,
      );
      expect(ready.body).toMatchObject({
        type: "about:blank",
        title: "Service Unavailable",
        status: 503,
        code: "SERVICE_UNAVAILABLE",
        instance: "/api/health/ready",
      });

      await request(app.getHttpServer())
        .get("/api/health")
        .expect(200, { status: "ok" });
    } finally {
      await app.close();
    }
  });
});
