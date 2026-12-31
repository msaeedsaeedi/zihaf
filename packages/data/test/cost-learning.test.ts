// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-09 (#33): ranking costs as configuration (R-RNK-010, R-RNK-030)
// and their learning by self-training (packages/data/src/costs/learn.ts).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, DEFAULT_CONFIG } from "@zihaf/engine";
import {
  type CatalogueMetre,
  checkCosts,
  configHash,
  type ImprovedTrace,
  improvedLattice,
  CROSS_POET_COSTS,
  FLOOR_COSTS,
  resolveConfig,
  improvedOrder,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/index.ts";
import {
  costOf,
  countLine,
  learnCosts,
  metrePrior,
  type Poem,
  selectTraining,
} from "../src/costs/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const artefact = catalogueArtefact(
  readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
  readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
);
const engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(JSON.stringify(artefact)) as unknown,
});

describe("R-RNK-010: costs are configuration with a floor and a ceiling", () => {
  test("the floor and the learned costs pass the check", () => {
    expect(() => checkCosts(FLOOR_COSTS)).not.toThrow();
    expect(() => checkCosts(CROSS_POET_COSTS)).not.toThrow();
  });

  test("a licence at 0, a cost above 8, a fraction, a missing or extra field is refused", () => {
    const bad: unknown[] = [
      { ...FLOOR_COSTS, licence: { ...FLOOR_COSTS.licence, alifWasl: 0 } },
      { ...FLOOR_COSTS, metre: { ...FLOOR_COSTS.metre, finalShort: 9 } },
      { ...FLOOR_COSTS, lookup: { ...FLOOR_COSTS.lookup, derived: 1.5 } },
      { ...FLOOR_COSTS, metrePrior: { common: 0, rare: 0 } },
      { ...FLOOR_COSTS, metrePrior: { ...FLOOR_COSTS.metrePrior, rare: -1 } },
      { ...FLOOR_COSTS, extra: {} },
      { licence: FLOOR_COSTS.licence },
      null,
    ];
    for (const c of bad) expect(() => checkCosts(c)).toThrow(RangeError);
    expect(() =>
      resolveConfig(DEFAULT_CONFIG, {
        costs: { ...FLOOR_COSTS, metrePrior: { common: 0 } },
      } as never),
    ).toThrow("costs.metrePrior");
  });

  test("the configuration hash does not depend on the order of the cost fields", () => {
    const shuffled = {
      metrePrior: { rare: 0, occasional: 0, common: 0 },
      lookup: {
        speltFull: 1,
        hehAspirate: 1,
        unvowelled: 1,
        loanFinalShort: 1,
        shortListedLong: 1,
        longListedShort: 1,
        flexUnlisted: 1,
        alifFinal: 1,
        tashdidDropped: 1,
        model: 1,
        noonVariant: 1,
        compound: 1,
        derived: 1,
      },
      metre: { finalShortOpen: 1, hindiSplit: 1, caesuraShort: 1, finalShort: 1 },
      licence: { izafatImplied: 1, alifWasl: 1, atafLong: 1, izafatLong: 1 },
    };
    expect(configHash(resolveConfig(DEFAULT_CONFIG, { costs: shuffled }))).toBe(
      configHash(resolveConfig(DEFAULT_CONFIG, { costs: FLOOR_COSTS })),
    );
  });

  test("the configuration hash names the costs", () => {
    const a = configHash(resolveConfig(DEFAULT_CONFIG, { costs: FLOOR_COSTS }));
    const b = configHash(resolveConfig(DEFAULT_CONFIG, { costs: CROSS_POET_COSTS }));
    expect(a).not.toBe(b);
  });
});

