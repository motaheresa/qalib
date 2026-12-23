import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { loadConfigOrExit } from "./config/load-config.js";
import { loadEnvFileIfExists } from "./config/load-env-file.js";

loadEnvFileIfExists(".env");
const config = loadConfigOrExit(process.env);
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
