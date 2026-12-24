import { type AddressInfo, connect, createServer } from "node:net";

import { describe, expect, it } from "vitest";

import { bootstrap, closeServer } from "../src/bootstrap.js";
import { configSchema } from "../src/config/config.schema.js";
import { WorkerService } from "../src/worker.service.js";
import { requireTestDatabaseUrl } from "./support/test-database.js";

const HOST = "127.0.0.1";

/** Asks the OS for a port that is free right now. */
async function getFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, HOST, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
  return port;
}

/** True when something accepts TCP connections on the port. */
function canConnect(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ port, host: HOST });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      resolve(false);
    });
  });
}

async function startRole(role: "web" | "worker") {
  const port = await getFreePort();
  const config = configSchema.parse({
    NODE_ENV: "test",
    ROLE: role,
    DATABASE_URL: requireTestDatabaseUrl(),
    HOST,
    PORT: String(port),
  });
  return { port, handles: await bootstrap(config) };
}

describe("ROLE", () => {
  it("web opens the HTTP port (control for the worker test)", async () => {
    const { port, handles } = await startRole("web");
    try {
      expect(await canConnect(port)).toBe(true);
    } finally {
      await closeServer(handles);
    }
  });

  it("worker starts with no HTTP server and opens no port", async () => {
    const { port, handles } = await startRole("worker");
    try {
      expect(handles.web).toBeUndefined();
      expect(handles.worker).toBeDefined();
      expect(await canConnect(port)).toBe(false);
    } finally {
      await closeServer(handles);
    }
  });

  it("worker keeps running until shutdown, then its shutdown hook runs", async () => {
    const { handles } = await startRole("worker");
    const worker = handles.worker?.get(WorkerService);

    expect(worker?.isRunning).toBe(true);
    await closeServer(handles);
    expect(worker?.isRunning).toBe(false);
  });
});
