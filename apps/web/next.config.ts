import { join } from "node:path";

import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import createNextIntlPlugin from "next-intl/plugin";
import { readPackageVersion } from "@qalib/observability/telemetry";

import { envSchema } from "./src/shared/config/env-schema";

// The monorepo root, set explicitly so Next never guesses it from lockfiles
// outside the repo. Standalone output traces workspace packages from here.
const REPO_ROOT = join(import.meta.dirname, "..", "..");

// Reads src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

export default function nextConfig(phase: string): NextConfig {
  const config: NextConfig = {
    // A self-contained server in .next/standalone, for the Docker image later.
    output: "standalone",
    outputFileTracingRoot: REPO_ROOT,
    turbopack: { root: REPO_ROOT },
    // Inlined at build time for the server and the browser: telemetry's
    // service.version and Sentry's release.
    env: {
      QALIB_WEB_VERSION: readPackageVersion(
        new URL("./package.json", import.meta.url),
      ),
    },
  };

  // Browser code calls /api on the same domain. In production nginx sends it
  // to Nest; in dev this rewrite stands in for nginx. Dev only on purpose.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    const { API_INTERNAL_URL } = envSchema.parse(process.env);
    config.rewrites = () =>
      Promise.resolve([
        {
          source: "/api/:path*",
          destination: `${API_INTERNAL_URL.replace(/\/$/, "")}/api/:path*`,
        },
      ]);
  }

  return withNextIntl(config);
}
