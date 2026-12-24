import { join } from "node:path";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The monorepo root, set explicitly so Next never guesses it from lockfiles
// outside the repo. Standalone output traces workspace packages from here.
const REPO_ROOT = join(import.meta.dirname, "..", "..");

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, for the Docker image later.
  output: "standalone",
  outputFileTracingRoot: REPO_ROOT,
  turbopack: { root: REPO_ROOT },
};

// Reads src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
