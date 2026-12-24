import { createConfig } from "@qalib/config/eslint";

// Architecture rules (module boundaries, common -> modules, main.ts load order)
// live in packages/config/dependency-cruiser.mjs, not here.
export default [
  // Fixtures for the architecture tests: small fake repos that break the
  // rules on purpose. They are not part of the app or its tsconfig.
  { ignores: ["test/fixtures/architecture/**"] },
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
];
