// SPDX-License-Identifier: GPL-2.0-only
// The benchmark suite (WP-QA-02) and the work counter comparison CI gates
// on (BM-WRK-01, ADR-015).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type EngineConfig } from "@zihaf/engine";
import {
  compareWork,
  type CorpusLine,
  developmentLines,
  medianMs,
  report,
  type Run,
  run,
  WORK_TOLERANCE,
} from "../src/behaviour.ts";
import {
  type BenchEngine,
  type BenchLine,
  benchJson,
  benchmark,
  parseVariants,
  benchReport,
  readOracleLines,
  SIZE_BUDGET,
  type VariantResult,
} from "../src/bench.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const w = (states: number, edges: number, ops: number) => ({ states, edges, ops });

describe("BM-WRK-01: work counters, base against head", () => {
  test("a counter over +10% is flagged; exactly +10% is not; a new counter from 0 is", () => {
    const rows = compareWork(
      { parity: w(100, 200, 0), improved: w(1000, 50, 0) },
      { parity: w(110, 221, 0), improved: w(900, 50, 7) },
    );
    const at = (p: string, c: string) => rows.find((r) => r.profile === p && r.counter === c);
    expect(WORK_TOLERANCE).toBe(0.1);
    expect([at("parity", "states")?.over, at("parity", "edges")?.over]).toEqual([false, true]);
    expect(at("parity", "edges")?.change).toBeCloseTo(0.105, 10);
    expect(at("improved", "states")?.change).toBeCloseTo(-0.1, 10);
    expect(at("improved", "states")?.over).toBe(false);
    expect([at("parity", "ops")?.change, at("parity", "ops")?.over]).toEqual([0, false]);
    expect([at("improved", "ops")?.change, at("improved", "ops")?.over]).toEqual([
      Number.POSITIVE_INFINITY,
      true,
    ]);
    expect(rows.map((r) => `${r.profile} ${r.counter}`)).toEqual([
      "parity states",
      "parity edges",
      "parity ops",
      "improved states",
      "improved edges",
      "improved ops",
    ]);
  });

  test("medians of interleaved runs, odd and even counts", () => {
    const r = (parity: number, improved: number): Run => ({
      outcomes: { parity: [], improved: [] },
      work: { parity: w(0, 0, 0), improved: w(0, 0, 0) },
      ms: { parity, improved },
    });
    expect(medianMs([r(5, 1), r(1, 9), r(3, 4)])).toEqual({ parity: 3, improved: 4 });
    expect(medianMs([r(5, 1), r(1, 9)])).toEqual({ parity: 3, improved: 5 });
  });

  test("the report shows the counters, warns above the tolerance and shows times", () => {
    const work = compareWork(
      { parity: w(100, 10, 0), improved: w(10, 10, 10) },
      { parity: w(150, 10, 0), improved: w(10, 10, 10) },
    );
    const text = report([], {
      base: "a",
      head: "b",
      lines: 3,
      limit: 5,
      work,
      time: {
        base: { parity: 2000, improved: 1000 },
        head: { parity: 1500, improved: 1000 },
        runs: 3,
      },
    });
    expect(text).toContain("| parity | states | 100 | 150 | +50.0% ⚠ |");
    expect(text).toContain("| parity | ops | 0 | 0 | 0.0% |");
    expect(text).toContain("**Work grew by more than 10%** on 1 counter(s).");
    expect(text).toContain("median of 3 runs each");
    expect(text).toContain("| parity | 2.00 s | 1.50 s | -25.0% |");
    expect(text).toContain("No result changed.");
    const calm = report([], {
      base: "a",
      head: "b",
      lines: 3,
      limit: 5,
      work: compareWork(
        { parity: w(1, 1, 1), improved: w(1, 1, 1) },
        { parity: w(1, 1, 1), improved: w(1, 1, 1) },
      ),
    });
    expect(calm).not.toContain("Work grew");
  });
});

