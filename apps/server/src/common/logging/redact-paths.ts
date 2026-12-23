/** Request headers whose values must never reach the logs. */
const SENSITIVE_HEADERS = ["authorization", "cookie", "x-api-key"];

/** Field names whose values must never reach the logs, wherever they appear. */
const SENSITIVE_FIELDS = ["password", "token", "secret", "apiKey"];

/**
 * Pino's redaction needs exact paths: a `*` wildcard matches exactly one level,
 * and there is no "any depth". So each field is covered at the top level and
 * up to two levels down (`password`, `*.password`, `*.*.password`).
 * A field nested deeper than that is NOT redacted: don't log such objects.
 */
const FIELD_DEPTH = 3;

export function buildRedactPaths(): string[] {
  const headerPaths = SENSITIVE_HEADERS.map(
    (header) => `req.headers["${header}"]`,
  );
  const fieldPaths = SENSITIVE_FIELDS.flatMap((field) =>
    Array.from(
      { length: FIELD_DEPTH },
      (_, depth) => `${"*.".repeat(depth)}${field}`,
    ),
  );
  return [...headerPaths, ...fieldPaths];
}
