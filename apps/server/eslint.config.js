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
];
