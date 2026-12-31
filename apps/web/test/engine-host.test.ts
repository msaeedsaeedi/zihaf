// SPDX-License-Identifier: GPL-2.0-only
// INT-03 and FR-TAQ-04: the engine worker's message handling, with the real
// engine and artefacts. Results equal the operation table's own; only edited
// lines are scanned again; the latest request wins; requests sent while the
// engine loads wait for it.
import { beforeAll, describe, expect, test } from "bun:test";
import {
  createEngine,
  type Engine,
  OPERATIONS,
  type PoemFixedReading,
  type PoemResult,
} from "@zihaf/engine";
import { createHost, type HostDeps } from "../src/engine/host.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import type { Reply } from "../src/engine/protocol.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

let engine: Engine;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
});

const HASHES = { catalogue: "c".repeat(64), lexicon: "l".repeat(64), g2p: null };

function setup(over: Partial<HostDeps> = {}) {
  const replies: Reply[] = [];
  let release: () => void = () => {};
  const loaded = new Promise<void>((r) => {
    release = r;
  });
  const host = createHost({
    post: (r) => void replies.push(r),
    load: async (_base, progress) => {
      progress(0, 10);
      await loaded;
      progress(10, 10);
      return { engine, artefacts: HASHES };
    },
    ...over,
  });
  const results = () => replies.filter((r) => r.type === "result");
  const errors = () => replies.filter((r) => r.type === "error");
  return { host, replies, release, results, errors };
}

const scan = (id: number, lines: string[], extra: object = {}) =>
  ({ type: "run", id, op: "scanPoem", input: { lines, ...extra } }) as const;

