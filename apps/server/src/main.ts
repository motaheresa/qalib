// Entry point. The order matters: OpenTelemetry can only instrument modules
// that load after it starts, so this file imports nothing from the app
// statically (Nest, Express, Pino...). dependency-cruiser enforces that; see
// packages/config/dependency-cruiser.mjs. The app itself is loaded with a
// dynamic import, last.
import { startTelemetry } from "./common/observability/telemetry.js";
import { loadEnvFileIfExists } from "./config/load-env-file.js";

// 1. .env first, so OTEL_* variables in it count.
loadEnvFileIfExists(".env");
// 2. Telemetry (only if OTEL_EXPORTER_OTLP_ENDPOINT is set).
await startTelemetry(process.env);
// 3. The app: everything it imports is now instrumented.
await import("./server.js");
