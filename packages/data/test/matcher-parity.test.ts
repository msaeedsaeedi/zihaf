// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-05: the parity matcher agrees with the legacy oracle. The fixture
// (tools/oracle, mode `metre`, written by
// tools/oracle/scripts/metre-parity.ts) lists every reading path legacy
// returns for 4,000 seeded lines and the metres each fits. The matcher reads
// the real catalogue artefact built from data/catalogue/metres.tsv.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type CatalogueMetre,
  compile,
  type Counters,
  crossWordParity,
  LegacyFault,
  type LegacyWord,
  matchAll,
  matchParity,
  matchParityPaths,
  type ParityCatalogue,
  type Pattern,
  type PatternForm,
  PLAIN,
  parityCatalogue,
  parityLattice,
  scanParity,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const CAT: ParityCatalogue = parityCatalogue(
  catalogueArtefact(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
  ),
);

interface Path {
  readonly refs: number[];
  readonly codes: string[];
  readonly meters: number[];
}
interface Case {
  readonly in: string;
  readonly results?: Path[];
  readonly error?: string;
}

const cases: Case[] = readFileSync(
  join(ROOT, "packages", "engine", "test", "fixtures", "metre.jsonl"),
  "utf8",
)
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

/** Legacy indices from 141 are the Hindi and zamzama machines (WP-ENG-06). */
const HINDI_FROM = 141;
const fixedOf = (ms: readonly number[]): number[] => ms.filter((m) => m < HINDI_FROM);
const indices = (ms: readonly CatalogueMetre[]): number[] => ms.map((m) => m.legacyIndex ?? -1);

/** The oracle's input format: words split by TAB, each word|length|ids|codes. */
function parse(line: string): LegacyWord[] {
  return line.split("\t").map((field) => {
    const [word = "", length = "", ids = "", codes = ""] = field.split("|");
    return {
      word,
      length: Number(length),
      ids: ids === "" ? [] : ids.split(",").map(Number),
      readings: codes.split(",").map((code) => ({ code, rules: [] })),
    };
  });
}

/** One reading path as a lattice of single readings. */
const pathLattice = (codes: readonly string[]) =>
  codes.map((c) => [
    { from: PLAIN, to: PLAIN, weights: Array.from(c) as ("=" | "-" | "x")[], cost: 0 },
  ]);

