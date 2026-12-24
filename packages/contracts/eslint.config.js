import { createConfig } from "@qalib/config/eslint";

// The "framework-free" rule (no Node built-ins, no NestJS) lives in
// packages/config/dependency-cruiser.mjs, with the other architecture rules.
export default createConfig(import.meta.dirname);
