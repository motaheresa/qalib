import * as Sentry from "@sentry/node";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getServiceVersion } from "../src/common/observability/service-info.js";
import { initSentry } from "../src/common/observability/sentry.js";
import { configSchema } from "../src/config/config.schema.js";
import { createTestApp, type TestApp } from "./support/create-test-app.js";
import {
  requireTestDatabaseUrl,
  UNREACHABLE_DATABASE_URL,
} from "./support/test-database.js";
import { SECRET_IN_ERROR } from "./support/test-routes.module.js";

type Transport = ReturnType<NonNullable<Sentry.NodeOptions["transport"]>>;
type Envelope = Parameters<Transport["send"]>[0];

interface SentEvent {
  tags?: Record<string, unknown>;
  release?: string;
  environment?: string;
  exception?: { values?: { value?: string }[] };
  request?: { headers?: unknown; cookies?: unknown; query_string?: unknown };
  user?: { ip_address?: unknown };
}

/** Collects every envelope Sentry would send: no network involved. */
const envelopes: Envelope[] = [];
function testTransport(): Transport {
  return {
    send: (envelope) => {
      envelopes.push(envelope);
      return Promise.resolve({ statusCode: 200 });
    },
    flush: () => Promise.resolve(true),
  };
}

/** The error events among the collected envelopes (not sessions etc.). */
function sentEvents(): SentEvent[] {
  return envelopes.flatMap(([, items]) =>
    items
      .filter(([itemHeader]) => itemHeader.type === "event")
      .map(([, payload]) => payload as SentEvent),
  );
}

describe("Sentry (enabled, test transport)", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    const config = configSchema.parse({
      NODE_ENV: "test",
      ROLE: "web",
      DATABASE_URL: requireTestDatabaseUrl(),
      SENTRY_DSN: "https://public@sentry.example.invalid/1",
    });
    expect(initSentry(config, { transport: testTransport })).toBe(true);
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.app.close();
    await Sentry.close(2_000);
  });

  it("captures a 500 with the request_id tag, release and environment, and no personal data", async () => {
    envelopes.length = 0;

    const response = await request(testApp.app.getHttpServer())
      .get("/api/test/boom?email=someone@example.com")
      .set("Cookie", "session=cookie-value")
      .set("Authorization", "Bearer auth-value")
      .expect(500);
    await Sentry.flush(2_000);

    const events = sentEvents();
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event?.tags?.request_id).toBe(response.headers["x-request-id"]);
    expect(event?.tags?.role).toBe("web");
    expect(event?.release).toBe(`qalib-server@${getServiceVersion()}`);
    expect(event?.environment).toBe("test");
    expect(event?.exception?.values?.[0]?.value).toBe(SECRET_IN_ERROR);
    expect(event?.request?.headers).toBeUndefined();
    expect(event?.request?.cookies).toBeUndefined();
    expect(event?.request?.query_string).toBeUndefined();
    expect(event?.user?.ip_address).toBeUndefined();
    const sent = JSON.stringify(envelopes);
    for (const value of ["cookie-value", "auth-value", "someone@example.com"]) {
      expect(sent).not.toContain(value);
    }
  });

  it("never reports a deliberate 503 (readiness while the database is down)", async () => {
    envelopes.length = 0;
    const downApp = await createTestApp({
      databaseUrl: UNREACHABLE_DATABASE_URL,
    });
    try {
      await request(downApp.app.getHttpServer())
        .get("/api/health/ready")
        .expect(503);
      await Sentry.flush(2_000);
    } finally {
      await downApp.app.close();
    }

    expect(sentEvents()).toHaveLength(0);
  });

  it.each([
    ["401", "/api/test/private", 401],
    ["404", "/api/does-not-exist", 404],
  ])("never reports a %s", async (_label, path, status) => {
    envelopes.length = 0;

    await request(testApp.app.getHttpServer()).get(path).expect(status);
    await Sentry.flush(2_000);

    expect(sentEvents()).toHaveLength(0);
  });
});
