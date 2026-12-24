import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { initSentry } from "./common/observability/sentry.js";
import { loadConfigOrExit } from "./config/load-config.js";

// Loaded by main.ts only after telemetry has started (see main.ts).
const config = loadConfigOrExit(process.env);
initSentry(config);
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
