import { startTelemetry } from "./common/observability/telemetry.js";
import { loadEnvFileIfExists } from "./config/load-env-file.js";

loadEnvFileIfExists();
startTelemetry();
await import("./server.js");
