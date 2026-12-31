// SPDX-License-Identifier: GPL-2.0-only
// The engine worker's message handling (INT-03, WP-WEB-02), apart from the
// worker global so it can be tested in Bun. Requests that arrive before the
// engine is ready wait, and only the latest is run (RS-01: text typed
// during loading is scanned once the engine is ready). A poem is scanned a
// line at a time through the line cache (FR-TAQ-04). Every `SLICE_MS` the
// scan yields, so a newer request can supersede it (latest wins, INT-03).
import {
  checkLimits,
  type Engine,
  type FixedReading,
  type IslahInput,
  type PoemResult,
  type ScanInput,
} from "@zihaf/engine";
import { configHash, isOwnWeight, overridesOf, resolveConfig } from "@zihaf/engine/internal";
import { createLineCache, type LineCache } from "./line-cache.ts";
import type { ArtefactHashes, ErrorCode, Reply, Request } from "./protocol.ts";

/** Longest stretch of work between chances to see a newer request. */
export const SLICE_MS = 8;

export interface HostDeps {
  readonly post: (reply: Reply) => void;
  /** Loads the artefacts and creates the engine; reports progress. */
  readonly load: (
    base: string,
    progress: (loaded: number, total: number) => void,
  ) => Promise<{ readonly engine: Engine; readonly artefacts: ArtefactHashes }>;
  /** Lets queued messages in; in the worker, a macrotask. */
  readonly pause?: () => Promise<void>;
  readonly now?: () => number;
  readonly sliceMs?: number;
}

type Run = Extract<Request, { type: "run" }>;

export interface Host {
  handle(message: unknown): void;
  /** Settles when no request is waiting or running (for tests). */
  idle(): Promise<void>;
}

const isLines = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((l) => typeof l === "string");

const whole = (f: object, k: string): boolean => {
  const v = (f as Record<string, unknown>)[k];
  return Number.isSafeInteger(v) && (v as number) >= 0;
};

/** The input's problem, or null if it may run. */
function inputProblem(r: Run): string | null {
  const input = r.input as Partial<ScanInput & IslahInput> | null;
  if (typeof input !== "object" || input === null || !isLines(input.lines))
    return "input.lines must be a list of strings";
  // The engine reports a fix that names no reading; the shape is ours.
  if (
    input.fixed !== undefined &&
    !(
      Array.isArray(input.fixed) &&
      input.fixed.every(
        (f: unknown) =>
          typeof f === "object" &&
          f !== null &&
          whole(f, "line") &&
          whole(f, "word") &&
          // One or the other, as the schema has it.
          ("izafat" in f
            ? f.izafat === false && !("reading" in f) && !("weights" in f)
            : "weights" in f
              ? !("reading" in f) && isOwnWeight(f.weights)
              : whole(f, "reading")),
      )
    )
  )
    return "input.fixed must be a list of {line, word, reading} whole numbers, {line, word, weights} or {line, word, izafat: false}";
  // A fix for a line not sent has no line result to report it in.
  if (input.fixed?.some((f) => f.line >= (input.lines?.length ?? 0)))
    return "input.fixed names a line that was not sent";
  // resolveConfig checks each group's name; it needs a list to look at.
  if (input.metreGroups !== undefined && !isLines(input.metreGroups))
    return "input.metreGroups must be a list of metre group names";
  const over = checkLimits(r.op, "worker", input);
  return over.length > 0
    ? over.map((v) => `${v.limit} ${v.actual} is over ${v.max}`).join("; ")
    : null;
}

