// SPDX-License-Identifier: GPL-2.0-only
// R-POEM-030 on the real lexicon and catalogue. There is no free verse with
// its foot named that Zihaf may ship (C-05), so it is made: classical verse
// in a known metre, cut and joined again where its feet end. How the rule
// does on real nazms is in docs/evidence/free-verse.md.

import { describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, type LineResult } from "@zihaf/engine";
import { mostInOneFamily } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const metres = readMetres(read("catalogue", "metres.tsv"));
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
  ) as unknown,
});
const poems = new Map<string, string[]>();
for (const file of ["ghalib", "differential"] as const)
  for (const r of readTable(file, read("corpus", `${file}.tsv`), `${file}.tsv`))
    poems.set(r.poem, [...(poems.get(r.poem) ?? []), r.text]);

// The first poems of each file, scanned once: the whole set takes too long here.
const scans = ["ghalib", "mir", "amir"].flatMap((poet) =>
  [...poems]
    .filter(([id, p]) => id.startsWith(`${poet}:`) && p.length >= 8)
    .slice(0, 70)
    .map(([, p]) => engine.scanPoem(p)),
);

/** A poem's words in runs of whole feet of `metreId`, over its lines in that metre. */
function runs(lines: readonly LineResult[], metreId: string): string[] {
  return lines.flatMap((l) => {
    // As typed: free verse is read without a supplied izafat (R-CRW-012).
    const m = l.matches.find(
      (x) => x.metreId === metreId && x.variant === "base" && x.impliedIzafat === null,
    );
    if (!m?.feet || !m.spans) return [];
    const ends = new Set(m.feet.map((f) => f.last + 1));
    const out: string[] = [];
    let from = 0;
    m.spans.forEach((s, w) => {
      const next = m.spans?.[w + 1];
      // A cut where the words do not join: the next word gives a syllable of its own.
      if (!ends.has(s.end) || s.end === s.start || (next && next.end === next.start)) return;
      // A metre's shortened last foot may only close a line, so it is left out.
      const closes = s.end === m.weights?.length && m.feet?.at(-1)?.id !== m.feet?.[1]?.id;
      if (!closes) out.push(l.input.slice(l.words[from]?.span.start, l.words[w]?.span.end));
      from = w + 1;
    });
    return out;
  });
}

/** Poems of 14 lines, each of one to five runs, so that the lines' lengths differ. */
const relaid = (parts: readonly string[]): string[][] => {
  const lines: string[] = [];
  for (let i = 0, k = 0; i < parts.length; k++) {
    const n = [2, 3, 1, 5, 2, 4][k % 6] ?? 1;
    lines.push(parts.slice(i, i + n).join(" "));
    i += n;
  }
  return Array.from({ length: Math.floor(lines.length / 14) }, (_, i) =>
    lines.slice(14 * i, 14 * i + 14),
  ).slice(0, 12);
};

const FEET = [
  ["mutaqarib-musamman-salim", "fauulun"],
  ["hazaj-musamman-salim", "mafaaiilun"],
  ["ramal-musamman-mahzuf", "faailaatun"],
] as const;

