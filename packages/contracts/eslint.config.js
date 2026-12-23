import { builtinModules } from "node:module";

import { createConfig } from "@qalib/config/eslint";

const FRAMEWORK_FREE =
  "@qalib/contracts is imported by the browser too, so it must stay framework-free: no Node built-ins and no NestJS. Keep runtime-specific code in apps/server or apps/web.";

export default [
  ...createConfig(import.meta.dirname),
  {
    files: ["src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          // Node built-ins by bare name ("fs", "path", "crypto", ...).
          paths: builtinModules.map((name) => ({
            name,
            message: FRAMEWORK_FREE,
          })),
          patterns: [
            { group: ["node:*"], message: FRAMEWORK_FREE },
            { group: ["@nestjs/*"], message: FRAMEWORK_FREE },
          ],
        },
      ],
    },
  },
];
