import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Qalib has one product version (docs/releases.md): the server and the web
 * app always carry the same one. The release workflow checks the tag
 * against it.
 */

const APPS = ["server", "web"] as const;

function appVersion(app: (typeof APPS)[number]): unknown {
  const file = new URL(`../../../apps/${app}/package.json`, import.meta.url);
  const packageJson = JSON.parse(readFileSync(file, "utf8")) as {
    version?: unknown;
  };
  return packageJson.version;
}

describe("the product version", () => {
  it.each(APPS)("apps/%s has a plain X.Y.Z version", (app) => {
    expect(appVersion(app)).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("is the same in apps/server and apps/web", () => {
    expect(appVersion("web")).toBe(appVersion("server"));
  });
});
