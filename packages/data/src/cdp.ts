// SPDX-License-Identifier: GPL-2.0-only
// A minimal Chrome DevTools Protocol client (WP-QA-04) over Bun's
// WebSocket: commands by flattened session, and events. Enough to drive
// the measurements without a browser-automation dependency.
import { spawn, type Subprocess } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Params = Record<string, unknown>;
interface Message {
  id?: number;
  method?: string;
  params?: Params;
  result?: Params;
  error?: { message: string };
  sessionId?: string;
}

export interface Cdp {
  send(method: string, params?: Params, sessionId?: string): Promise<Params>;
  on(method: string, fn: (params: Params, sessionId?: string) => void): void;
  close(): Promise<void>;
}

/** Starts headless Chrome with a fresh profile and connects to it. */
export async function launch(chrome = process.env.CHROME ?? "google-chrome"): Promise<Cdp> {
  const profile = await mkdtemp(join(tmpdir(), "zihaf-chrome-"));
  const proc: Subprocess = spawn(
    [
      chrome,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-extensions",
      "about:blank",
    ],
    { stderr: "pipe", stdout: "ignore" },
  );
  // Chrome prints the browser's WebSocket URL on stderr when it is ready.
  const reader = (proc.stderr as ReadableStream<Uint8Array>).getReader();
  let seen = "";
  let ws: string | undefined;
  const deadline = Date.now() + 20_000;
  while (ws === undefined) {
    if (Date.now() > deadline) throw new Error(`Chrome did not start: ${seen.slice(-400)}`);
    const { done, value } = await reader.read();
    if (done) throw new Error(`Chrome exited: ${seen.slice(-400)}`);
    seen += new TextDecoder().decode(value);
    ws = /DevTools listening on (ws:\/\/\S+)/.exec(seen)?.[1];
  }
  void (async () => {
    while (!(await reader.read()).done);
  })();

  const socket = new WebSocket(ws);
  await new Promise<void>((ok, fail) => {
    socket.addEventListener("open", () => ok());
    socket.addEventListener("error", () => fail(new Error("CDP connection failed")));
  });
  let next = 1;
  const waiting = new Map<number, { ok: (r: Params) => void; fail: (e: Error) => void }>();
  const listeners = new Map<string, ((p: Params, s?: string) => void)[]>();
  socket.addEventListener("message", (e) => {
    const m = JSON.parse(String(e.data)) as Message;
    if (m.id !== undefined) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w?.fail(new Error(m.error.message));
      else w?.ok(m.result ?? {});
    } else if (m.method)
      for (const fn of listeners.get(m.method) ?? []) fn(m.params ?? {}, m.sessionId);
  });
  return {
    send: (method, params = {}, sessionId) =>
      new Promise((ok, fail) => {
        const id = next++;
        waiting.set(id, { ok, fail });
        socket.send(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }));
      }),
    on: (method, fn) => listeners.set(method, [...(listeners.get(method) ?? []), fn]),
    close: async () => {
      socket.close();
      proc.kill();
      await proc.exited;
      await rm(profile, { recursive: true, force: true });
    },
  };
}
