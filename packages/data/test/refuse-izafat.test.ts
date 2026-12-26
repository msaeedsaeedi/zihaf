// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-012, FR-TAQ-06 (#294): the user refuses an izafat that the engine
// supplies. The reference is the scan with the rule switched off: with every
// word refused, the two must agree.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type LineResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { unmarkLine } from "../src/generated/izafat.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const readings = keyReadings(rows);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  g2p: trainG2p(trainingWords(readings)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(read("catalogue", "metres.tsv")),
        readFeet(read("catalogue", "feet.tsv")),
      ),
    ),
  ) as unknown,
});
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const MUZARE = "muzare-musamman-akhrab-makfuf-mahzuf";
const LINE = "دل ناداں تجھے ہوا کیا ہے";
const no = (word: number) => ({ word, izafat: false }) as const;
const supplied = (r: LineResult): number[] =>
  r.matches.flatMap((m) => m.impliedIzafat?.words.map((w) => w.word) ?? []);
const codes = (r: LineResult): string[] => r.diagnostics.map((d) => d.code);

/** Ghalib's lines without their izafat marks, every fifth. */
const bare = readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv")
  .filter((_, i) => i % 5 === 0)
  .map((r) => unmarkLine(r.text).text);

describe("R-CRW-012, FR-TAQ-06: an izafat the user refuses", () => {
  test("is not supplied, and the line loses the metre that needed it", () => {
    expect(supplied(engine.scanLine(LINE))).toContain(0);
    const r = engine.scanLine(LINE, {}, [no(0)]);
    expect(supplied(r)).toEqual([]);
    expect(r.matches.map((m) => m.metreId)).not.toContain(KHAFIF);
    expect(codes(r)).toEqual([]);
  });

  test("with every word refused, a line is as with the rule off", () => {
    let had = 0;
    for (const line of bare) {
      const plain = engine.scanLine(line);
      if (supplied(plain).length > 0) had++;
      const refused = engine.scanLine(
        line,
        {},
        plain.words.map((_, i) => no(i)),
      );
      const off = engine.scanLine(line, { impliedIzafat: false });
      expect([line, refused.level, refused.matches]).toEqual([line, off.level, off.matches]);
    }
    expect(had).toBeGreaterThan(100);
  }, 30_000);

  test("a match that does not use the refused izafat stays as it was, its other izafats too", () => {
    let kept = 0;
    let others = 0;
    for (const line of bare) {
      const plain = engine.scanLine(line);
      const [word] = supplied(plain);
      if (word === undefined) continue;
      const after = engine.scanLine(line, {}, [no(word)]);
      expect([line, supplied(after).includes(word)]).toEqual([line, false]);
      for (const m of plain.matches) {
        if (m.impliedIzafat?.words.some((w) => w.word === word)) continue;
        const same = after.matches.find((x) => x.metreId === m.metreId);
        expect([line, same]).toEqual([line, m]);
        kept++;
        if (m.impliedIzafat) others++;
      }
    }
    expect(kept).toBeGreaterThan(50);
    expect(others).toBeGreaterThan(10);
  }, 30_000);

  test("a mark that is typed stands: only a supplied izafat can be refused", () => {
    const typed = "دلِ ناداں تجھے ہوا کیا ہے";
    expect(engine.scanLine(typed, {}, [no(0)]).matches).toEqual(engine.scanLine(typed).matches);
  });

  test("goes with a weight for the same word (R-LEX-070)", () => {
    const weight = { word: 0, weights: "=" } as const;
    expect(supplied(engine.scanLine(LINE, {}, [weight]))).toContain(0);
    for (const both of [
      [weight, no(0)],
      [no(0), weight],
    ]) {
      const r = engine.scanLine(LINE, {}, both);
      expect(supplied(r)).toEqual([]);
      expect(codes(r)).toEqual([]);
      expect(r.words[0]?.readings).toEqual(
        engine.scanLine(LINE, {}, [weight]).words[0]?.readings ?? [],
      );
    }
  });

  test("a word the line does not have, or refused twice, is reported", () => {
    const n = engine.scanLine(LINE).words.length;
    for (const word of [n, -1, 0.5]) {
      const r = engine.scanLine(LINE, {}, [no(word)]);
      expect([word, codes(r)]).toEqual([word, ["inp.no_such_word"]]);
      expect(r.matches).toEqual(engine.scanLine(LINE).matches);
    }
    const twice = engine.scanLine(LINE, {}, [no(0), no(0)]);
    expect(codes(twice)).toEqual(["inp.fixed_twice"]);
    expect(supplied(twice)).toEqual([]);
    // Also on a line that is not checked.
    expect(codes(engine.scanLine("", {}, [no(0)]))).toContain("inp.no_such_word");
  });

  test("changes nothing in the parity profile, which supplies none", () => {
    const parity = { profile: "parity" } as const;
    const r = engine.scanLine(LINE, parity, [no(0)]);
    expect([r.matches, r.diagnostics]).toEqual([
      engine.scanLine(LINE, parity).matches,
      engine.scanLine(LINE, parity).diagnostics,
    ]);
  });
});

