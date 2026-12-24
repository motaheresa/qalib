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

/**
 * One walk over an error and everything it references. `copies` maps each
 * original object, array or error to its copy: a reference seen again (a
 * cycle, or the same object twice) gets that copy instead of a new walk, so
 * the copy keeps the same shape, cycles included. Pino's serializer then
 * writes "[Circular]" where a cycle repeats, as it does for any object.
 */
class Censor {
  private readonly copies = new WeakMap<object, unknown>();

  constructor(private readonly secrets: readonly string[]) {}

  value(value: unknown): unknown {
    if (typeof value === "string") {
      return this.secrets.reduce(
        (text, secret) => text.split(secret).join(CENSOR),
        value,
      );
    }
    if (value === null || typeof value !== "object") {
      return value;
    }
    if (this.copies.has(value)) {
      return this.copies.get(value);
    }
    if (value instanceof Error) {
      return this.error(value);
    }
    if (Array.isArray(value)) {
      const copy: unknown[] = [];
      this.copies.set(value, copy); // before the items: they may point back
      for (const item of value) {
        copy.push(this.value(item));
      }
      return copy;
    }
    const copy: Record<string, unknown> = {};
    this.copies.set(value, copy);
    for (const [key, item] of Object.entries(value)) {
      copy[key] = this.value(item);
    }
    return copy;
  }

  error(error: Error): Error {
    const known = this.copies.get(error);
    if (known !== undefined) {
      return known as Error;
    }
    // Same prototype, so Pino's err serializer still reports the real type.
    const copy = Object.create(Object.getPrototypeOf(error) as object) as Error;
    this.copies.set(error, copy); // before the properties: a cause may loop
    // Own properties, enumerable or not (message, stack, code, cause, ...).
    // Read through the property, not its descriptor: in V8 `stack` is an
    // accessor, and the copy keeps its censored value as plain data.
    for (const key of Object.getOwnPropertyNames(error)) {
      const descriptor = Object.getOwnPropertyDescriptor(error, key);
      Object.defineProperty(copy, key, {
        value: this.value((error as unknown as Record<string, unknown>)[key]),
        enumerable: descriptor?.enumerable ?? false,
        writable: true,
        configurable: true,
      });
    }
    return copy;
  }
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
  const censor = new Censor(ordered);
  if (error instanceof Error) {
    return censor.error(error);
  }
  return new Error(String(censor.value(String(error))));
}