describe("WP-QA-02: variants", () => {
  const known = ["profile", "maxReadingsPerWord", "metreGroups"];
  test("name={json} with known keys; none given means the two profiles", () => {
    expect(parseVariants(undefined, known)).toEqual([
      { name: "parity", overrides: { profile: "parity" } },
      { name: "improved", overrides: { profile: "improved" } },
    ]);
    expect(parseVariants(['cap1={"profile":"improved","maxReadingsPerWord":1}'], known)).toEqual([
      { name: "cap1", overrides: { profile: "improved", maxReadingsPerWord: 1 } },
    ]);
  });
  test("a misspelt key, bad JSON, a non-object, a missing name or a repeated name is refused", () => {
    const bad: [string[], string][] = [
      [['typo={"maxReadingsPerWrod":1}'], 'variant "typo": unknown setting "maxReadingsPerWrod"'],
      [["j={profile:1}"], 'variant "j": overrides are not JSON'],
      [["a=[1]"], 'variant "a": overrides must be a JSON object'],
      [["a=null"], 'variant "a": overrides must be a JSON object'],
      [['={"profile":"parity"}'], "expected name={json}"],
      [["noequals"], "expected name={json}"],
      [["x={}", 'x={"profile":"parity"}'], 'variant "x" is given twice'],
    ];
    for (const [args, msg] of bad) expect(() => parseVariants(args, known)).toThrow(msg);
  });
});