describe("R-POEM-030: free verse made from classical verse", () => {
  for (const [metreId, foot] of FEET)
    test(`FR-TAQ-10: lines of different lengths in ${metreId}'s foot`, () => {
      const parts = scans
        .filter((r) => r.dominant?.metreId === metreId)
        .flatMap((r) => runs(r.lines, metreId));
      const made = relaid(parts);
      expect(made.length).toBeGreaterThan(2);
      for (const lines of made) {
        const r = engine.scanPoem(lines);
        expect([r.dominant, r.free?.footId]).toEqual([null, foot]);
        const fits = r.free?.lines.filter((l) => l !== null).length ?? 0;
        expect(fits - r.outliers.length).toBeGreaterThanOrEqual(4);
        // A line's parts agree with each other and with its words.
        r.free?.lines.forEach((l, i) => {
          if (!l) return;
          expect(l.read).toHaveLength(l.weights.length);
          expect(l.spans).toHaveLength(r.lines[i]?.words.length ?? -1);
          expect(l.spans.at(-1)?.end).toBe(l.weights.length);
          expect([l.feet[0]?.first, l.feet.at(-1)?.last]).toEqual([0, l.weights.length - 1]);
        });
      }
    });

  const SALIM = "hazaj-musamman-salim";
  // With three lines cut, most of the poem's lines must still fit the metre.
  const salim = scans.filter(
    (r) =>
      r.dominant?.metreId === SALIM &&
      r.lines.slice(3).filter((l) => l.matches.some((m) => m.metreId === SALIM)).length * 2 >
        r.lines.length,
  );

  test("poems in a metre stay in it, also with three lines cut short", () => {
    expect(scans.length).toBeGreaterThan(150);
    expect(scans.filter((r) => r.free !== null)).toEqual([]);
    expect(salim.length).toBeGreaterThan(3);
    for (const p of salim) {
      // Each of the three loses feet: faults, not free verse.
      const cut = p.lines.map((l, i) => (i < 3 ? (runs([l], SALIM)[0] ?? l.input) : l.input));
      const r = engine.scanPoem(cut);
      expect([r.free, r.dominant?.metreId]).toEqual([null, SALIM]);
    }
  });

  test("half the lines at fault do not make a ghazal free verse", () => {
    // Ghalib's, in ramal makhbun: with a word gone from five of ten lines no
    // metre has most of them, but the other five still share one.
    const half = scans
      .filter((r) => r.lines.length >= 10 && r.dominant?.family.startsWith("ramal-"))
      .map((r) => {
        const ten = r.lines.slice(0, 10).map((l) => l.input);
        return engine.scanPoem(
          ten.map((l, i) => (i % 2 === 0 ? l.split(" ").toSpliced(1, 1).join(" ") : l)),
        );
      });
    expect(half.length).toBeGreaterThan(20);
    expect(half.filter((r) => r.dominant === null).length).toBeGreaterThan(5);
    for (const r of half.filter((x) => x.free)) {
      const best = mostInOneFamily(r.lines);
      const fits = r.free?.lines.filter((l) => l !== null).length ?? 0;
      expect(fits - best).toBeGreaterThanOrEqual(4);
    }
    expect(half.filter((r) => r.free !== null).length).toBeLessThanOrEqual(half.length / 20);
  });

  const free = relaid(salim.flatMap((r) => runs(r.lines, SALIM)))[0] ?? [];

  test("lines already scanned give the same poem (FR-TAQ-04), fixed readings included", () => {
    const { lines } = engine.scanPoem(free);
    const line = lines.findIndex((l) => l.words.some((w) => w.readings.length > 1));
    const word = lines[line]?.words.findIndex((w) => w.readings.length > 1) ?? -1;
    expect(word).toBeGreaterThanOrEqual(0);
    const path = engine.scanPoem(free).free?.lines[line]?.path[word];
    const reading = path === 0 ? 1 : 0;
    const fixed = [{ line, word, reading }];
    const kept = free.map((l, i) => engine.scanLine(l, {}, i === line ? [{ word, reading }] : []));
    const r = engine.scanPoem(free, {}, fixed);
    expect(engine.poemOf(kept, {}, fixed)).toEqual(r);
    expect(r.free).not.toBeNull();
    // The choice is kept: the line is read with it or not at all.
    expect([undefined, reading]).toContain(r.free?.lines[line]?.path[word]);
  });

  /** `f`'s result, and whether it scanned a line: each scan normalises its text. */
  const scanning = <T>(f: () => T): [T, boolean] => {
    const spy = spyOn(String.prototype, "normalize");
    try {
      return [f(), spy.mock.calls.length > 0];
    } finally {
      spy.mockRestore();
    }
  };

  test("a line's own scan is used again, read as typed (R-CRW-012)", () => {
    // The scan supplies izafats here, which free verse must not read.
    const supplied = free.some((l) =>
      engine
        .traceImproved(l)
        ?.lattice.some((col) => col.some((e) => e.rules.includes("R-CRW-012"))),
    );
    expect(supplied).toBe(true);
    const word = 0;
    const fixed = [
      { line: 0, word, reading: 0 },
      { line: 1, word, weights: "=-" },
    ];
    const kept = free.map((l, i) =>
      engine.scanLine(
        l,
        {},
        fixed.filter((f) => f.line === i),
      ),
    );
    const [r, again] = scanning(() => engine.poemOf(kept, {}, fixed));
    expect(again).toBe(false);
    expect(r.free).not.toBeNull();
    // A copy is not the engine's own result, so its lines are scanned again.
    const [copied, scanned] = scanning(() => engine.poemOf(structuredClone(kept), {}, fixed));
    expect(scanned).toBe(true);
    expect(r).toEqual(copied);
  });

  test("a scan under another configuration or other fixed readings is not used", () => {
    const kept = free.map((l) => engine.scanLine(l));
    const plain = engine.poemOf(kept);
    const line = kept.findIndex((l) => l.words.some((w) => w.readings.length > 1));
    const word = kept[line]?.words.findIndex((w) => w.readings.length > 1) ?? -1;
    const reading = plain.free?.lines[line]?.path[word] === 0 ? 1 : 0;
    const costs = {
      ...engine.config.costs,
      licence: { ...engine.config.costs.licence, alifWasl: 8, izafatLong: 8, atafLong: 8 },
    };
    const others = [
      [{ costs }, []],
      [{ maxReadingsPerWord: 1 }, []],
      [{}, [{ line, word, reading }]],
      [{}, [{ line, word, weights: "---" }]],
    ] as const;
    for (const [config, fixed] of others) {
      const [r, again] = scanning(() => engine.poemOf(kept, config, fixed));
      expect(again).toBe(true);
      expect(r).toEqual(engine.poemOf(structuredClone(kept), config, fixed));
      expect(r.free).not.toEqual(plain.free);
    }
  });

  test("a repeated line counts once, and guessed words are no evidence", () => {
    const prose = "میں کل بازار گیا تھا اور وہاں سے سبزی خریدی";
    expect(engine.scanPoem(Array(8).fill(prose) as string[]).free).toBeNull();
    const same = Array(8).fill(free[0] ?? "") as string[];
    expect(engine.scanPoem(same).free).toBeNull();
  });

  test("not with a pin, in the parity profile, or in another group of metres", () => {
    expect(engine.scanPoem(free).free?.footId).toBe("mafaaiilun");
    const pinned = engine.scanPoem(free, { metre: "hazaj-musamman-salim" });
    expect([pinned.free, pinned.dominant?.metreId]).toEqual([null, "hazaj-musamman-salim"]);
    expect(engine.scanPoem(free, { profile: "parity" }).free).toBeNull();
    expect(engine.scanPoem(free, { metreGroups: ["rubai"] }).free).toBeNull();
  });

  test("islah of free verse is hedged, and its line is the first off the foot", () => {
    const off = "دلِ ناداں تجھے ہوا کیا ہے";
    const lines = [...free.slice(0, 5), off, ...free.slice(5)];
    expect(engine.scanPoem(lines).outliers).toContain(5);
    const r = engine.islah(lines);
    expect([r.poemMetre, r.hedged]).toEqual([null, true]);
    expect(r.line.input).toBe(lines[engine.scanPoem(lines).outliers[0] ?? -1] ?? "?");
  });
});
