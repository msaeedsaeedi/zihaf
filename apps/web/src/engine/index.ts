// SPDX-License-Identifier: GPL-2.0-only
// The page's one engine worker (WP-WEB-02). Components import `engine`; the
// worker starts on the first `start()` or `run()`.
import { createEngineClient } from "./client.ts";

export { EngineError, type EngineClient, type Ran, type Status } from "./client.ts";

export const engine = createEngineClient(
  () =>
    new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "zihaf-engine" }),
  // The page is rendered on the server too, where there is no location; the
  // worker starts only in the browser (start()).
  typeof location === "undefined" ? "/" : new URL("/", location.href).href,
);
