import nextPlugin from "@next/eslint-plugin-next";
import { createConfig } from "@qalib/config/eslint";
import reactHooks from "eslint-plugin-react-hooks";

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
];