describe("engine host", () => {
  test("a scan gives what the operation table's scanPoem gives", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(1, LINES));
    await host.idle();
    const r = results()[0];
    expect(r?.type === "result" && r.id).toBe(1);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.scanPoem.run(engine, { lines: LINES }),
    );
    expect(r?.type === "result" && r.computed).toBe(LINES.length);
  });

  test("editing one line scans only that line again (FR-TAQ-04)", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(1, LINES));
    await host.idle();
    const edited = [...LINES];
    edited[1] = "دلِ ناداں تجھے ہوا کیا ہے؟";
    host.handle(scan(2, edited));
    await host.idle();
    const r = results()[1];
    expect(r?.type === "result" && r.computed).toBe(1);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.scanPoem.run(engine, { lines: edited }),
    );
  });

  test("R-POEM-010: the poem's metre is chosen again after an edit, from the kept lines", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    const text = "دلِ ناداں تجھے ہوا کیا ہے";
    const poem = (i: number) => {
      const r = results()[i];
      if (r?.type !== "result" || r.op !== "scanPoem") throw new Error(`no result ${i}`);
      return { ...(r.result as PoemResult), computed: r.computed };
    };
    host.handle(scan(1, [text, text, text]));
    await host.idle();
    const family = poem(0).dominant?.family;
    expect(family).toBe(engine.scanLine(text).matches[0]?.family ?? "?");
    expect(poem(0).outliers).toEqual([]);
    // Two words short, the second line is in no metre of the family.
    host.handle(scan(2, [text, text.split(" ").slice(2).join(" "), text]));
    await host.idle();
    expect([poem(1).dominant?.family, poem(1).outliers, poem(1).computed]).toEqual([
      family,
      [1],
      1,
    ]);
  });

  test("another profile is not served from the cache", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(1, LINES));
    await host.idle();
    host.handle(scan(2, LINES, { profile: "parity" }));
    await host.idle();
    const r = results()[1];
    expect(r?.type === "result" && r.computed).toBe(LINES.length);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.scanPoem.run(engine, { lines: LINES, profile: "parity" }),
    );
  });

  test("requests sent while loading wait, and only the latest runs (RS-01)", async () => {
    const { host, release, replies, results, errors } = setup();
    host.handle({ type: "init", base: BASE });
    host.handle(scan(1, LINES.slice(0, 1)));
    host.handle(scan(2, LINES.slice(0, 2)));
    expect(errors()).toEqual([
      { type: "error", id: 1, code: "superseded", message: expect.any(String) },
    ]);
    expect(results()).toEqual([]);
    release();
    await host.idle();
    expect(results().map((r) => r.type === "result" && r.id)).toEqual([2]);
    const states = replies.flatMap((r) => (r.type === "update" ? [r.state] : []));
    expect(states).toEqual(["loading", "loading", "ready"]);
    // The metre pin's list comes with "ready", equal to the engine's own.
    const ready = replies.find((r) => r.type === "update" && r.state === "ready");
    expect(ready?.type === "update" && ready.state === "ready" && ready.metres).toEqual(
      engine.metres(),
    );
    // And the hashes it was loaded from, for the update check.
    expect(ready?.type === "update" && ready.state === "ready" && ready.artefacts).toEqual(HASHES);
  });

  test("a newer request stops a long scan at its next pause (latest wins)", async () => {
    let host: ReturnType<typeof createHost> | undefined;
    let pauses = 0;
    const s = setup({
      sliceMs: 0,
      pause: async () => {
        // The user types again while the first line is being scanned.
        if (pauses++ === 0) host?.handle(scan(2, ["دلِ ناداں تجھے ہوا کیا ہے"]));
      },
    });
    host = s.host;
    s.host.handle({ type: "init", base: BASE });
    s.release();
    s.host.handle(scan(1, LINES));
    await s.host.idle();
    expect(s.errors().map((e) => e.type === "error" && [e.id, e.code])).toEqual([
      [1, "superseded"],
    ]);
    expect(s.results().map((r) => r.type === "result" && r.id)).toEqual([2]);
  });

  test("cancel drops a waiting request and stops a running one", async () => {
    let host: ReturnType<typeof createHost> | undefined;
    const s = setup({ sliceMs: 0, pause: async () => host?.handle({ type: "cancel", id: 2 }) });
    host = s.host;
    s.host.handle({ type: "init", base: BASE });
    s.host.handle(scan(1, LINES));
    s.host.handle({ type: "cancel", id: 1 });
    s.release();
    await s.host.idle();
    s.host.handle(scan(2, LINES));
    await s.host.idle();
    expect(s.errors().map((e) => e.type === "error" && [e.id, e.code])).toEqual([
      [1, "cancelled"],
      [2, "cancelled"],
    ]);
    expect(s.results()).toEqual([]);
  });

  test.each([
    ["too many lines", { lines: Array(1001).fill("ا") }, /lines 1001 is over 1000/],
    ["lines that are not strings", { lines: [1, 2] }, /list of strings/],
    ["no lines", {}, /list of strings/],
    ["an unknown profile", { lines: ["ا"], profile: "loose" }, /profile/],
    ["metre groups that are not a list", { lines: ["ا"], metreGroups: 5 }, /metreGroups/],
    ["an unknown metre group", { lines: ["ا"], metreGroups: ["nope"] }, /metre group/],
  ])("rejects input with %s", async (_name, input, message) => {
    const { host, release, errors, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle({ type: "run", id: 7, op: "scanPoem", input });
    await host.idle();
    expect(results()).toEqual([]);
    const e = errors()[0];
    expect(e?.type === "error" && [e.id, e.code]).toEqual([7, "input"]);
    expect(e?.type === "error" && e.message).toMatch(message);
  });

  test("islah gives what the operation table's islah gives", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle({ type: "run", id: 3, op: "islah", input: { lines: LINES, focus: 2 } });
    await host.idle();
    const r = results()[0];
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.islah.run(engine, { lines: LINES, focus: 2 }),
    );
  });

  test("islah after a scan of the same poem scans no line again, in the user's readings", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    const fixed = [{ line: 0, word: 0, reading: 0 }];
    host.handle(scan(1, LINES, { fixed }));
    await host.idle();
    for (const [id, extra] of [{ fixed }, { fixed, islahBudget: 1 }, {}].entries()) {
      host.handle({
        type: "run",
        id: id + 2,
        op: "islah",
        input: { lines: LINES, focus: 0, ...extra },
      });
      await host.idle();
      const r = results().at(-1);
      expect(r?.type === "result" && r.result).toEqual(
        OPERATIONS.islah.run(engine, { lines: LINES, focus: 0, ...extra }),
      );
      if (id === 0) expect(r?.type === "result" && r.computed).toBe(0);
    }
  });

  test("a load failure is reported once, to the waiting request and every later one", async () => {
    const replies: Reply[] = [];
    const host = createHost({
      post: (r) => void replies.push(r),
      load: () => Promise.reject(new Error("version.json: HTTP 503")),
    });
    host.handle({ type: "init", base: BASE });
    host.handle(scan(1, LINES));
    await Bun.sleep(0);
    host.handle(scan(2, LINES));
    await host.idle();
    expect(replies.map((r) => r.type === "error" && [r.id, r.code, r.message])).toEqual([
      [null, "load", "version.json: HTTP 503"],
      [1, "load", "version.json: HTTP 503"],
      [2, "load", "version.json: HTTP 503"],
    ]);
  });

  test("idle settles while the engine is still loading", async () => {
    const host = createHost({
      post: () => {},
      load: () => new Promise<{ engine: Engine; artefacts: typeof HASHES }>(() => {}),
    });
    host.handle({ type: "init", base: BASE });
    host.handle(scan(1, LINES));
    const settled = await Promise.race([
      host.idle().then(() => true),
      Bun.sleep(200).then(() => false),
    ]);
    expect(settled).toBe(true);
  });

  test("init starts loading once; malformed messages are ignored", async () => {
    let loads = 0;
    const host = createHost({
      post: () => {},
      load: async () => {
        loads++;
        return { engine, artefacts: HASHES };
      },
    });
    for (const m of [null, 3, "init", { type: "init" }, { type: "run", id: "x" }, { type: "nope" }])
      host.handle(m);
    host.handle({ type: "init", base: BASE });
    host.handle({ type: "init", base: BASE });
    await host.idle();
    expect(loads).toBe(1);
  });
});

