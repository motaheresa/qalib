import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import {
  cruise,
  type IConfiguration,
  type ICruiseResult,
} from "dependency-cruiser";
import extractDepcruiseConfig from "dependency-cruiser/config-utl/extract-depcruise-config";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * The architecture rules in packages/config/dependency-cruiser.mjs, run on
 * fixtures: each folder under test/fixtures/architecture/<rule>/ holds a small
 * fake repo (apps/server/src/..., packages/contracts/src/...) that breaks that
 * rule ("bad") or follows it ("good").
 */

const CONFIG_FILE = createRequire(import.meta.url).resolve(
  "@qalib/config/dependency-cruiser",
);
const FIXTURES = fileURLToPath(
  new URL("fixtures/architecture/", import.meta.url),
);

const RULES = [
  "module-public-api",
  "outside-modules-use-index",
  "module-index-exports",
  "module-tables-private",
  "no-module-cycles",
  "common-not-to-modules",
  "main-imports-only-bootstrap",
  "contracts-no-node-builtins",
  "contracts-no-nestjs",
];

let config: IConfiguration;

beforeAll(async () => {
  // Loaded the same way the depcruise CLI loads it in `pnpm lint`.
  config = await extractDepcruiseConfig(CONFIG_FILE);
});

/** Cruises with our rules; `baseDir` defaults to the config's (repo root). */
async function cruiseWithOurRules(
  files: string[],
  baseDir?: string,
): Promise<ICruiseResult> {
  const { output } = await cruise(files, {
    ...config.options,
    ...(baseDir === undefined ? {} : { baseDir }),
    ruleSet: { forbidden: config.forbidden ?? [] },
    validate: true,
  });
  if (typeof output === "string") {
    throw new Error("Expected a cruise result object, not reporter output");
  }
  return output;
}

function brokenRules(result: ICruiseResult): string[] {
  return [...new Set(result.summary.violations.map((v) => v.rule.name))];
}

describe("architecture rules", () => {
  it("covers every rule in the config with fixtures", () => {
    const names = (config.forbidden ?? []).map((rule) => rule.name);
    expect(names.sort()).toEqual([...RULES].sort());
  });

  describe.each(RULES)("%s", (rule) => {
    it("fails the bad fixture with this rule only", async () => {
      const result = await cruiseWithOurRules(["."], `${FIXTURES}${rule}/bad`);
      expect(brokenRules(result)).toEqual([rule]);
      expect(result.summary.error).toBeGreaterThan(0);
    });

    it("passes the good fixture", async () => {
      const result = await cruiseWithOurRules(["."], `${FIXTURES}${rule}/good`);
      expect(result.summary.totalCruised).toBeGreaterThan(0);
      expect(result.summary.violations).toEqual([]);
    });
  });

  it("passes the real code, with every import resolved", async () => {
    const result = await cruiseWithOurRules([
      "apps/server/src",
      "packages/contracts/src",
    ]);
    expect(result.summary.violations).toEqual([]);
    const unresolved = result.modules.flatMap((module) =>
      module.dependencies
        .filter((dependency) => dependency.couldNotResolve)
        .map((dependency) => `${module.source} -> ${dependency.module}`),
    );
    expect(unresolved).toEqual([]);
  });
});
