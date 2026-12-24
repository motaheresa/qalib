import nextPlugin from "@next/eslint-plugin-next";
import { createConfig } from "@qalib/config/eslint";
import reactHooks from "eslint-plugin-react-hooks";

import noPhysicalTailwindClasses from "./eslint-rules/no-physical-tailwind-classes.js";

export default [
  {
    ignores: [
      ".next/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...createConfig(import.meta.dirname),
  // Next's own rules (recommended + Core Web Vitals). eslint-config-next is
  // not used: its react, jsx-a11y and import plugins don't support ESLint 10.
  nextPlugin.configs["core-web-vitals"],
  reactHooks.configs.flat.recommended,
  {
    // Arabic is first-class: physical sides (ml-, left-, text-right, ...)
    // don't flip in RTL. See eslint-rules/no-physical-tailwind-classes.js.
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      qalib: {
        rules: { "no-physical-tailwind-classes": noPhysicalTailwindClasses },
      },
    },
    rules: { "qalib/no-physical-tailwind-classes": "error" },
  },
];
