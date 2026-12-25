import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      // The "@/..." import alias from tsconfig.json.
      {
        find: /^@\//,
        replacement: fileURLToPath(new URL("./src/", import.meta.url)),
      },
      // "server-only" throws outside React Server Components, by design.
      {
        find: "server-only",
        replacement: fileURLToPath(
          new URL("./test/support/server-only.ts", import.meta.url),
        ),
      },
    ],
  },
  test: {
    include: ["test/**/*.test.ts"],
    server: {
      deps: {
        // next-intl imports "next/server" without an extension, which Node's
        // ESM resolution rejects outside a bundler: let Vite resolve it.
        inline: ["next-intl"],
      },
    },
  },
});
