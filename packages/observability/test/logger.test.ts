import { describe, expect, it } from "vitest";

import {
  buildPinoOptions,
  buildRedactPaths,
  createLogger,
  isPrettyLogging,
} from "../src/logger.js";

describe("isPrettyLogging", () => {
  it.each([
    ["development", true],
    ["production", false],
    ["test", false],
    ["Development", false],
    [undefined, false],
  ])("NODE_ENV=%s -> %s", (nodeEnv, pretty) => {
    expect(isPrettyLogging(nodeEnv)).toBe(pretty);
  });
});

describe("buildPinoOptions", () => {
  it("writes JSON unless pretty, always with redaction", () => {
    const json = buildPinoOptions(false);
    expect(json.transport).toBeUndefined();
    expect(json.redact).toEqual({
      paths: buildRedactPaths(),
      censor: "[REDACTED]",
    });
    expect(buildPinoOptions(true).transport).toEqual({ target: "pino-pretty" });
  });

  it("covers sensitive headers, and sensitive fields up to two levels down", () => {
    const paths = buildRedactPaths();
    expect(paths).toContain('req.headers["authorization"]');
    expect(paths).toContain('req.headers["cookie"]');
    expect(paths).toContain("password");
    expect(paths).toContain("*.*.token");
  });
});

describe("createLogger", () => {
  it("logs JSON lines with secrets redacted", () => {
    const lines: string[] = [];
    const logger = createLogger({
      pretty: false,
      destination: { write: (line: string) => lines.push(line) },
    });
    logger.info({ user: { password: "hunter2" }, apiKey: "k-123" }, "hello");

    const [line] = lines;
    expect(JSON.parse(line ?? "{}")).toMatchObject({
      level: 30,
      msg: "hello",
      user: { password: "[REDACTED]" },
      apiKey: "[REDACTED]",
    });
    expect(lines.join("")).not.toMatch(/hunter2|k-123/);
  });
});
