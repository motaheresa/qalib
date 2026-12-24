import { createRequire } from "node:module";

import { cruise, type ICruiseResult } from "dependency-cruiser";
import extractDepcruiseConfig from "dependency-cruiser/config-utl/extract-depcruise-config";
import { describe, expect, it } from "vitest";

/**
 * The architecture rules themselves are tested on fixtures in packages/config.
 * This checks the server's own code: no violations, and dependency-cruiser
 * resolves every import (an unresolved import would silently skip the rules
 * that look at where it points).
 */
describe("architecture of apps/server/src", () => {
  it("follows the rules, with every import resolved", async () => {
    const config = await extractDepcruiseConfig(
      createRequire(import.meta.url).resolve(
        "@qalib/config/dependency-cruiser",
      ),
    );
    const { output } = await cruise(["apps/server/src"], {
      ...config.options,
      ruleSet: { forbidden: config.forbidden ?? [] },
      validate: true,
    });
    const result = output as ICruiseResult;

    expect(result.summary.violations).toEqual([]);
    const unresolved = result.modules.flatMap((module) =>
      module.dependencies
        .filter((dependency) => dependency.couldNotResolve)
        .map((dependency) => `${module.source} -> ${dependency.module}`),
    );
    expect(unresolved).toEqual([]);
  });
});
