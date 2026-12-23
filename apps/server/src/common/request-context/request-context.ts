import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `callback` (and everything it awaits) inside the given request context. */
export function runWithRequestContext<T>(
  context: RequestContext,
  callback: () => T,
): T {
  return storage.run(context, callback);
}

/** The current request's id, or undefined outside a request (e.g. the worker). */
export function getRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
