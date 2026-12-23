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
  },
});
