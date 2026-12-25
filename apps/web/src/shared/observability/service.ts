/** service.name for telemetry and the Sentry release name. */
export const SERVICE_NAME = "qalib-web";

/**
 * The web app's version, from its package.json. next.config.ts reads it at
 * build time and inlines it (Next's `env`), for the server and the browser.
 */
export const SERVICE_VERSION = process.env.QALIB_WEB_VERSION ?? "0.0.0";
