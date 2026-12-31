// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-012 on its parts: which words may be in izafat with no mark typed,
// how each is spelt with it, and the edges added. The rule on real verse:
// packages/data/test/implied-izafat.test.ts.
import { describe, expect, test } from "bun:test";
import { improvedLattice, PROVISIONAL_COSTS } from "../src/lattice/improved.ts";
import { asTyped, marked, mayBeInIzafat } from "../src/api/implied-izafat.ts";
import type { LineResult } from "../src/api/result.ts";

describe("R-CRW-012: a word with its mark", () => {
  test("R-CRW-012: hamza on a silent ہ, zer on any other letter", () => {
    expect(marked("قطرہ", "قطرہ", "=x")).toBe("قطرۂ");
    expect(marked("شوخی", "شوخی", "=x")).toBe("شوخیِ");
    expect(marked("دل", "دل", "=")).toBe("دلِ");
    // Sounded: by the weight, after ا in either reading, and in two letters.
    expect(marked("شکوہ", "شکوہ", "-=-")).toBe("شکوہِ");
    expect(marked("راہ", "راہ", "=-")).toBe("راہِ");
    expect(marked("راہ", "راہ", "x")).toBe("راہِ");
    expect(marked("تہ", "تہ", "x")).toBe("تہِ");
    // An Arabic keyboard's ه, U+0647, is the same letter.
    expect(marked("\u0633\u06CC\u0646\u0647", "سینہ", "=x")).toBe("سینۂ");
    // A typed vowel is not a letter.
    expect(marked("دَہ", "دہ", "x")).toBe("دَہِ");
  });
});

describe("R-CRW-012: which words may lack a mark", () => {
  test("R-CRW-012: by the last letter as typed", () => {
    // Every word is Persian here, so only the letter decides.
    const lex = { readings: () => [{ languages: ["persian"] }] } as unknown as Parameters<
      typeof mayBeInIzafat
    >[0];
    const takes = (word: string): boolean | undefined =>
      mayBeInIzafat(lex, {
        input: `${word} وطن`,
        words: [
          { surface: word, key: word, span: { start: 0, end: word.length } },
          { surface: "وطن", key: "وطن", span: { start: word.length + 1, end: word.length + 4 } },
        ] as unknown as LineResult["words"],
      })[0];
    for (const c of "بپتثجحخدرزسشصضطظعغفقکگلمنہھیء")
      expect([c, takes(`حب${c}`)]).toEqual([c, true]);
    for (const c of [...Array.from("اآوےۓںؤئۂ"), "بِ", "ۂ", "بّ"])
      expect([c, takes(`حب${c}`)]).toEqual([c, false]);
  });
});

describe("R-CRW-012: forms and derived words", () => {
  type Row = { source: string; languages: string[] };
  /** Whether دل, Persian, may be in izafat before a word of these rows, or with none, of these bases. */
  const before = (word: string, rows: Row[], bases?: string[][]): boolean | undefined => {
    const lex = {
      readings: (k: string) => (k === "دل" ? [{ source: "base", languages: ["persian"] }] : rows),
    } as unknown as Parameters<typeof mayBeInIzafat>[0];
    const words = [
      { surface: "دل", key: "دل", span: { start: 0, end: 2 } },
      { surface: word, key: word, span: { start: 3, end: 3 + word.length } },
    ] as unknown as LineResult["words"];
    return mayBeInIzafat(lex, { input: `دل ${word}`, words }, [undefined, bases])[0];
  };
  const plural = (...languages: string[]): Row[] => [{ source: "plural", languages }];

  test("R-CRW-012: a plural by its origin, unless it is made the Urdu way", () => {
    expect(before("رموز", plural("arabic"))).toBe(true);
    expect(before("آنگن", plural("sanskrit"))).toBe(false);
    // As for a word of its own, an origin no source gives may be Persian.
    expect(before("رموز", plural("unknown"))).toBe(true);
    expect(before("رموز", plural())).toBe(false);
    for (const w of ["علموں", "راہیں", "کرسیاں", "دعاؤں", "دعائیں", "افسانے"])
      expect([w, before(w, plural("arabic"))]).toEqual([w, false]);
    // A word of its own that ends so is no plural: شے.
    expect(before("شے", [{ source: "base", languages: ["arabic"] }])).toBe(true);
    expect(before("شے", [...plural("hindi"), { source: "base", languages: ["arabic"] }])).toBe(
      true,
    );
  });

  test("R-CRW-012: a derived word when every word it comes from passes", () => {
    expect(before("رسوائی", [], [["persian"]])).toBe(true);
    expect(before("رسوائی", [], [["persian"], ["arabic", "hindi"]])).toBe(true);
    expect(before("رسوائی", [], [["persian"], ["unknown"]])).toBe(true);
    expect(before("رسوائی", [], [["unknown", "hindi"]])).toBe(false);
    expect(before("رسوائی", [], [["persian"], ["hindi"]])).toBe(false);
    expect(before("رسوائی", [], [["persian"], []])).toBe(false);
    expect(before("رسوائی", [], [])).toBe(false);
    expect(before("رسوائی", [])).toBe(false);
    expect(before("رسوائیوں", [], [["persian"]])).toBe(false);
  });

  test("R-CRW-012: بے follows a noun whatever origin the lexicon gives it", () => {
    expect(before("بے", [{ source: "base", languages: ["sanskrit"] }])).toBe(true);
  });
});

