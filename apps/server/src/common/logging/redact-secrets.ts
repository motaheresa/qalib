const CENSOR = "[REDACTED]";

/**
 * The secrets inside a connection URL: the whole URL and its password (as
 * written and URL-decoded). Nothing is returned for an unparseable URL beyond
 * the URL itself.
 */
export function connectionUrlSecrets(url: string): string[] {
  const secrets = [url];
  try {
    const { password } = new URL(url);
    if (password !== "") {
      secrets.push(password, decodeURIComponent(password));
    }
  } catch {
    // Not a URL: the raw string is still censored.
  }
  return secrets.filter((secret) => secret !== "");
}

function censorValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return secrets.reduce(
      (text, secret) => text.split(secret).join(CENSOR),
      value,
    );
  }
  if (value instanceof Error) {
    return censorError(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => censorValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        censorValue(item, secrets),
      ]),
    );
  }
  return value;
}

function censorError(error: Error, secrets: readonly string[]): Error {
  // Same prototype, so Pino's err serializer still reports the real type.
  const copy = Object.create(Object.getPrototypeOf(error) as object) as Error;
  // Own properties, enumerable or not (message, stack, code, cause, ...).
  // Read through the property, not its descriptor: in V8 `stack` is an
  // accessor, and the copy keeps its censored value as plain data.
  for (const key of Object.getOwnPropertyNames(error)) {
    const descriptor = Object.getOwnPropertyDescriptor(error, key);
    Object.defineProperty(copy, key, {
      value: censorValue(
        (error as unknown as Record<string, unknown>)[key],
        secrets,
      ),
      enumerable: descriptor?.enumerable ?? false,
      writable: true,
      configurable: true,
    });
  }
  return copy;
}

/**
 * A copy of the error, still an Error of the same type (so it is logged as
 * `err` through Pino's serializer), with every occurrence of the given
 * secrets censored in its message, stack and other properties, cause
 * included. Pino's path-based redaction can't do this: a secret can hide
 * inside any string, e.g. Node's "Invalid URL" error keeps the URL in `input`.
 */
export function withoutSecrets(
  error: unknown,
  secrets: readonly string[],
): Error {
  // Longest first, so the URL is censored before the password inside it.
  const ordered = [...secrets].sort((a, b) => b.length - a.length);
  if (error instanceof Error) {
    return censorError(error, ordered);
  }
  return new Error(String(censorValue(String(error), ordered)));
}
