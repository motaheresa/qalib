import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { App } from "supertest/types.js";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AppModule } from "../src/app.module.js";
import { configureWebApp } from "../src/bootstrap.js";
import { configSchema } from "../src/config/config.schema.js";
import { requireTestDatabaseUrl } from "./support/test-database.js";

describe("health endpoint", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const config = configSchema.parse({
      NODE_ENV: "test",
      ROLE: "web",
      DATABASE_URL: requireTestDatabaseUrl(),
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(config)],
    }).compile();
    app = moduleRef.createNestApplication();
    configureWebApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /api/health returns 200 with status ok", async () => {
    const response = await request(app.getHttpServer()).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("is version neutral: GET /api/v1/health returns 404", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/health");

    expect(response.status).toBe(404);
  });
});