describe("WP-QA-02: the suite", () => {
  const lexicon = encodeLexicon(keyReadings(rows)).bytes;
  const artefact = catalogueArtefact(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
  );
  const engine = createEngine({
    lexicon,
    catalogue: JSON.parse(JSON.stringify(artefact)) as unknown,
  });
  const idOf = new Map(artefact.metres.map((m) => [m.legacyIndex ?? -1, m.id]));

  test("the work summed by run() equals the sum of each line's work from the engine", () => {
    const lines = developmentLines(ROOT).slice(0, 120);
    const r = run(engine, lines);
    for (const profile of ["parity", "improved"] as const) {
      const sum = { states: 0, edges: 0, ops: 0 };
      for (const l of lines) {
        const x = engine.scanLine(l.text, { profile }).work;
        sum.states += x.states;
        sum.edges += x.edges;
        sum.ops += x.ops;
      }
      expect(r.work[profile]).toEqual(sum);
      expect(sum.states).toBeGreaterThan(0);
    }
  });

  test("acceptance, oracle agreement, work and timing per variant, on a fake engine with exact answers", () => {
    // Fits when the text has "ok"; with strict, a "?" makes it not checked;
    // matches metre "m" when it has "m"; one unit of work per line. Each line
    // takes as many milliseconds as it has characters.
    let cost = 0;
    const fake: BenchEngine<{ strict: boolean }, BenchLine> = {
      scanLine: (text, o) => {
        cost = text.length;
        return {
          level:
            o?.strict && text.includes("?") ? "notChecked" : text.includes("ok") ? "fits" : "noFit",
          matches: text.includes("m") ? [{ metreId: "m", cost: 0 }] : [],
          work: w(1, 2, 3),
        };
      },
      poemOf: () => ({ dominant: null }),
    };
    const lines: CorpusLine[] = [
      { corpus: "verse", id: "1", text: "ok m" },
      { corpus: "verse", id: "2", text: "ok ?" },
      { corpus: "broken", id: "3", text: "no" },
      { corpus: "broken", id: "4", text: "ok" },
    ];
    let clock = 0;
    const results = benchmark(
      fake,
      [
        { name: "loose", overrides: { strict: false } },
        { name: "strict", overrides: { strict: true } },
      ],
      {
        lines,
        oracle: [
          { id: "a", text: "m", metres: ["m"] },
          { id: "b", text: "x", metres: ["m"] },
          { id: "c", text: "x", metres: null },
        ],
        timed: "verse",
      },
      // The clock moves by the last line's cost: a line's time is its length.
      // Only the verse lines (4 characters) are timed; the broken ones are 2.
      () => (clock += cost),
    );
    expect(results).toEqual([
      {
        name: "loose",
        acceptance: [
          { corpus: "verse", lines: 2, fits: 2 },
          { corpus: "broken", lines: 2, fits: 1 },
        ],
        oracle: { lines: 2, agree: 1 },
        work: w(7, 14, 21),
        medianUs: 4000,
      },
      {
        name: "strict",
        acceptance: [
          { corpus: "verse", lines: 2, fits: 1 },
          { corpus: "broken", lines: 2, fits: 1 },
        ],
        oracle: { lines: 2, agree: 1 },
        work: w(7, 14, 21),
        medianUs: 4000,
      },
    ] satisfies VariantResult[]);
  });

  test("BM-ACC-01: labelled lines are scored from the same scans; other lines are not", () => {
    const scanned: string[] = [];
    const fake: BenchEngine<{ swap: boolean }, BenchLine> = {
      scanLine: (text, o) => {
        scanned.push(text);
        const found = text.split(" ").map((metreId, cost) => ({ metreId, cost }));
        return { level: "fits", matches: o?.swap ? [] : found, work: w(1, 1, 1) };
      },
      // The poem's metre is its first line's first, if it has one.
      poemOf: (ls) => {
        const metreId = ls[0]?.matches[0]?.metreId;
        return {
          dominant: metreId === undefined ? null : { metreId, family: "", margin: "close" },
        };
      },
    };
    const input = {
      lines: [
        { corpus: "ghalib", id: "p:1", text: "r2 h1" },
        { corpus: "ghalib", id: "p:2", text: "h1 r1" },
        { corpus: "ghalib", id: "q:1", text: "h1" },
      ],
      oracle: [],
      timed: "",
    };
    const families = new Map([
      ["r1", "r"],
      ["r2", "r"],
      ["h1", "h"],
    ]);
    const truth = [
      { id: "p:1", unit: "p", metre: "r1" },
      { id: "p:2", unit: "p", metre: "r1" },
    ];
    const variants = [
      { name: "a", overrides: { swap: false } },
      { name: "b", overrides: { swap: true } },
    ];
    const results = benchmark(fake, variants, {
      ...input,
      labelled: { truth, families, patterns: new Map([...families.keys()].map((k) => [k, "="])) },
    });
    expect(results.map((r) => r.metre?.all)).toEqual([
      { lines: 2, first: 1, any: 2, wrong: 0, none: 0 },
      { lines: 2, first: 0, any: 0, wrong: 0, none: 2 },
    ]);
    // BM-ACC-02, from the same scans: one poem of two lines, so one excerpt of two.
    const tally = { poems: 1, right: 1, clearRight: 0, wrong: 0, none: 0, close: 1 };
    expect(results[0]?.poems?.slice(0, 3)).toEqual([
      { size: null, ...tally },
      { size: 2, ...tally },
      { size: 4, poems: 0, right: 0, clearRight: 0, wrong: 0, none: 0, close: 0 },
    ]);
    expect(results[1]?.poems?.[0]).toMatchObject({ right: 0, none: 1 });
    expect(results[0]?.mixed).toEqual({ pairs: 0, given: 0 });
    expect(scanned).toHaveLength(6);
    // --json keeps the missed lines: a Map would be written as {}.
    const json = JSON.parse(benchJson({ commit: "abc", results })) as {
      commit: string;
      results: { metre: { misses: unknown } }[];
    };
    expect(json.commit).toBe("abc");
    expect(json.results.map((r) => r.metre.misses)).toEqual([{}, { "p:1": [], "p:2": [] }]);
    const extra = [...truth, { id: "p:3", unit: "p", metre: "r1" }];
    expect(() =>
      benchmark(fake, variants, {
        ...input,
        labelled: {
          truth: extra,
          families,
          patterns: new Map([...families.keys()].map((k) => [k, "="])),
        },
      }),
    ).toThrow("2 of 3 labelled lines scanned");
  });

  test("the oracle fixture reads as metre IDs; an error line has none; an unknown index fails", () => {
    const lines = readOracleLines(
      readFileSync(join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"), "utf8"),
      idOf,
    );
    expect(lines.length).toBe(3611);
    const c03 = lines.find((l) => l.id === "spot:C03");
    // The fixture lists legacy metres 92, 93 and 145 for C03.
    expect(c03?.metres).toEqual([idOf.get(92), idOf.get(93), idOf.get(145)].map((x) => x ?? "?"));
    expect(lines.filter((l) => l.metres === null).length).toBeGreaterThan(0);
    expect(() =>
      readOracleLines('{"id":"x","in":"a","results":[{"meters":[9999]}]}', idOf),
    ).toThrow("x: legacy metre 9999 is not in the catalogue");
  });

  test("the parity profile agrees with legacy on the fixture except the 16 lines known to differ", () => {
    const oracle = readOracleLines(
      readFileSync(join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"), "utf8"),
      idOf,
    );
    const [r] = benchmark(
      engine as BenchEngine<Partial<EngineConfig>>,
      [{ name: "parity", overrides: { profile: "parity" } }],
      {
        lines: [],
        oracle,
        timed: "",
      },
    );
    // api.test.ts lists 17 differing lines; one is a legacy fault, not scored here.
    expect(r?.oracle).toEqual({ lines: 3608, agree: 3608 - 16 });
  });

  test("the evidence page has every measured row and names what is not measured", () => {
    const r = (name: string, fits: number): VariantResult => ({
      name,
      acceptance: [
        { corpus: "ghalib", lines: 200, fits },
        { corpus: "broken", lines: 10, fits: 0 },
      ],
      oracle: { lines: 4, agree: 3 },
      work: w(1234, 5, 6),
      medianUs: 87.4,
      metre: {
        all: { lines: 200, first: fits - 50, any: fits, wrong: 1, none: 199 - fits },
        top1: fits - 10.25,
        byMetre: [{ metre: "m1", poems: 7, lines: 200, first: 3, any: fits, wrong: 1, none: 2 }],
        misses: new Map(),
      },
      // Only a variant that chose a metre has rows.
      poems: [
        name === "parity"
          ? { size: null, poems: 9, right: 0, clearRight: 0, wrong: 0, none: 9, close: 0 }
          : { size: null, poems: 9, right: 6, clearRight: 4, wrong: 1, none: 2, close: 2 },
      ],
      mixed: { pairs: 50, given: 3 },
    });
    const text = benchReport([r("parity", 150), r("improved", 99)], {
      commit: "abc1234",
      date: "2026-12-11",
      runtime: "Bun 1.4.5 on linux-x64",
      sizes: { engineBrotli: 16545, lexiconBrotli: 794989, g2pBrotli: 65002 },
    });
    expect(text).toContain("| | parity | improved |");
    expect(text).toContain("| ghalib | 75.0% (150 of 200) | 49.5% (99 of 200) |");
    expect(text).toContain(
      "| broken (BM-ACC-07, lower is better) | 0.0% (0 of 10) | 0.0% (0 of 10) |",
    );
    expect(text).toContain("| ghalib | 75.0% (150 of 200) | 49.5% (99 of 200) |");
    expect(text).not.toContain("trusted");
    expect(text).toContain("brotli quality 11, window 2^24");
    expect(text).toContain(
      "| metres equal legacy's (BM-ACC-06) | 75.0% (3 of 4) | 75.0% (3 of 4) |",
    );
    expect(text).toContain("| states (BM-WRK-01) | 1,234 | 1,234 |");
    expect(text).toContain(
      "| median per differential line, µs (BM-SPD-02; QR-04 ≤200) | 87 | 87 |",
    );
    expect(text).toContain(
      `| engine (BM-SIZ-01) | 16,545 | ${SIZE_BUDGET.engineBrotli.toLocaleString("en")} |`,
    );
    expect(text).toContain("| lexicon (BM-SIZ-02) | 794,989 | 1,200,000 |");
    expect(text).toContain("Commit `abc1234`, 2026-12-11, Bun 1.4.5 on linux-x64.");
    expect(text).toContain("Not measured yet, for want of labels");
    expect(text).toContain("| right family, any match | 75.0% (150 of 200) | 49.5% (99 of 200) |");
    expect(text).toContain(
      "| right family, first match | 50.0% (100 of 200) | 24.5% (49 of 200) |",
    );
    expect(text).toContain(
      "| BM-ACC-01, ties shared | 69.9% (139.8 of 200) | 44.4% (88.8 of 200) |",
    );
    expect(text).toContain("| wrong metre | 0.5% (1 of 200) | 0.5% (1 of 200) |");
    expect(text).toContain("| no match | 24.5% (49 of 200) | 50.0% (100 of 200) |");
    expect(text).toContain("| improved | whole ghazal | 9 | 66.7% (6) | 80.0% of 5 | 2 | 1 | 2 |");
    expect(text).not.toContain("| parity | whole ghazal |");
    expect(text).toContain("Of the 50 pairs");
    expect(text).toContain("3 (6.0%) are given one metre");
    expect(text).toContain("### improved, by labelled metre");
    expect(text).toContain("| `m1` | 7 | 200 | 3 | 99 (49.5%) | 1 | 2 |");
    expect(text).toContain("Development data, not a held-out result");
    expect(text).toContain("*No match* includes lines the engine declines to check");
    expect(text).toContain("`packages/data/scripts/learn-costs.ts`");
  });
});