describe("R-RNK-010: a cost is the rounded log-odds of not taking the choice", () => {
  test("exact values, with the floor and the ceiling", () => {
    // log2((5977 - 956 + 1) / 957) = 2.39
    expect(costOf({ uses: 956, chances: 5977 })).toBe(2);
    // log2((369 - 8 + 1) / 9) = 5.33
    expect(costOf({ uses: 8, chances: 369 })).toBe(5);
    // Taken half the time: 0 bits, raised to the floor.
    expect(costOf({ uses: 50, chances: 100 })).toBe(1);
    // Taken more often than not: negative, raised to the floor.
    expect(costOf({ uses: 90, chances: 100 })).toBe(1);
    // Never taken in 1,000 chances: log2(1001) = 9.97, held at the ceiling.
    expect(costOf({ uses: 0, chances: 1000 })).toBe(8);
  });
});

describe("R-RNK-030: the metre prior per frequency class", () => {
  const metres = (common: number, rare: number) => [
    ...Array.from({ length: common }, () => ({ frequency: "common" as const })),
    ...Array.from({ length: rare }, () => ({ frequency: "rare" as const })),
  ];

  test("bits below the best class's rate per metre, rounded, held at the ceiling", () => {
    // common: 6,270 / 139 = 45.1 a metre; rare: 2 / 13 = 0.15; log2(293) = 8.2.
    expect(metrePrior({ common: 6269, occasional: 0, rare: 1 }, metres(139, 13) as never)).toEqual({
      common: 0,
      occasional: 0,
      rare: 8,
    });
    // common: 101 / 100 = 1.01; rare: 26 / 50 = 0.52; log2(1.94) = 0.96.
    expect(metrePrior({ common: 100, occasional: 0, rare: 25 }, metres(100, 50) as never)).toEqual({
      common: 0,
      occasional: 0,
      rare: 1,
    });
  });

  test("the prior is added to a match's cost by its class, and reorders matches", () => {
    // Any corpus line that fits a rare metre (OQ-14's default class).
    const lines = readTable(
      "differential",
      readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
      "differential.tsv",
    ).map((r) => r.text);
    const prior = { ...FLOOR_COSTS.metrePrior, rare: 5 };
    let seen = 0;
    for (const text of lines.slice(0, 4000)) {
      const flat = engine.scanLine(text, { costs: FLOOR_COSTS });
      const withPrior = engine.scanLine(text, { costs: { ...FLOOR_COSTS, metrePrior: prior } });
      for (const m of flat.matches) {
        const w = withPrior.matches.find((x) => x.metreId === m.metreId);
        expect(w?.cost).toBe(m.cost + (m.frequency === "rare" ? 5 : 0));
        if (m.frequency === "rare") seen++;
      }
      const costs = withPrior.matches.map((m) => m.cost);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("R-RNK-050: equal totals keep search order after the metre prior", () => {
  test("a rare metre tied with a common one at the same total goes in search order", () => {
    const order = improvedOrder(artefact).map((m) => m.id);
    const searchIndex = (id: string): number => {
      const i = order.indexOf(id);
      if (i < 0) throw new Error(id);
      return i;
    };
    const costs = { ...FLOOR_COSTS, metrePrior: { ...FLOOR_COSTS.metrePrior, rare: 1 } };
    // The reviewer's line: a rare metre at matcher cost 0 + prior 1 ties a
    // common one at matcher cost 1.
    const r = engine.scanLine("میں تھا سو مجھ میں بھی کچھ تھا نہ ستم کے مارے", { costs });
    const pairs = r.matches.slice(1).map((m, i) => [r.matches[i], m] as const);
    const tied = pairs.filter(([a, b]) => a?.cost === b.cost);
    expect(tied.some(([a, b]) => a?.frequency !== b.frequency)).toBe(true);
    for (const [a, b] of tied)
      expect(searchIndex(a?.metreId ?? "")).toBeLessThan(searchIndex(b.metreId));
  });
});

describe("R-RNK-010: licence chances and uses", () => {
  // A metre with no form choices, so only the lattice's licences count.
  const plain = {
    id: "x",
    variants: [],
    pattern: "==",
    frequency: "common",
  } as unknown as CatalogueMetre;
  const traceOf = (lattice: ImprovedTrace["lattice"], path: number[]): ImprovedTrace =>
    ({
      lattice,
      catalogue: undefined as never,
      matches: [{ metre: plain, form: "as-written", cost: 0, path, prior: 0 }],
      words: lattice.map((_, w) => w),
    }) as ImprovedTrace;
  const reading = (code: string) => ({ code, rules: [], cost: 0 });

  test("izafat: one chance; the long edge is a use, the short one is not (R-CRW-010)", () => {
    // A typed zer on the first word: its flexible vowel is short free, long at a cost.
    const lattice = improvedLattice([
      { word: "دلِ", readings: [reading("=")] },
      { word: "من", readings: [reading("=")] },
    ]);
    const first = lattice[0] ?? [];
    const labelled = first.filter((e) => e.licence?.kind === "izafatLong");
    expect(labelled.map((e) => [e.licence?.used, e.weights.at(-1)])).toEqual([
      [false, "-"],
      [true, "="],
    ]);
    for (const used of [false, true]) {
      const at = first.findIndex(
        (e) => e.licence?.kind === "izafatLong" && e.licence.used === used,
      );
      const second = (lattice[1] ?? []).findIndex((e) => e.from === first[at]?.to);
      const c = countLine(traceOf(lattice, [at, second]), "x", FLOOR_COSTS);
      expect(c?.get("izafatLong")).toEqual({ uses: used ? 1 : 0, chances: 1 });
      expect(c?.has("alifWasl")).toBe(false);
    }
  });

  test("no licence offered, no chance counted", () => {
    const lattice = improvedLattice([
      { word: "دل", readings: [reading("=")] },
      { word: "من", readings: [reading("=")] },
    ]);
    expect(lattice.flat().some((e) => e.licence)).toBe(false);
    expect(countLine(traceOf(lattice, [0, 0]), "x", FLOOR_COSTS)?.size).toBe(0);
  });
});

describe("WP-ENG-09: self-training counts", () => {
  const poems: Poem[] = [];
  const byPoem = new Map<string, string[]>();
  for (const r of readTable(
    "differential",
    readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
    "differential.tsv",
  ))
    (byPoem.get(r.poem) ?? byPoem.set(r.poem, []).get(r.poem))?.push(r.text);
  for (const [id, lines] of byPoem) poems.push({ id, lines });
  const selection = selectTraining(engine, poems);
  const lexiconOnly = { lookupDerived: false, lookupCompound: false } as const;

  test("every training line fits its poem's metre at the lowest cost, words from the lexicon", () => {
    expect(selection.training.length).toBeGreaterThan(1000);
    for (const l of selection.training.slice(0, 1500)) {
      const r = engine.scanLine(l.text, { ...lexiconOnly, costs: FLOOR_COSTS });
      expect(r.level).toBe("fits");
      expect(r.words.flatMap((w) => w.readings).every((x) => x.source !== "derived")).toBe(true);
      const own = r.matches.find((m) => m.metreId === l.metre);
      expect(own?.cost).toBe(r.matches[0]?.cost);
    }
  });

  test("R-MTR-002 R-MTR-020 split counts are right on lines whose extra short costs more", () => {
    // Splits counted from the weights: each adds one syllable to the pattern.
    let open = 0;
    for (const { text } of poems.flatMap((p) => p.lines.map((x) => ({ text: x })))) {
      const t = engine.traceImproved(text, { ...lexiconOnly, costs: FLOOR_COSTS });
      for (const m of t?.matches ?? []) {
        if (!t || !m.metre.pattern.includes("(=)") || m.form !== "final-short") continue;
        if (!t.lattice.at(-1)?.[m.path.at(-1) ?? -1]?.openFinal) continue;
        open++;
        const syllables = m.path.reduce(
          (n, e, i) => n + (t.lattice[i]?.[e]?.weights.length ?? 0),
          0,
        );
        const pattern = m.metre.pattern.replace(/\(=\)/g, "=").replace(/[^=-]/g, "").length;
        expect(countLine(t, m.metre.id, FLOOR_COSTS)?.get("hindiSplit")?.uses).toBe(
          syllables - pattern - 1,
        );
      }
      if (open >= 30) break;
    }
    expect(open).toBeGreaterThanOrEqual(30);
  });

  test("form counts agree with the variant the scan reports", () => {
    // Independent of the trace: the public result's variant per match.
    let final = 0;
    let finalChances = 0;
    let checked = 0;
    for (const l of selection.training.slice(0, 2000)) {
      const t = engine.traceImproved(l.text, { ...lexiconOnly, costs: CROSS_POET_COSTS });
      const c = t && countLine(t, l.metre, CROSS_POET_COSTS);
      const r = engine.scanLine(l.text, { ...lexiconOnly, costs: CROSS_POET_COSTS });
      const m = r.matches.find((x) => x.metreId === l.metre);
      const entry = artefact.metres.find((x) => x.id === l.metre);
      if (!c || !m || !entry) throw new Error(l.text);
      checked++;
      if (entry.variants.includes("final_short")) finalChances++;
      if (m.variant === "finalShort" || m.variant === "both") final++;
      expect(c.get("finalShort")?.uses ?? 0).toBe(
        m.variant === "finalShort" || m.variant === "both" ? 1 : 0,
      );
    }
    expect(checked).toBe(2000);
    expect(final).toBeGreaterThan(0);
    expect(finalChances).toBeGreaterThan(final);
  });

  test("R-RNK-010: alif-wasl and ataf uses agree with the rules on the chosen edges", () => {
    // Recounted from each chosen edge's rule IDs and weights, which the
    // lattice sets apart from the licence label.
    let wasl = 0;
    let ataf = 0;
    let counted = { wasl: 0, ataf: 0 };
    for (const l of selection.training.slice(0, 3000)) {
      const t = engine.traceImproved(l.text, { ...lexiconOnly, costs: CROSS_POET_COSTS });
      const m = t?.matches.find((x) => x.metre.id === l.metre);
      const c = t && countLine(t, l.metre, CROSS_POET_COSTS);
      if (!t || !m || !c) throw new Error(l.text);
      m.path.forEach((ei, i) => {
        const e = t.lattice[i]?.[ei];
        if (e?.rules.includes("R-CRW-030")) wasl++;
        if (e?.rules.includes("R-CRW-020") && e.weights.at(-1) === "=") ataf++;
      });
      counted = {
        wasl: counted.wasl + (c.get("alifWasl")?.uses ?? 0),
        ataf: counted.ataf + (c.get("atafLong")?.uses ?? 0),
      };
    }
    expect(wasl).toBeGreaterThan(50);
    expect(ataf).toBeGreaterThan(10);
    expect(counted).toEqual({ wasl, ataf });
  });

  test("R-MTR-020: Hindi splits are the syllables the line has beyond the pattern's tokens", () => {
    let hindi = 0;
    for (const l of selection.training) {
      const entry = artefact.metres.find((x) => x.id === l.metre);
      if (!entry?.pattern.includes("(=)")) continue;
      const t = engine.traceImproved(l.text, { ...lexiconOnly, costs: CROSS_POET_COSTS });
      const c = t && countLine(t, l.metre, CROSS_POET_COSTS);
      const m = engine
        .scanLine(l.text, { ...lexiconOnly, costs: CROSS_POET_COSTS })
        .matches.find((x) => x.metreId === l.metre);
      if (!c || !m?.weights) throw new Error(l.text);
      // Each split long reads as two syllables; Hindi metres have no
      // final-short or caesura form here, so tokens = syllables - splits.
      const tokens = entry.pattern.replaceAll("/", "").replaceAll("(=)", "L").length;
      const extra = m.variant === "finalShort" || m.variant === "both" ? 1 : 0;
      expect(c.get("hindiSplit")?.uses).toBe(m.weights.length - tokens - extra);
      expect(c.get("hindiSplit")?.chances).toBe(entry.pattern.split("(=)").length - 1);
      hindi++;
    }
    expect(hindi).toBeGreaterThan(10);
  });

  test("the committed costs are what learning gives now", () => {
    const learned = learnCosts(engine, selection, artefact.metres);
    expect(learned.converged).toBe(true);
    expect(learned.lost).toBe(0);
    expect(learned.costs).toEqual(CROSS_POET_COSTS);
  }, 60_000);
});
