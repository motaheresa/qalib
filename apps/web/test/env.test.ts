import { describe, expect, it, vi } from "vitest";

import { parseEnv, validateEnvOrExit } from "../src/shared/config/env-schema";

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

describe("validateEnvOrExit", () => {
  it("logs every issue as one fatal JSON line (context Config) and exits with code 1", () => {
    const lines: string[] = [];
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit called");
    });
    try {
      expect(() =>
        validateEnvOrExit(
          { NODE_ENV: "staging", API_INTERNAL_URL: "ftp://x" },
          { logDestination: { write: (line: string) => lines.push(line) } },
        ),
      ).toThrow("process.exit called");
      expect(exit).toHaveBeenCalledWith(1);
    } finally {
      exit.mockRestore();
    }

    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0] ?? "{}") as {
      level: number;
      context: string;
      msg: string;
      issues: string[];
    };
    expect(line).toMatchObject({
      level: 60, // fatal
      context: "Config",
      msg: "Invalid environment configuration",
    });
    expect(line.issues).toHaveLength(2);
  });

  it("returns the parsed env when it is valid", () => {
    expect(validateEnvOrExit({ NODE_ENV: "test" }).NODE_ENV).toBe("test");
  });
});
