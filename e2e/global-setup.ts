import { existsSync } from "node:fs";
import type { Server } from "node:http";
// @ts-expect-error plain ESM helper without type declarations
import { startStaticServer } from "./static-server.mjs";

export const E2E_PORT = Number(process.env.E2E_PORT ?? 4795);

let server: Server | undefined;

export async function setup() {
  if (!existsSync("dist/index.html")) throw new Error("Run `npm run build` before the e2e tests.");
  server = await startStaticServer("dist", E2E_PORT);
}

export async function teardown() {
  await new Promise((ok) => server?.close(ok));
}
