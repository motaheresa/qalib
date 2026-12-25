import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { cruise, type ICruiseResult } from "dependency-cruiser";
import extractDepcruiseConfig from "dependency-cruiser/config-utl/extract-depcruise-config";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";
import { describe, expect, it } from "vitest";

// The web's tsconfig maps "@/..." to src/; the lint script passes it too.
const TSCONFIG = fileURLToPath(new URL("../tsconfig.json", import.meta.url));

/**
 * The architecture rules themselves are tested on fixtures in packages/config.
 * This checks the web app's own code: no violations, and dependency-cruiser
 * resolves every import (an unresolved import would silently skip the rules
 * that look at where it points).
 */
describe("architecture of apps/web/src", () => {
  it("follows the rules, with every import resolved", async () => {
    const config = await extractDepcruiseConfig(
      createRequire(import.meta.url).resolve(
        "@qalib/config/dependency-cruiser",
      ),
    );
    const { output } = await cruise(
      ["apps/web/src"],
      {
        ...config.options,
        tsConfig: { fileName: TSCONFIG },
        ruleSet: { forbidden: config.forbidden ?? [] },
        validate: true,
      },
      undefined,
      { tsConfig: extractTSConfig(TSCONFIG) },
    );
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
