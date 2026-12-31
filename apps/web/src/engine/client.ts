// SPDX-License-Identifier: GPL-2.0-only
// The page's side of the engine worker (INT-03, WP-WEB-02). `run` returns a
// promise for the operation's result; a newer `run` supersedes the one
// before it, whose promise rejects with an EngineError of code
// `superseded`, so a view can keep only the latest answer while the user
// types. The status store tells the page whether the engine is loading,
// ready or failed.
import type { MetreEntry, Versions } from "@zihaf/engine";
import { createStore, type Store } from "../store.ts";
import type { ArtefactHashes, ErrorCode, Op, Operations, Reply, Request } from "./protocol.ts";

export type Status =
  | { readonly state: "idle" }
  | { readonly state: "loading"; readonly loaded: number; readonly total: number }
  | {
      readonly state: "ready";
      readonly versions: Versions;
      readonly metres: readonly MetreEntry[];
      readonly artefacts: ArtefactHashes;
    }
  | { readonly state: "failed"; readonly message: string };

export class EngineError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "EngineError";
    this.code = code;
  }
}

/** What the client needs of a Worker; a fake in tests. */
export interface Port {
  postMessage(message: Request): void;
  addEventListener(type: "message", listener: (e: { data: unknown }) => void): void;
}

export interface Ran<O extends Op> {
  readonly result: Operations[O]["result"];
  /** Lines computed; the rest came from the worker's line cache. */
  readonly computed: number;
}

export interface EngineClient {
  readonly status: Store<Status>;
  /** Starts the worker and the artefact download; later calls do nothing. */
  start(): void;
  run<O extends Op>(op: O, input: Operations[O]["input"]): Promise<Ran<O>>;
  /** Cancels the request in flight, if any. */
  cancel(): void;
}

interface Pending {
  resolve(r: Ran<Op>): void;
  reject(e: EngineError): void;
}

export function createEngineClient(open: () => Port, base: string): EngineClient {
  const status = createStore<Status>({ state: "idle" });
  let port: Port | undefined;
  let next = 1;
  const pending = new Map<number, Pending>();

  function receive(data: unknown): void {
    const m = data as Reply;
    if (m.type === "update") {
      status.value =
        m.state === "ready"
          ? { state: "ready", versions: m.versions, metres: m.metres, artefacts: m.artefacts }
          : { state: "loading", loaded: m.loaded, total: m.total };
    } else if (m.type === "result") {
      pending.get(m.id)?.resolve({ result: m.result, computed: m.computed });
      pending.delete(m.id);
    } else if (m.type === "error") {
      if (m.code === "load") status.value = { state: "failed", message: m.message };
      if (m.id !== null) {
        pending.get(m.id)?.reject(new EngineError(m.code, m.message));
        pending.delete(m.id);
      }
    }
  }

  function start(): void {
    if (port) return;
    port = open();
    port.addEventListener("message", (e) => receive(e.data));
    status.value = { state: "loading", loaded: 0, total: 0 };
    port.postMessage({ type: "init", base });
  }

  return {
    status,
    start,
    run(op, input) {
      start();
      // Latest wins: settle the older requests now, without waiting for the
      // worker to say so, so a view never renders a stale answer.
      for (const [id, p] of pending) {
        p.reject(new EngineError("superseded", "replaced by a newer request"));
        pending.delete(id);
      }
      const id = next++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve: resolve as Pending["resolve"], reject });
        port?.postMessage({ type: "run", id, op, input });
      });
    },
    cancel() {
      for (const [id, p] of pending) {
        port?.postMessage({ type: "cancel", id });
        p.reject(new EngineError("cancelled", "cancelled"));
        pending.delete(id);
      }
    },
  };
}