describe("engine host: fixed readings (FR-TAQ-06)", () => {
  test("a fix is part of a line's cache key, and the result equals the operation table's", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    const word = engine.scanLine(LINES[1] ?? "").words.findIndex((w) => w.readings.length >= 2);
    expect(word).toBeGreaterThanOrEqual(0);
    host.handle(scan(1, LINES));
    await host.idle();
    const fixed = [{ line: 1, word, reading: 1 }];
    host.handle(scan(2, LINES, { fixed }));
    await host.idle();
    const r = results()[1];
    expect(r?.type === "result" && r.computed).toBe(1);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.scanPoem.run(engine, { lines: LINES, fixed }),
    );
  });

  test("a refused izafat (R-CRW-012) reaches the engine, and scans only its line again", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    // دلِ ناداں: the zer is not typed, so the engine supplies it.
    const lines = [LINES[0] ?? "", "دل ناداں تجھے ہوا کیا ہے"];
    const supplies = (x: PoemResult): boolean =>
      x.lines[1]?.matches.some((m) => m.impliedIzafat !== null) === true;
    expect(supplies(OPERATIONS.scanPoem.run(engine, { lines }))).toBe(true);
    host.handle(scan(1, lines));
    await host.idle();
    const fixed: PoemFixedReading[] = [{ line: 1, word: 0, izafat: false }];
    host.handle(scan(2, lines, { fixed }));
    await host.idle();
    const r = results()[1];
    if (r?.type !== "result") throw new Error("no result");
    expect(r.computed).toBe(1);
    expect(supplies(r.result as PoemResult)).toBe(false);
    expect(r.result).toEqual(OPERATIONS.scanPoem.run(engine, { lines, fixed }));
  });

  test.each([
    ["not a list", { fixed: 3 }],
    ["a negative index", { fixed: [{ line: 0, word: -1, reading: 0 }] }],
    ["a missing field", { fixed: [{ line: 0, word: 0 }] }],
    ["for a line not sent", { fixed: [{ line: 99, word: 0, reading: 0 }] }],
    ["weights for a line not sent", { fixed: [{ line: 99, word: 0, weights: "=" }] }],
    ["weights that are none", { fixed: [{ line: 0, word: 0, weights: "zz" }] }],
    ["both a reading and weights", { fixed: [{ line: 0, word: 0, reading: 0, weights: "=" }] }],
    ["weights that are no text", { fixed: [{ line: 0, word: 0, weights: 2 }] }],
    ["an izafat asked for", { fixed: [{ line: 0, word: 0, izafat: true }] }],
    ["both a weight and an izafat", { fixed: [{ line: 0, word: 0, weights: "=", izafat: false }] }],
    ["an izafat for a line not sent", { fixed: [{ line: 99, word: 0, izafat: false }] }],
  ])("rejects fixed readings that are %s", async (_name, extra) => {
    const { host, release, errors } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(9, LINES, extra));
    await host.idle();
    const e = errors()[0];
    expect(e?.type === "error" && [e.id, e.code]).toEqual([9, "input"]);
  });
});