export function createHost(deps: HostDeps): Host {
  const pause = deps.pause ?? (() => new Promise<void>((r) => setTimeout(r, 0)));
  const now = deps.now ?? (() => performance.now());
  const slice = deps.sliceMs ?? SLICE_MS;
  let engine: Engine | undefined;
  let cache: LineCache = createLineCache();
  let failed: string | undefined;
  let started = false;
  /** The last poem scanned: the view diagnoses its lines one after another. */
  let scanned: { readonly key: string; readonly result: PoemResult } | undefined;
  /** The request waiting to run; at most one (latest wins). */
  let waiting: Run | undefined;
  /** The request running, and whether it has been superseded or cancelled. */
  let running: { r: Run; stop?: ErrorCode } | undefined;
  let pumping: Promise<void> = Promise.resolve();

  const error = (id: number | null, code: ErrorCode, message: string): void =>
    deps.post({ type: "error", id, code, message });

  /** Scans a poem line by line through the cache; null if stopped. */
  async function scanPoem(e: Engine, input: ScanInput, self: { stop?: ErrorCode }) {
    const config = resolveConfig(e.config, overridesOf(input));
    const key = configHash(config);
    const poemKey = JSON.stringify([key, input.lines, input.fixed ?? []]);
    if (scanned?.key === poemKey) return { result: scanned.result, computed: 0 };
    let computed = 0;
    let since = now();
    const lines = [];
    for (const [i, text] of input.lines.entries()) {
      // A line's fixed readings are part of what its result depends on.
      const fixed = (input.fixed ?? [])
        .filter((f) => f.line === i)
        .map((f): FixedReading => {
          if ("izafat" in f) return { word: f.word, izafat: f.izafat };
          if ("weights" in f) return { word: f.word, weights: f.weights };
          return { word: f.word, reading: f.reading };
        });
      const lineKey = fixed.length === 0 ? key : `${key} ${JSON.stringify(fixed)}`;
      let r = cache.get(lineKey, text);
      if (r === undefined) {
        r = e.scanLine(text, config, fixed);
        cache.set(lineKey, text, r);
        computed++;
      }
      lines.push(r);
      if (now() - since >= slice) {
        await pause();
        if (self.stop) return null;
        since = now();
      }
    }
    // The poem's metre is chosen again from the kept lines (R-POEM-010). A
    // test keeps this equal to the engine's own scanPoem.
    const result: PoemResult = e.poemOf(lines, config, input.fixed);
    scanned = { key: poemKey, result };
    return { result, computed };
  }

  async function run(e: Engine, r: Run): Promise<void> {
    const self: { r: Run; stop?: ErrorCode } = { r };
    running = self;
    try {
      const problem = inputProblem(r);
      if (problem !== null) return error(r.id, "input", problem);
      try {
        const out = await scanPoem(e, r.input, self);
        if (out === null || self.stop) return error(r.id, self.stop ?? "superseded", "replaced");
        if (r.op === "scanPoem") deps.post({ type: "result", id: r.id, op: r.op, ...out });
        else {
          // A test keeps this equal to the operation table's islah.
          const input = r.input as IslahInput;
          const result = e.diagnose(out.result, input.focus, overridesOf(input), input.fixed);
          deps.post({ type: "result", id: r.id, op: r.op, result, computed: out.computed });
        }
      } catch (err) {
        // A bad configuration value is the caller's; anything else is ours.
        const code: ErrorCode = err instanceof RangeError ? "input" : "internal";
        error(r.id, code, err instanceof Error ? err.message : String(err));
      }
    } finally {
      running = undefined;
    }
  }

  function pump(): void {
    pumping = pumping.then(async () => {
      while (engine && waiting) {
        const r = waiting;
        waiting = undefined;
        await run(engine, r);
      }
    });
  }

  function start(base: string): void {
    if (started) return;
    started = true;
    deps
      .load(base, (loaded, total) => deps.post({ type: "update", state: "loading", loaded, total }))
      .then(
        ({ engine: e, artefacts }) => {
          engine = e;
          cache = createLineCache();
          deps.post({
            type: "update",
            state: "ready",
            versions: e.versions,
            metres: e.metres(),
            artefacts,
          });
          pump();
        },
        (err: unknown) => {
          failed = err instanceof Error ? err.message : String(err);
          error(null, "load", failed);
          if (waiting) error(waiting.id, "load", failed);
          waiting = undefined;
        },
      );
  }

  return {
    handle(message) {
      const m = message as Partial<Request> | null;
      if (typeof m !== "object" || m === null) return;
      if (m.type === "init" && typeof m.base === "string") return start(m.base);
      if (m.type === "cancel" && typeof m.id === "number") {
        if (waiting?.id === m.id) {
          waiting = undefined;
          error(m.id, "cancelled", "cancelled");
        } else if (running?.r.id === m.id) running.stop = "cancelled";
        return;
      }
      if (
        m.type === "run" &&
        typeof m.id === "number" &&
        (m.op === "scanPoem" || m.op === "islah")
      ) {
        const r = m as Run;
        if (failed !== undefined) return error(r.id, "load", failed);
        if (waiting) error(waiting.id, "superseded", "replaced by a newer request");
        if (running && !running.stop) running.stop = "superseded";
        waiting = r;
        pump();
      }
    },
    async idle() {
      // A request can arrive while the queue drains; wait until it is empty.
      for (;;) {
        const p = pumping;
        await p;
        // A request waiting for a load that has not finished is not work
        // to wait for here.
        if (p === pumping && !running && (!waiting || !engine)) return;
      }
    },
  };
}