describe("R-MTR-001 R-MTR-002 R-MTR-003 R-MTR-004 R-MTR-010 R-MTR-030 R-MTR-050: parity with the oracle", () => {
  test(`${cases.length} random lines fit the same metres, in legacy's order`, () => {
    const bad: string[] = [];
    for (const c of cases) {
      if (c.error !== undefined) {
        // The cross-word rules throw where legacy does (WP-ENG-04).
        let fault = "none";
        try {
          scanParity(CAT, parse(c.in));
        } catch (e) {
          if (!(e instanceof LegacyFault)) throw e;
          fault = e.exception;
        }
        if (fault !== c.error) bad.push(`${c.in}\n  engine ${fault}\n  legacy ${c.error}`);
        continue;
      }
      const legacy = legacyUnion(c);
      const got = indices(scanParity(CAT, parse(c.in)));
      if (JSON.stringify(got) !== JSON.stringify(legacy))
        bad.push(`${c.in}\n  engine ${JSON.stringify(got)}\n  legacy ${JSON.stringify(legacy)}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test("every legacy path fits exactly its metres, in legacy's order", () => {
    const bad: string[] = [];
    let paths = 0;
    for (const c of cases)
      for (const p of c.results ?? []) {
        const legacy = fixedOf(p.meters);
        if (legacy.length === 0) continue; // a Hindi or zamzama path
        paths++;
        // Hindi results per path are not comparable (hindi-parity.test.ts).
        const got = fixedOf(indices(matchParity(CAT, pathLattice(p.codes))));
        if (JSON.stringify(got) !== JSON.stringify(legacy))
          bad.push(
            `${JSON.stringify(p.codes)}\n  engine ${JSON.stringify(got)}\n  legacy ${JSON.stringify(legacy)}`,
          );
      }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(paths).toBeGreaterThan(5_000);
  });

  // The fixture is only worth something if it tells each legacy detail
  // apart: matching without the detail must disagree with legacy somewhere.
  test("the fixture reaches every metre and tells each legacy detail apart", () => {
    const seen = new Set(cases.flatMap((c) => (c.results ?? []).flatMap((p) => fixedOf(p.meters))));
    expect(seen.size).toBe(141);
    const differs = (alter: (p: Pattern, form: PatternForm) => Pattern | undefined): number => {
      const patterns: Pattern[] = [];
      const forms: ParityCatalogue["forms"][number][] = [];
      CAT.patterns.forEach((p, i) => {
        const f = CAT.forms[i];
        const q = f && alter(p, f.form);
        if (f && q) {
          patterns.push(q);
          forms.push(f);
        }
      });
      const alt: ParityCatalogue = {
        metres: CAT.metres,
        patterns,
        forms,
        compiled: compile(patterns),
      };
      return cases.filter(
        (c) =>
          c.error === undefined &&
          JSON.stringify(indices(scanParity(alt, parse(c.in)))) !== JSON.stringify(legacyUnion(c)),
      ).length;
    };
    const drop = (form: PatternForm) => (p: Pattern, f: PatternForm) =>
      f === form ? undefined : p;
    // R-MTR-002: x does not fill the extra final short.
    expect(
      differs((p) => ({ ...p, tokens: p.tokens.map((t) => (t === "S" ? "-" : t)) })),
    ).toBeGreaterThan(10);
    // R-MTR-010: legacy's caesura check.
    expect(differs((p) => ({ ...p, legacyCaesuras: [] }))).toBeGreaterThan(10);
    // R-MTR-003, the last-word detail: X is only x, and the last word starts
    // at a word boundary.
    expect(
      differs((p) => ({ ...p, tokens: p.tokens.map((t) => (t === "X" ? "-" : t)) })),
    ).toBeGreaterThan(10);
    expect(
      differs((p, f) => (f === "final-short-flexible" ? { ...p, caesuras: [] } : p)),
    ).toBeGreaterThan(0);
    // R-MTR-001..004 and the last-word detail of R-MTR-003: each form matters.
    for (const f of ["final-short", "caesura-short", "both", "final-short-flexible"] as const)
      expect(differs(drop(f))).toBeGreaterThan(10);
    // R-MTR-001: legacy drops a path whose first reading is empty.
    const untrimmed = cases.filter((c) => {
      if (c.error !== undefined) return false;
      const lattice = parityLattice(crossWordParity(parse(c.in)));
      const metres = new Set(matchAll(lattice, CAT.compiled).map((p) => CAT.forms[p]?.metre ?? -1));
      const got = [...metres].sort((a, b) => a - b).map((m) => CAT.metres[m]?.legacyIndex);
      return JSON.stringify(got) !== JSON.stringify(fixedOf(legacyUnion(c)));
    }).length;
    expect(untrimmed).toBeGreaterThan(0);
    expect(cases.filter((c) => c.error !== undefined).length).toBeGreaterThan(10);
  });

  test("R-RNK-001: each fixed metre's path is one legacy lists for it", () => {
    const bad: string[] = [];
    let checked = 0;
    for (const c of cases) {
      if (c.error !== undefined) continue;
      const lattice = parityLattice(crossWordParity(parse(c.in)));
      for (const m of matchParityPaths(CAT, lattice)) {
        if (m.form === "hindi") {
          if (m.path !== null) bad.push(`${c.in}: Hindi ${m.metre.legacyIndex} has a path`);
          continue;
        }
        // Legacy's codeRef for each word: the reading the edge stands for.
        const refs = m.path?.map((e, w) => lattice[w]?.[e]?.reading);
        const legacy = (c.results ?? [])
          .filter((p) => p.meters.includes(m.metre.legacyIndex ?? -1))
          .map((p) => JSON.stringify(p.refs));
        checked++;
        if (!legacy.includes(JSON.stringify(refs)))
          bad.push(
            `${c.in}: ${m.metre.legacyIndex} engine ${JSON.stringify(refs)} legacy ${legacy.join(" ")}`,
          );
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(checked).toBeGreaterThan(3_000);
  });

  test("work counters are filled in", () => {
    const counters: Counters = { states: 0, edges: 0, ops: 0 };
    for (const c of cases.slice(0, 50))
      if (c.error === undefined) scanParity(CAT, parse(c.in), counters);
    expect(counters.states).toBeGreaterThan(0);
    expect(counters.edges).toBeGreaterThanOrEqual(counters.states);
  });
});

/** Every metre legacy finds on the line, fixed and Hindi (R-MTR-020), in search order (R-MTR-050). */
function legacyUnion(c: Case): number[] {
  return [...new Set((c.results ?? []).flatMap((p) => p.meters))].sort((a, b) => rank(a) - rank(b));
}

function rank(legacyIndex: number): number {
  const i = CAT.metres.findIndex((m) => m.legacyIndex === legacyIndex);
  if (i < 0) throw new Error(`no metre ${legacyIndex}`);
  return i;
}
