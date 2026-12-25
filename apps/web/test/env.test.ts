import { describe, expect, it } from "vitest";

import { parseEnv } from "../src/shared/config/env-schema";

describe("parseEnv", () => {
  it("uses secure defaults", () => {
    expect(parseEnv({})).toEqual({
      ok: true,
      env: {
        NODE_ENV: "production",
        API_INTERNAL_URL: "http://127.0.0.1:3000",
      },
    });
  });

  it("reports every invalid variable at once", () => {
    const parsed = parseEnv({
      NODE_ENV: "staging",
      API_INTERNAL_URL: "ftp://x",
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.issues).toHaveLength(2);
      expect(parsed.issues.join("\n")).toMatch(/NODE_ENV/);
      expect(parsed.issues.join("\n")).toMatch(/API_INTERNAL_URL/);
    }
  });
});
