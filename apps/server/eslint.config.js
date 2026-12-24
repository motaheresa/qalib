import { createConfig } from "@qalib/config/eslint";

export default [
  ...createConfig(import.meta.dirname),
  {
    rules: {
      // Nest modules are empty classes that only carry a decorator.
      "@typescript-eslint/no-extraneous-class": [
        "error",
        { allowWithDecorator: true },
      ],
    },
  },
  {
    // Dependency direction (AGENTS.md): modules may import from common;
    // common never imports from src/modules/*.
    files: ["src/common/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/modules/**"],
              message:
                "src/common is shared infrastructure and must not depend on feature modules. Move the shared piece into src/common, or let the module depend on common instead.",
            },
          ],
        },
      ],
    },
  },
  {
    // Load order (see src/main.ts): telemetry must start before Nest, Express
    // and Pino load, so main.ts statically imports only these two files and
    // loads the app with a dynamic import.
    files: ["src/main.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Anything except exactly these two paths. (A glob allow-list
              // can't work: "!" can't re-include a file once "*" matched its
              // folder.)
              regex:
                "^(?!(\\./config/load-env-file\\.js|\\./common/observability/telemetry\\.js)$)",
              message:
                "main.ts must not statically import the app: OpenTelemetry has to start first. Load app code through the dynamic import of ./server.js.",
            },
          ],
        },
      ],
    },
  },
];
