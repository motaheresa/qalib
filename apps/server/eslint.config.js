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
];
