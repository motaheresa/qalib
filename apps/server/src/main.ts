import "reflect-metadata";

import { bootstrap, registerShutdownHandlers } from "./bootstrap.js";
import { loadConfigOrExit } from "./config/load-config.js";

const config = loadConfigOrExit(process.env);
const handles = await bootstrap(config);
registerShutdownHandlers(handles);
