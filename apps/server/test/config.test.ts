import { afterEach, describe, expect, it, vi } from "vitest";

import { loadConfigOrExit, parseConfig } from "../src/config/load-config.js";
import { MemoryLogs } from "./support/create-test-app.js";

afterEach(() => {
  vi.restoreAllMocks();
});

// Only parsed, never connected to.
const DATABASE_URL = "postgres://qalib@localhost:5432/qalib";

describe("parseConfig", () => {
  it("applies the secure defaults for everything but ROLE and DATABASE_URL", () => {
    expect(parseConfig({ ROLE: "worker", DATABASE_URL })).toEqual({
      success: true,
      config: {
        NODE_ENV: "production",
        ROLE: "worker",
        PORT: 3000,
        HOST: "127.0.0.1",
        DATABASE_URL,
        RUN_MIGRATIONS: true,
        DATABASE_POOL_MAX: 5,
        DATABASE_ACQUIRE_TIMEOUT_MS: 5_000,
        DATABASE_IDLE_TIMEOUT_MS: 30_000,
        DATABASE_STATEMENT_TIMEOUT_MS: 15_000,
        DATABASE_IDLE_IN_TRANSACTION_TIMEOUT_MS: 30_000,
      },
    });
  });

  it("requires DATABASE_URL, and only accepts a Postgres URL", () => {
    expect(parseConfig({ ROLE: "web" }).success).toBe(false);
    expect(
      parseConfig({ ROLE: "web", DATABASE_URL: "mysql://localhost/db" })
        .success,
    ).toBe(false);
    expect(
      parseConfig({
        ROLE: "web",
        DATABASE_URL: "postgresql://localhost/db?sslmode=verify-full",
      }).success,
    ).toBe(true);
  });

  it("reports every invalid variable at once", () => {
    const result = parseConfig({ NODE_ENV: "x", ROLE: "foo", PORT: "abc" });

    expect(result.success).toBe(false);
    if (result.success) return;
    // DATABASE_URL is missing too: every problem is listed together.
    expect(result.issues).toHaveLength(4);
    expect(result.issues.join("\n")).toMatch(/NODE_ENV:/);
    expect(result.issues.join("\n")).toMatch(/ROLE:/);
    expect(result.issues.join("\n")).toMatch(/PORT:/);
    expect(result.issues.join("\n")).toMatch(/DATABASE_URL:/);
  });

  it("requires ROLE: one process per role, no default", () => {
    const result = parseConfig({});

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues.join("\n")).toMatch(/ROLE:/);
  });

  it.each([["all"], ["both"], [""]])("rejects ROLE=%s", (role) => {
    expect(parseConfig({ ROLE: role, DATABASE_URL }).success).toBe(false);
  });

  it("rejects a port outside 1-65535", () => {
    expect(
      parseConfig({ ROLE: "web", DATABASE_URL, PORT: "70000" }).success,
    ).toBe(false);
  });
});

describe("loadConfigOrExit", () => {
  it("logs every issue as one Pino fatal line and exits with code 1", () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit called");
    });
    const logs = new MemoryLogs();

    expect(() =>
      loadConfigOrExit({ ROLE: "foo", PORT: "abc" }, { logDestination: logs }),
    ).toThrow("process.exit called");

    expect(exit).toHaveBeenCalledWith(1);
    const lines = logs.lines();
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line).toMatchObject({
      level: 60, // fatal
      context: "Config",
      msg: "Invalid environment configuration",
    });
    const issues = (line?.issues ?? []) as string[];
    expect(issues.join("\n")).toMatch(/ROLE:/);
    expect(issues.join("\n")).toMatch(/PORT:/);
    expect(issues.join("\n")).toMatch(/DATABASE_URL:/);
  });
});
