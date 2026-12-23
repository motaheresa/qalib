import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Vite's default transform (esbuild/oxc) can't emit decorator metadata, which
  // Nest's dependency injection needs. SWC can: it reads experimentalDecorators
  // and emitDecoratorMetadata from tsconfig.json, the same settings as the build.
  plugins: [swc.vite()],
  test: {
    include: ["test/**/*.test.ts"],
    setupFiles: ["reflect-metadata"],
    // Integration tests boot real Nest apps, many files in parallel. On a cold
    // run under load (CI, or turbo running build/lint/typecheck alongside) one
    // boot took ~4.3s, too close to Vitest's 5s default. A real hang still fails.
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
