import { createConfig } from "./eslint.js";

export default [
  // Fixtures for the architecture tests: small fake repos that break the
  // rules on purpose. They are not part of any tsconfig.
  { ignores: ["test/fixtures/**"] },
  ...createConfig(import.meta.dirname),
];