describe("engine host: weights and feet the user gives (R-LEX-070, R-RNK-061)", () => {
  const word = "ززکی";
  const lines = [...LINES, `دل ناداں ${word} ہوا کیا ہے`];
  const at = lines.length - 1;

  test.each([
    ["a line's weight", { fixed: [{ line: at, word: 2, weights: "-=" }] }, 1],
    ["a poem's weight", { ownWords: [{ word, weights: "-=" }] }, lines.length],
    ["a bahr", { ownFeet: ["faailaatun", "mafaailun", "failun"] }, lines.length],
  ])("%s gives what the operation table gives, scanned or kept", async (_name, extra, computed) => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(1, lines));
    await host.idle();
    for (const [i, input] of [extra, extra, {}].entries()) {
      host.handle(scan(i + 2, lines, input));
      await host.idle();
      const r = results()[i + 1];
      expect(r?.type === "result" && [r.computed, r.result]).toEqual([
        // The first time only: then from the cache, as is the poem without them.
        i === 0 ? computed : 0,
        OPERATIONS.scanPoem.run(engine, { lines, ...input }),
      ]);
    }
    host.handle({ type: "run", id: 9, op: "islah", input: { lines, focus: at, ...extra } });
    await host.idle();
    const r = results().at(-1);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.islah.run(engine, { lines, focus: at, ...extra }),
    );
  });

  test.each([
    ["words that are no list", { ownWords: 3 }],
    ["a weight that is none", { ownWords: [{ word, weights: "12" }] }],
    ["a word that is null", { ownWords: [null] }],
    ["feet that are no list", { ownFeet: "failun" }],
    ["an unknown foot", { ownFeet: ["no-such-foot"] }],
    ["a foot that is no text", { ownFeet: [{}] }],
  ])("%s is an input error", async (_name, extra) => {
    const { host, release, errors } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(9, LINES, extra));
    await host.idle();
    const e = errors()[0];
    expect(e?.type === "error" && [e.id, e.code]).toEqual([9, "input"]);
  });
});

describe("engine host: a pinned metre (R-RNK-060)", () => {
  test("the pin is part of the cache key, and the result equals the operation table's", async () => {
    const { host, release, results } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(1, LINES));
    await host.idle();
    const metre = engine.scanLine(LINES[0] ?? "").matches[0]?.metreId ?? "";
    host.handle(scan(2, LINES, { metre }));
    await host.idle();
    const r = results()[1];
    expect(r?.type === "result" && r.computed).toBe(LINES.length);
    expect(r?.type === "result" && r.result).toEqual(
      OPERATIONS.scanPoem.run(engine, { lines: LINES, metre }),
    );
  });

  test("an unknown metre is an input error", async () => {
    const { host, release, errors } = setup();
    host.handle({ type: "init", base: BASE });
    release();
    host.handle(scan(9, LINES, { metre: "no-such-metre" }));
    await host.idle();
    const e = errors()[0];
    expect(e?.type === "error" && [e.id, e.code]).toEqual([9, "input"]);
  });
});
