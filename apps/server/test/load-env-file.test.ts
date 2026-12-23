import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadEnvFileIfExists } from "../src/config/load-env-file.js";

describe("loadEnvFileIfExists", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "qalib-env-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    delete process.env.QALIB_TEST_FROM_FILE;
    delete process.env.QALIB_TEST_ALREADY_SET;
  });

  it("does nothing and returns false when the file is missing", () => {
    expect(loadEnvFileIfExists(join(dir, ".env"))).toBe(false);
  });

  it("loads the file, and variables already set in the environment win", () => {
    const path = join(dir, ".env");
    writeFileSync(
      path,
      "QALIB_TEST_FROM_FILE=file\nQALIB_TEST_ALREADY_SET=file\n",
    );
    process.env.QALIB_TEST_ALREADY_SET = "environment";

    expect(loadEnvFileIfExists(path)).toBe(true);
    expect(process.env.QALIB_TEST_FROM_FILE).toBe("file");
    expect(process.env.QALIB_TEST_ALREADY_SET).toBe("environment");
  });
});
