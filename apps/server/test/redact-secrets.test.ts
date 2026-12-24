import { stdSerializers } from "pino";
import { describe, expect, it } from "vitest";

import { createLogger } from "../src/common/logging/pino-options.js";
import {
  connectionUrlSecrets,
  withoutSecrets,
} from "../src/common/logging/redact-secrets.js";
import { MemoryLogs } from "./support/create-test-app.js";

const URL_WITH_PASSWORD = "postgres://app:s3cr%40t@db.internal:5432/qalib";
const SECRETS = connectionUrlSecrets(URL_WITH_PASSWORD);

class DriverError extends Error {
  code = "28P01";
}

describe("withoutSecrets", () => {
  it("lists the URL and its password, as written and decoded", () => {
    expect(SECRETS).toEqual([URL_WITH_PASSWORD, "s3cr%40t", "s3cr@t"]);
  });

  it("censors the message, stack, other properties and cause", () => {
    // Node's "Invalid URL" error keeps the whole input in a property.
    const error = Object.assign(
      new DriverError(
        `connect failed for ${URL_WITH_PASSWORD} (password s3cr@t)`,
        { cause: new Error(`retrying ${URL_WITH_PASSWORD}`) },
      ),
      { input: URL_WITH_PASSWORD, nested: { hint: "s3cr%40t" } },
    );

    // Logged as `err`, so check what Pino's serializer makes of it.
    const logged = stdSerializers.err(withoutSecrets(error, SECRETS));

    const text = JSON.stringify(logged);
    expect(text).not.toContain("s3cr");
    expect(text).not.toContain("db.internal");
    expect(logged).toMatchObject({
      type: "DriverError", // still the real type
      // Pino appends the cause's message: censored too.
      message:
        "connect failed for [REDACTED] (password [REDACTED]): retrying [REDACTED]",
      code: "28P01",
      input: "[REDACTED]",
      nested: { hint: "[REDACTED]" },
    });
    expect(logged.stack).toContain("[REDACTED]");
  });

  it("does not change the original error", () => {
    const error = new Error(`failed: ${URL_WITH_PASSWORD}`);

    withoutSecrets(error, SECRETS);

    expect(error.message).toBe(`failed: ${URL_WITH_PASSWORD}`);
  });

  it("turns a thrown non-Error value into a censored Error", () => {
    const result = withoutSecrets("boom s3cr@t", SECRETS);

    expect(result).toBeInstanceOf(Error);
    expect(result.message).toBe("boom [REDACTED]");
  });
});

/** Logs `err` the way runMigrationsOrExit does, and returns the JSON line. */
function logAsFatal(err: Error): {
  line: Record<string, unknown>;
  text: string;
} {
  const logs = new MemoryLogs();
  createLogger({ pretty: false, destination: logs }).fatal({ err }, "failed");
  const lines = logs.lines();
  expect(lines).toHaveLength(1);
  return { line: lines[0] ?? {}, text: logs.text() };
}

describe("withoutSecrets with circular references", () => {
  it("copies a circular object inside the error, keeping the cycle", () => {
    const ctx: Record<string, unknown> = { url: URL_WITH_PASSWORD };
    ctx.self = ctx; // ctx = { self: ctx }
    const error = Object.assign(new Error("boom"), { ctx });

    const copy = withoutSecrets(error, SECRETS) as Error & {
      ctx: Record<string, unknown>;
    };

    expect(copy.ctx).not.toBe(ctx); // a copy, not the original
    expect(copy.ctx.self).toBe(copy.ctx); // same shape: the cycle points at the copy
    expect(copy.ctx.url).toBe("[REDACTED]");
    // Pino writes the repeat as "[Circular]" (after expanding it one level,
    // its own serializer's shape) instead of recursing forever.
    const { line, text } = logAsFatal(copy);
    expect(line.err).toMatchObject({ ctx: { url: "[REDACTED]" } });
    expect(text).toContain('"[Circular]"');
    expect(text).not.toContain("s3cr");
  });

  it("copies a circular cause chain", () => {
    const first = new Error(`first: ${URL_WITH_PASSWORD}`);
    const second = new Error("second: s3cr@t", { cause: first });
    Object.defineProperty(first, "cause", {
      value: second, // first -> second -> first
      enumerable: false,
      writable: true,
      configurable: true,
    });

    const copy = withoutSecrets(first, SECRETS);

    const copiedSecond = copy.cause as Error;
    expect(copiedSecond.message).toBe("second: [REDACTED]");
    expect(copiedSecond.cause).toBe(copy); // the loop closes on the copy
    const { line, text } = logAsFatal(copy);
    expect(String((line.err as { message?: string }).message)).toMatch(
      /^first: \[REDACTED\]/,
    );
    expect(text).not.toContain("s3cr");
  });

  it("gives an object referenced twice (not circular) the same copy", () => {
    const shared = { hint: "s3cr@t" };
    const error = Object.assign(new Error("boom"), { a: shared, b: shared });

    const copy = withoutSecrets(error, SECRETS) as Error & {
      a: unknown;
      b: unknown;
    };

    expect(copy.a).toBe(copy.b);
    expect(copy.a).toEqual({ hint: "[REDACTED]" });
  });
});