describe("R-CRW-012: function words", () => {
  const may = (first: string, second: string): boolean | undefined =>
    mayBeInIzafat(
      { readings: () => [{ languages: ["persian"] }] } as unknown as Parameters<
        typeof mayBeInIzafat
      >[0],
      {
        input: `${first} ${second}`,
        words: [
          { surface: first, key: first, span: { start: 0, end: first.length } },
          {
            surface: second,
            key: second,
            span: { start: first.length + 1, end: first.length + 1 + second.length },
          },
        ] as unknown as LineResult["words"],
      },
    )[0];

  test("R-CRW-012: prepositions and conjunctions stand on neither side", () => {
    for (const w of ["کہ", "نہ", "بہ", "از", "بر", "اگر", "مگر", "لیکن", "بلکہ"])
      expect([w, may(w, "دل"), may("دل", w)]).toEqual([w, false, false]);
    for (const w of ["با", "تا", "یا", "تو"]) expect([w, may("دل", w)]).toEqual([w, false]);
  });

  test("R-CRW-012: postpositions of case stand on neither side", () => {
    for (const w of ["کی", "کے", "کو", "کا", "سے", "میں"])
      expect([w, may(w, "دل"), may("دل", w)]).toEqual([w, false, false]);
    // A reed too: Momin has نالۂ نے.
    expect(may("نالہ", "نے")).toBe(true);
  });

  test("R-CRW-012: ہر, بے and من follow one but take none; در and پر are nouns too", () => {
    for (const w of ["ہر", "چند", "بعض", "من"])
      expect([w, may(w, "دل"), may("دل", w)]).toEqual([w, false, true]);
    expect(may("دل", "بے")).toBe(true);
    for (const w of ["در", "پر", "علی"])
      expect([w, may(w, "دل"), may("دل", w)]).toEqual([w, true, true]);
  });
});

describe("R-CRW-012: the added edges", () => {
  const words = ["دل", "ناداں"].map((word) => ({
    word,
    readings: [{ code: "=", cost: 3, rules: [] }],
  })) as unknown as Parameters<typeof improvedLattice>[0];
  const cost = (edges: ReturnType<typeof improvedLattice>[number]) =>
    edges.filter((e) => e.rules.includes("R-CRW-012")).map((e) => e.cost);

  test("R-CRW-012: only where asked, never on the last word, on top of the reading's cost", () => {
    const off = improvedLattice(words);
    expect(off.flatMap(cost)).toEqual([]);
    const on = improvedLattice(words, undefined, [true, true]);
    expect(cost(on[0] ?? []).length).toBeGreaterThan(0);
    // The short zer, and the long one a licence dearer (R-CRW-010).
    expect(cost(on[0] ?? [])).toEqual([4, 5]);
    const dear = improvedLattice(words, { ...PROVISIONAL_COSTS, izafatImplied: 6 }, [true, true]);
    expect(cost(dear[0] ?? [])).toEqual([9, 10]);
    expect(cost(on[1] ?? [])).toEqual([]);
    // The plain reading stays, as it was.
    expect(on[0]?.filter((e) => !e.rules.includes("R-CRW-012"))).toEqual(off[0] ?? []);
  });

  test("R-CRW-012: as typed, the added edges are gone and the rest keep their places", () => {
    const on = improvedLattice(words, undefined, [true, true]);
    const { lattice, from } = asTyped(on);
    // From a plain boundary; what else is left follows an edge that is gone.
    const plain = (cols: typeof on) => cols.map((col) => col.filter((e) => e.from === 0));
    expect(plain(lattice)).toEqual(improvedLattice(words));
    expect(lattice.flat().some((e) => e.rules.includes("R-CRW-012"))).toBe(false);
    expect(from.map((col, i) => col.map((e) => on[i]?.[e]))).toEqual(lattice);
  });
});