describe("R-CRW-012, FR-TAQ-06: a refused izafat in a poem and in islah", () => {
  const AZAD = [
    "اے آفتاب حب وطن تو کدھر ہے آج",
    "تو ہے کدھر کہ کچھ نہیں آتا نظر ہے آج",
    "تجھ بن جہاں ہے آنکھوں میں اندھیر ہو رہا",
    "اور انتظام دل ہے زبر زیر ہو رہا",
  ];
  const HUBB = 2;
  const fix = { line: 0, ...no(HUBB) };

  test("the line is off the poem's metre, and only that line changes", () => {
    const plain = engine.scanPoem(AZAD);
    const r = engine.scanPoem(AZAD, {}, [fix]);
    expect(plain.outliers).toEqual([]);
    expect(r.dominant?.metreId).toBe(MUZARE);
    expect(r.outliers).toEqual([0]);
    expect(r.lines.slice(1)).toEqual(plain.lines.slice(1));
    // The same from lines the caller kept (FR-TAQ-04).
    expect(engine.poemOf(r.lines, {}, [fix])).toEqual(r);
  });

  test("islah offers no candidate with it, and says what the metre lacks instead", () => {
    const has = (r: ReturnType<typeof engine.islah>): boolean =>
      r.candidates.some((c) => c.impliedIzafat?.words.some((w) => w.word === HUBB));
    expect(has(engine.islah(AZAD, 0))).toBe(true);
    const r = engine.islah(AZAD, 0, {}, [fix]);
    expect(has(r)).toBe(false);
    const own = r.candidates.find((c) => c.metreId === MUZARE);
    expect(own?.edits).toBeGreaterThan(0);
  });

  test("a close word is not offered on the strength of it (R-ISL-040)", () => {
    const slip = ["اے آفطاب حب وطن تو کدھر ہے آج", ...AZAD.slice(1)];
    const offered = (fixed: (typeof fix)[]): string[] =>
      engine.islah(slip, 0, {}, fixed).closeWords.map((w) => w.spelling);
    expect(offered([])).toContain("آفتاب");
    expect(offered([fix])).not.toContain("آفتاب");
  });

  test("a refusal stays with a word that is respelt (R-ISL-040)", () => {
    // Ghalib 29:12, its marks taken off, with ہباب for حباب, in حبابِ موجۂ رفتار.
    const slip = "ہباب موجہ رفتار ہے نقش قدم میرا";
    const offered = (fixed: (typeof fix)[]): string[] =>
      engine.islah([slip], 0, {}, fixed).closeWords.map((w) => w.spelling);
    expect(offered([])).toContain("حباب");
    expect(offered([{ line: 0, ...no(0) }])).not.toContain("حباب");
  });
});
