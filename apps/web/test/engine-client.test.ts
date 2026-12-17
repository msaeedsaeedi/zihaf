// SPDX-License-Identifier: GPL-2.0-only
// INT-03, the page's side: a newer request settles the older one at once
// as superseded, replies reach the right promise, and the status signal
// follows the worker's updates.
import { expect, test } from "bun:test";
import type { PoemResult, Versions } from "@zihaf/engine";
import { createEngineClient, EngineError, type Port } from "../src/engine/client.ts";
import type { Reply, Request } from "../src/engine/protocol.ts";

function fakePort() {
  const sent: Request[] = [];
  let listener: (e: { data: unknown }) => void = () => {};
  const port: Port = {
    postMessage: (m) => void sent.push(m),
    addEventListener: (_t, l) => {
      listener = l;
    },
  };
  return { port, sent, reply: (r: Reply) => listener({ data: r }) };
}

const poem = {
  lines: [],
  dominant: null,
  free: null,
  outliers: [],
  missingZer: null,
} satisfies PoemResult;
const versions = {
  engine: "0",
  lexicon: "l",
  catalogue: "c",
  g2p: null,
  config: "k",
} satisfies Versions;

test("the worker starts once, on the first run, with the site root", () => {
  const p = fakePort();
  let opened = 0;
  const c = createEngineClient(() => (opened++, p.port), "https://zihaf.test/");
  expect(c.status.value).toEqual({ state: "idle" });
  void c.run("scanPoem", { lines: ["a"] }).catch(() => {});
  c.start();
  expect(opened).toBe(1);
  expect(p.sent[0]).toEqual({ type: "init", base: "https://zihaf.test/" });
  expect(p.sent[1]).toEqual({ type: "run", id: 1, op: "scanPoem", input: { lines: ["a"] } });
  expect(c.status.value.state).toBe("loading");
});

test("a newer run rejects the older one as superseded; the reply reaches the newer", async () => {
  const p = fakePort();
  const c = createEngineClient(() => p.port, "https://zihaf.test/");
  const first = c.run("scanPoem", { lines: ["a"] });
  const second = c.run("scanPoem", { lines: ["b"] });
  const err = await first.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(EngineError);
  expect((err as EngineError).code).toBe("superseded");
  // The worker's late answer to the first request is ignored.
  p.reply({ type: "result", id: 1, op: "scanPoem", result: poem, computed: 1 });
  p.reply({ type: "result", id: 2, op: "scanPoem", result: poem, computed: 0 });
  expect(await second).toEqual({ result: poem, computed: 0 });
});

test("an error reply rejects with its code; a load error marks the engine failed", async () => {
  const p = fakePort();
  const c = createEngineClient(() => p.port, "https://zihaf.test/");
  const r = c.run("scanPoem", { lines: ["a"] });
  p.reply({ type: "error", id: null, code: "load", message: "HTTP 503" });
  p.reply({ type: "error", id: 1, code: "load", message: "HTTP 503" });
  expect(((await r.catch((e: unknown) => e)) as EngineError).code).toBe("load");
  expect(c.status.value).toEqual({ state: "failed", message: "HTTP 503" });
});

test("status follows loading progress, then ready", () => {
  const p = fakePort();
  const c = createEngineClient(() => p.port, "https://zihaf.test/");
  c.start();
  p.reply({ type: "update", state: "loading", loaded: 5, total: 10 });
  expect(c.status.value).toEqual({ state: "loading", loaded: 5, total: 10 });
  const artefacts = { catalogue: "c".repeat(64), lexicon: "l".repeat(64), g2p: null };
  p.reply({ type: "update", state: "ready", versions, metres: [], artefacts });
  expect(c.status.value).toEqual({ state: "ready", versions, metres: [], artefacts });
});

test("cancel tells the worker and rejects the request as cancelled", async () => {
  const p = fakePort();
  const c = createEngineClient(() => p.port, "https://zihaf.test/");
  const r = c.run("islah", { lines: ["a"] });
  c.cancel();
  expect(p.sent.at(-1)).toEqual({ type: "cancel", id: 1 });
  expect(((await r.catch((e: unknown) => e)) as EngineError).code).toBe("cancelled");
});
