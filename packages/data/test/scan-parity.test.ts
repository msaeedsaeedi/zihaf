// SPDX-License-Identifier: GPL-2.0-only
// Whole lines against the legacy oracle (WP-ENG-06, MS-2): Mir Taqi Mir's
// lines from data/corpus/differential.tsv and the spot-check set, in
// packages/data/test/fixtures/scan.jsonl (written by tools/oracle/scripts/scan-parity.ts,
// mode `scan`). The engine runs the parity profile end to end: line
// cleaning (R-NRM-900), lookup (R-LEX-001, lookupParity), the cross-word
// rules, the lattice, the fixed metres and the Hindi and zamzama machines
// (R-MTR-020). A line is compared by the metres it fits, in legacy's order,
// and by how often each Hindi and zamzama metre is found.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  crossWordParity,
  LegacyFault,
  type Lexicon,
  matchHindiParity,
  matchParity,
  type ParityCatalogue,
  parityCatalogue,
  parityLattice,
  lookupParity,
  tokeniseParity,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { built, legacyDict, recording, ROOT, view } from "./dictionaries.ts";

const CAT: ParityCatalogue = parityCatalogue(
  catalogueArtefact(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
  ),
);

interface Case {
  readonly id: string;
  readonly in: string;
  readonly results?: { meters: number[] }[];
  readonly error?: string;
}
const cases: Case[] = readFileSync(join(import.meta.dir, "fixtures", "scan.jsonl"), "utf8")
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

const hindiCounts = (pairs: Iterable<[number, number]>): string =>
  [...pairs]
    .sort(([a], [b]) => a - b)
    .map(([k, n]) => `${k}×${n}`)
    .join(" ");

/** What legacy found: metres in its order, and Hindi and zamzama counts. */
function legacy(c: Case): string {
  if (c.error !== undefined) return `!${c.error}`;
  const all = (c.results ?? []).flatMap((r) => r.meters);
  const order = CAT.metres.map((m) => m.legacyIndex ?? -1);
  const metres = [...new Set(all)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const counts = new Map<number, number>();
  for (const m of all) if (m >= 141) counts.set(m, (counts.get(m) ?? 0) + 1);
  return `${metres.join(",")} | ${hindiCounts(counts)}`;
}

/** The engine's answer for a raw line, in the same form. */
function engine(lex: Lexicon, text: string): string {
  try {
    const words = tokeniseParity(text).map((t) => {
      const l = lookupParity(lex, t.text);
      return { word: l.word, length: l.length, ids: l.ids.map(() => 0), readings: l.readings };
    });
    const lattice = parityLattice(crossWordParity(words));
    const metres = matchParity(CAT, lattice).map((m) => m.legacyIndex ?? -1);
    return `${metres.join(",")} | ${hindiCounts(matchHindiParity(lattice))}`;
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}

/**
 * Words the migration held (data/lexicon/migration/held.tsv): legacy's
 * dictionary had them, mostly as "NF" placeholders, but neither lexicon
 * does (C-08), so a line through one can differ.
 */
const held = new Set(
  readFileSync(join(ROOT, "data", "lexicon", "migration", "held.tsv"), "utf8")
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t")[2] ?? "")
    .filter((w) => w !== ""),
);

/**
 * The lines that differ from legacy on its own dictionary, each because a
 * word goes through a held row: ہمسایہ (twice, once as ہمسایۂ), بسمل
 * (بسملی), دگرگوں, and اینڈنا (اینڈا, where legacy throws).
 */
const THROUGH_HELD = ["mir:1130:2", "mir:6559:258", "mir:6571:68", "mir:6624:127", "mir:6765:13"];

describe("R-MTR-020 R-LEX-001 R-NRM-900: whole lines, parity with the oracle", () => {
  test("on legacy's own dictionary, every line fits legacy's metres but five through held words", () => {
    const differ: string[] = [];
    for (const c of cases) {
      const seen = new Set<string>();
      if (engine(recording(legacyDict, seen), c.in) === legacy(c)) continue;
      differ.push(c.id);
      // Each goes through a held word.
      expect([c.id, [...seen].some((k) => held.has(k))]).toEqual([c.id, true]);
    }
    expect(differ).toEqual(THROUGH_HELD);
    expect(cases.length).toBe(3_611);
  }, 120_000);

  test("on the built lexicon, every other difference goes through a word lookup parity knows", () => {
    const unexplained: string[] = [];
    let explained = 0;
    for (const c of cases) {
      const seen = new Set<string>();
      const got = engine(recording(built, seen), c.in);
      if (got === legacy(c) || THROUGH_HELD.includes(c.id)) continue;
      const dictDiffers = [...seen].some((k) => view(built, k) !== view(legacyDict, k));
      if (engine(legacyDict, c.in) === legacy(c) && dictDiffers) explained++;
      else unexplained.push(`${c.id} ${c.in}\n  legacy ${legacy(c)}\n  engine ${got}`);
    }
    expect(unexplained.slice(0, 10)).toEqual([]);
    expect(explained).toBeGreaterThan(0);
    console.log(`${cases.length} lines, ${explained} more differ through the dictionary`);
  }, 120_000);

  // The oracle's answers on the spot-check set, which parity keeps. T04 and
  // T05 are Mir, labelled بحرِ ہندی there (provisional, expert question B1).
  // B02 and B07 are broken lines legacy still accepts as Hindi or zamzama,
  // and P03 is prose it accepts: what the improved profile's refinements are
  // for (R-MTR-020, §6 "Hindi and zamzama metres").
  test("R-MTR-020: as legacy, Mir's Hindi lines fit 141, and some broken lines and prose fit too", () => {
    const byId = new Map(cases.map((c) => [c.id, c]));
    const metres = (id: string): string => {
      const c = byId.get(id);
      return c ? (engine(built, c.in).split(" | ")[0] ?? "") : "missing";
    };
    expect(metres("spot:T04")).toBe("141");
    expect(metres("spot:T05")).toBe("141");
    expect(metres("spot:B02")).toBe("51,133,151");
    expect(metres("spot:B07")).toBe("142,150");
    expect(metres("spot:P01")).toBe("");
    expect(metres("spot:P02")).toBe("");
    expect(metres("spot:P03")).toBe("14,94");
  });
});
