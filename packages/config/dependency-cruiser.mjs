// @ts-check
import { fileURLToPath, URL } from "node:url";

/**
 * Architecture rules for the whole repo, checked by dependency-cruiser in each
 * package's `lint` script. Code-style rules live in ESLint (eslint.js).
 *
 * Paths are relative to the repo root (`baseDir`), so one config can hold the
 * rules of every package: `apps/server/src/...`, `apps/web/src/...`,
 * `packages/contracts/src/...`.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

const SERVER = "^apps/server/src/";
const MODULES = `${SERVER}modules/`;
const CONTRACTS = "^packages/contracts/src/";
const WEB = "^apps/web/src/";
const FEATURES = `${WEB}features/`;

const FRAMEWORK_FREE =
  "@qalib/contracts is imported by the browser too, so it must stay framework-free: no Node built-ins and no NestJS. Keep runtime-specific code in apps/server or apps/web.";

/** @type {import("dependency-cruiser").IConfiguration} */
const config = {
  forbidden: [
    {
      name: "module-public-api",
      comment:
        "A module may use another module only through its public API: import from modules/<name>/index.js, never from a file inside it. If what you need isn't exported there, ask that module to export it from its service or as a public type.",
      severity: "error",
      from: { path: `${MODULES}([^/]+)/` },
      to: {
        path: `${MODULES}[^/]+/`,
        pathNot: [
          `${MODULES}$1/`,
          `${MODULES}[^/]+/index\\.ts$`,
          // Reported by module-tables-private, with its own message.
          "\\.schema\\.ts$",
        ],
      },
    },
    {
      name: "outside-modules-use-index",
      comment:
        "Code outside src/modules (app.module.ts, worker.module.ts, ...) uses a module only through its public API: import from modules/<name>/index.js, never from a file inside it.",
      severity: "error",
      from: {
        path: SERVER,
        pathNot: [`${MODULES}`, `${SERVER}common/`],
      },
      to: {
        path: `${MODULES}[^/]+/`,
        pathNot: `${MODULES}[^/]+/index\\.ts$`,
      },
    },
    {
      name: "module-index-exports",
      comment:
        "A module's index.ts is its public API: it re-exports only the Nest module (<name>.module.ts), the service it exports (<name>.service.ts) and public types (*.types.ts). Keep controllers, schemas and helpers private to the module.",
      severity: "error",
      from: { path: `${MODULES}([^/]+)/index\\.ts$` },
      to: {
        pathNot: `${MODULES}$1/($1\\.module|$1\\.service|[^/]+\\.types)\\.ts$`,
      },
    },
    {
      name: "module-tables-private",
      comment:
        "Tables are private to the module that owns them: never import another module's *.schema.ts. Read or change that data through the owning module's service.",
      severity: "error",
      from: { path: `${MODULES}([^/]+)/` },
      to: {
        path: `${MODULES}[^/]+/.+\\.schema\\.ts$`,
        pathNot: `${MODULES}$1/`,
      },
    },
    {
      name: "no-module-cycles",
      comment:
        "Modules must not depend on each other in a cycle. Move the shared piece into src/common, or let only one of the two modules depend on the other.",
      severity: "error",
      from: { path: `${MODULES}([^/]+)/` },
      to: {
        circular: true,
        via: { pathNot: `${MODULES}$1/` },
      },
    },
    {
      name: "common-not-to-modules",
      comment:
        "src/common is shared infrastructure and must not depend on feature modules. Move the shared piece into src/common, or let the module depend on common instead.",
      severity: "error",
      from: { path: `${SERVER}common/` },
      to: { path: MODULES },
    },
    {
      name: "main-imports-only-bootstrap",
      comment:
        "main.ts must not statically import the app: OpenTelemetry has to start first. It imports only config/load-env-file.js and common/observability/telemetry.js; load app code through the dynamic import of ./server.js.",
      severity: "error",
      from: { path: `${SERVER}main\\.ts$` },
      to: {
        pathNot: `${SERVER}(config/load-env-file|common/observability/telemetry)\\.ts$`,
        dependencyTypesNot: ["dynamic-import"],
      },
    },
    {
      name: "feature-public-api",
      comment:
        "A feature may use another feature only through its public API: import from @/features/<name> (its index.ts), never from a file inside it. If what you need isn't exported there, export it from that feature's index.ts.",
      severity: "error",
      from: { path: `${FEATURES}([^/]+)/` },
      to: {
        path: `${FEATURES}[^/]+/`,
        pathNot: [`${FEATURES}$1/`, `${FEATURES}[^/]+/index\\.tsx?$`],
      },
    },
    {
      name: "outside-features-use-index",
      comment:
        "Code outside src/features (routes in src/app, src/i18n, ...) uses a feature only through its public API: import from @/features/<name> (its index.ts), never from a file inside it.",
      severity: "error",
      from: {
        path: WEB,
        pathNot: [FEATURES, `${WEB}shared/`],
      },
      to: {
        path: `${FEATURES}[^/]+/`,
        pathNot: `${FEATURES}[^/]+/index\\.tsx?$`,
      },
    },
    {
      name: "shared-not-to-features",
      comment:
        "src/shared is used by every feature, so it must not depend on any of them. Move the shared piece into src/shared, or let the feature pass it in (props, arguments).",
      severity: "error",
      from: { path: `${WEB}shared/` },
      to: { path: FEATURES },
    },
    {
      name: "contracts-no-node-builtins",
      comment: FRAMEWORK_FREE,
      severity: "error",
      from: { path: CONTRACTS },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "contracts-no-nestjs",
      comment: FRAMEWORK_FREE,
      severity: "error",
      from: { path: CONTRACTS },
      to: { path: "(^|/)@nestjs/" },
    },
  ],
  options: {
    baseDir: REPO_ROOT,
    // Count `import type` too: a type-only import couples modules as well.
    tsPreCompilationDeps: true,
    // Keep npm and Node built-ins in the graph (the contracts rules need
    // them), but don't cruise into them.
    doNotFollow: { path: "node_modules" },
    skipAnalysisNotInRules: true,
    enhancedResolveOptions: {
      // Resolve packages through their package.json "exports" (like Node
      // does); dependency-cruiser does not read it unless told to.
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};

export default config;
