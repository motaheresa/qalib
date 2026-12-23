import { Logger } from "@nestjs/common";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";

import { type ServerHandles, shutdownGracefully } from "../src/bootstrap.js";

const TIMEOUT_MS = 50;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A handle whose close() resolves, or never resolves when `hangs` is true. */
function fakeHandles(hangs: boolean): ServerHandles {
  const close = (): Promise<void> =>
    hangs ? new Promise<void>(() => undefined) : Promise.resolve();
  return {
    worker: { close } as unknown as NonNullable<ServerHandles["worker"]>,
  };
}

describe("shutdownGracefully", () => {
  let exit: MockInstance<typeof process.exit>;
  let logError: MockInstance<Logger["error"]>;

  beforeEach(() => {
    // A no-op: the real process.exit would end the test run.
    exit = vi
      .spyOn(process, "exit")
      .mockImplementation(() => undefined as never);
    logError = vi
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exits with code 1 and logs an error when closing hangs", async () => {
    void shutdownGracefully(fakeHandles(true), "SIGTERM", TIMEOUT_MS);

    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledWith(1);
    });
    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining("did not finish within 50 ms"),
    );
  });

  it("uses an unref'd timer, so it never keeps the process alive", () => {
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");

    void shutdownGracefully(fakeHandles(true), "SIGTERM", TIMEOUT_MS);

    const timer = setTimeoutSpy.mock.results[0]?.value as NodeJS.Timeout;
    try {
      expect(timer.hasRef()).toBe(false);
    } finally {
      // Never let this timer fire during the next test.
      clearTimeout(timer);
    }
  });

  it("exits with code 0 when closing finishes, and clears the timer", async () => {
    await shutdownGracefully(fakeHandles(false), "SIGINT", TIMEOUT_MS);
    await wait(TIMEOUT_MS * 2);

    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
  });
});
