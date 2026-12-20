// @ts-check
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * Shared ESLint flat config for Qalib packages.
 *
 * @param {string} tsconfigRootDir Folder of the package's tsconfig.json
 *   (pass `import.meta.dirname` from the package's eslint.config.js).
 */
export function createConfig(tsconfigRootDir) {
  return defineConfig(
    { ignores: ["dist/**", "coverage/**", ".turbo/**"] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
    },
    {
      // Plain JS files (like eslint.config.js) are not part of any tsconfig,
      // so type-aware rules cannot run on them.
      files: ["**/*.{js,mjs,cjs}"],
      extends: [tseslint.configs.disableTypeChecked],
    },
  );
}
