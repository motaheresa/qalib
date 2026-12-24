import { stdSerializers } from "pino";
import { describe, expect, it } from "vitest";

import {
  connectionUrlSecrets,
  withoutSecrets,
} from "../src/common/logging/redact-secrets.js";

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
