import { afterEach, describe, expect, it, vi } from "vitest";

import { loadConfigOrExit, parseConfig } from "../src/config/load-config.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseConfig", () => {
  it("applies the secure defaults when the env is empty", () => {
    expect(parseConfig({})).toEqual({
      success: true,
      config: {
        NODE_ENV: "production",
        ROLE: "all",
        PORT: 3000,
        HOST: "127.0.0.1",
      },
    });
  });

  it("reports every invalid variable at once", () => {
    const result = parseConfig({ NODE_ENV: "x", ROLE: "foo", PORT: "abc" });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues).toHaveLength(3);
    expect(result.issues.join("\n")).toMatch(/NODE_ENV:/);
    expect(result.issues.join("\n")).toMatch(/ROLE:/);
    expect(result.issues.join("\n")).toMatch(/PORT:/);
  });

  it("rejects a port outside 1-65535", () => {
    expect(parseConfig({ PORT: "70000" }).success).toBe(false);
  });
});

describe("loadConfigOrExit", () => {
  it("prints every issue and exits with code 1", () => {
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit called");
    });
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    expect(() => loadConfigOrExit({ ROLE: "foo", PORT: "abc" })).toThrow(
      "process.exit called",
    );

    expect(exit).toHaveBeenCalledWith(1);
    const output = error.mock.calls.flat().join("\n");
    expect(output).toMatch(/ROLE:/);
    expect(output).toMatch(/PORT:/);
  });
});
