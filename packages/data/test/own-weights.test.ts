// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-070 on the real lexicon and catalogue: a weight the user gives a word
// is a reading of it, and the one kept. Checked against scans of other words
// that weigh so in the lexicon, not against the engine's own reading of it.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  ) as unknown,
});
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const codes = (r: { readonly diagnostics: readonly { readonly code: string }[] }): string[] =>
  r.diagnostics.map((d) => d.code);
const ids = (r: { readonly matches: readonly { readonly metreId: string }[] }): string[] =>
  r.matches.map((m) => m.metreId);

const verse = readTable(
  "differential",
  readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
  "differential.tsv",
)
  .map((r) => r.text)
  // The first lines, and every line with a typed zer: they are few.
  .filter((l, i) => i < 3000 || /\u0650\s/u.test(l));

// The line the maintainer reported (#242).
const REPORTED = "ہم غریبوں کی آن بان میں کیا";

// An unknown word in the place of تجھے (1 2) of a line in khafif.
const LINE = "دل ناداں ززکی ہوا کیا ہے";
const SOUND = "دل ناداں تجھے ہوا کیا ہے";

describe("R-LEX-070: a weight the user gives a word", () => {
  test("an unknown word with a weight is checked, and fits where a known word of that weight does", () => {
    expect(engine.scanLine(LINE).level).toBe("notChecked");
    const r = engine.scanLine(LINE, {}, [{ word: 2, weights: "-=" }]);
    expect(r.level).toBe("fits");
    expect(codes(r)).not.toContain("lex.unknown_word");
    expect(ids(r)).toEqual(ids(engine.scanLine(SOUND)));
    // ی may be read short, as in any word (R-WGT-020).
    expect(r.words[2]?.readings.at(-1)).toMatchObject({
      weights: "-x",
      source: "user",
      rules: ["R-LEX-070"],
      entryIds: [],
      cost: 0,
    });
  });

  test("a sound misra the lexicon breaks fits with the word's right weight (#242)", () => {
    const lines = [SOUND, "آخر اس درد کی دوا کیا ہے", REPORTED];
    const r = engine.scanPoem(lines, {}, [{ line: 2, word: 1, weights: "-==" }]);
    expect(r.dominant?.metreId).toBe(KHAFIF);
    expect(r.outliers).toEqual([]);
    expect(ids(r.lines[2] ?? { matches: [] })).toContain(KHAFIF);
    // The final long can be read short: the same weight fits both places.
    expect(r.lines[2]?.words[1]?.readings.at(-1)?.weights).toBe("-=x");
  });

  test("the weight replaces the lexicon's in every match, and a wrong one breaks the line", () => {
    const line = "دل ناداں قلم ہوا کیا ہے";
    const free = engine.scanLine(line);
    expect(ids(free)).toContain(KHAFIF);
    const own = engine.scanLine(line, {}, [{ word: 2, weights: "=-=" }]);
    const k = (own.words[2]?.readings.length ?? 0) - 1;
    expect(own.words[2]?.readings.slice(0, -1)).toEqual(free.words[2]?.readings ?? []);
    expect(own.words[2]?.readings[k]?.source).toBe("user");
    expect(ids(own)).not.toContain(KHAFIF);
    for (const m of own.matches) expect(m.path?.[2]).toBe(k);
  });

  test("a weight the word already has is that reading, not a second one", () => {
    const free = engine.scanLine(SOUND);
    const w = free.words.findIndex((x) => x.readings.length > 1);
    const reading = 1;
    const weights = free.words[w]?.readings[reading]?.weights ?? "";
    const r = engine.scanLine(SOUND, {}, [{ word: w, weights }]);
    expect(r.words).toEqual(free.words);
    expect(r).toEqual({
      ...engine.scanLine(SOUND, {}, [{ word: w, reading }]),
    });
  });

  test("the rules between words apply to it as to a known word of that weight, in real verse", () => {
    // Each word of three letters or more that has one weight, ends in a consonant
    // and does not begin with an alif (R-CRW-030 joins one to the word before) gives way to a word the lexicon does not have, its marks kept.
    const given = { impliedIzafat: false };
    const seen = new Set<string>();
    let same = 0;
    for (const line of verse) {
      const a = engine.scanLine(line, given);
      if (a.matches.length === 0) continue;
      for (const [word, w] of a.words.entries()) {
        const [r, another] = w.readings;
        if (!r || another || r.rules.length > 0) continue;
        if (!/^[^اآوؤیےہں]{3,}$/u.test(w.key)) continue;
        const mark = /\p{M}*$/u.exec(w.surface)?.[0] ?? "";
        const other = `${line.slice(0, w.span.start)}ززک${mark}${line.slice(w.span.end)}`;
        const b = engine.scanLine(other, given, [{ word, weights: r.weights }]);
        const of = (x: typeof a): unknown => x.matches.map((m) => [m.metreId, m.weights, m.cost]);
        expect([line, of(b)]).toEqual([line, of(a)]);
        for (const m of b.matches) for (const id of m.spans?.[word]?.rules ?? []) seen.add(id);
        same++;
      }
    }
    expect(same).toBeGreaterThan(100);
    for (const id of ["R-CRW-010", "R-CRW-020", "R-CRW-030"]) expect([...seen]).toContain(id);
  });

  test("a two-letter word with a typed zer takes the user's weight, not the fixed one", () => {
    const line = "دلِ ناداں تجھے ہوا کیا ہے";
    // 1 with izafat is one syllable: the line is a syllable short of khafif.
    expect(ids(engine.scanLine(line))).toContain(KHAFIF);
    expect(ids(engine.scanLine(line, {}, [{ word: 0, weights: "-" }]))).not.toContain(KHAFIF);
    // 1 2 with izafat is 1 1 2: one more than دلِ has.
    const r = engine.scanLine(line, {}, [{ word: 0, weights: "-=" }]);
    expect(ids(r)).not.toContain(KHAFIF);
  });

  test("a fix that is ignored leaves the poem's weight for the word in place", () => {
    const own = { ownWords: [{ word: "ززکی", weights: "-=" }] };
    const want = engine.scanLine(LINE, own);
    expect(ids(want)).toContain(KHAFIF);
    for (const bad of [
      { word: 2, weights: "12" },
      { word: 2, reading: 9 },
    ])
      expect(ids(engine.scanLine(LINE, own, [bad]))).toEqual(ids(want));
  });

  test("a weight for the poem reaches the word in every line, and a line's own wins", () => {
    const lines = [LINE, "آخر اس درد کی دوا کیا ہے", "دل ناداں ززکی ہوا کیا ہے"];
    const all = engine.scanPoem(lines, { ownWords: [{ word: "ززکی", weights: "-=" }] });
    expect(all.lines.map((l) => l.level)).toEqual(["fits", "fits", "fits"]);
    expect(all.dominant?.metreId).toBe(KHAFIF);
    // Marks are no part of the word.
    const marked = engine.scanPoem(lines, { ownWords: [{ word: "زَزکی", weights: "-=" }] });
    expect(marked.lines).toEqual(all.lines);
    const one = engine.scanPoem(lines, { ownWords: [{ word: "ززکی", weights: "-=" }] }, [
      { line: 2, word: 2, weights: "===" },
    ]);
    expect(one.lines[0]).toEqual(all.lines[0] as never);
    expect(ids(one.lines[2] ?? { matches: [] })).not.toContain(KHAFIF);
  });

  test("a guessed word with the user's weight is no guess (R-RNK-040)", () => {
    // Without the model a word cut in two stands for a guess; the level must not be hedged.
    const poem = engine.scanPoem([LINE, LINE.replace("ہوا", "دوا")], {
      ownWords: [{ word: "ززکی", weights: "-=" }],
    });
    for (const l of poem.lines) expect(l.level).toBe("fits");
  });

  test("islah diagnoses the line with the user's weight and offers no other spelling", () => {
    const lines = [SOUND, "آخر اس درد کی دوا کیا ہے", LINE];
    const r = engine.islah(lines, 2, {}, [{ line: 2, word: 2, weights: "==" }]);
    // دنیا weighs 2 2 in the lexicon.
    const known = engine.islah([...lines.slice(0, 2), SOUND.replace("تجھے", "دنیا")], 2);
    const of = (x: typeof r): unknown =>
      x.candidates[0]?.deviations.map((d) => [d.word, d.syllable, d.operation, d.expected]);
    expect(r.candidates[0]?.metreId).toBe(KHAFIF);
    expect(of(r)).toEqual(of(known));
    expect(r.candidates[0]?.deviations.find((d) => d.word === 2)?.rules).toContain("R-LEX-070");
    expect(r.closeWords).toEqual([]);
  });

  test("a bad weight is an error and is ignored", () => {
    const free = engine.scanLine(SOUND);
    for (const bad of [
      { word: 0, weights: "" },
      { word: 0, weights: "2" },
      { word: 0, weights: "=".repeat(13) },
      { word: 99, weights: "=" },
      { word: -1, weights: "=" },
    ]) {
      const r = engine.scanLine(SOUND, {}, [bad]);
      expect(r.diagnostics.find((d) => d.code === "inp.bad_weights")?.severity).toBe("error");
      expect(r.matches).toEqual(free.matches);
      expect(r.words).toEqual(free.words);
    }
    const twice = engine.scanLine(SOUND, {}, [
      { word: 2, weights: "-=" },
      { word: 2, weights: "===" },
    ]);
    expect(codes(twice)).toContain("inp.fixed_twice");
    expect(ids(twice)).toContain(KHAFIF);
  });

  test("a poem's weight for a word no line has says nothing: it waits for the word", () => {
    const r = engine.scanLine(SOUND, { ownWords: [{ word: "ززکی", weights: "-=" }] });
    expect({ ...r, versions: null }).toEqual({ ...engine.scanLine(SOUND), versions: null });
  });

  test("weights for a poem's words are checked before the scan", () => {
    for (const ownWords of [
      [{ word: "دل", weights: "" }],
      [{ word: "دل", weights: "12" }],
      [{ word: "", weights: "=" }],
      [
        { word: "دل", weights: "=" },
        { word: "دِل", weights: "-" },
      ],
      Array.from({ length: 51 }, (_, i) => ({ word: `دل${"ا".repeat(i)}`, weights: "=" })),
    ])
      expect(() => engine.scanLine(SOUND, { ownWords })).toThrow(RangeError);
  });

  test("the parity profile weighs as the 2015 engine did: a weight is refused", () => {
    const r = engine.scanLine(SOUND, { profile: "parity" }, [{ word: 0, weights: "-" }]);
    expect(codes(r)).toContain("inp.own_weights_parity");
    expect(r.matches).toEqual(engine.scanLine(SOUND, { profile: "parity" }).matches);
    expect(() =>
      engine.scanLine(SOUND, { profile: "parity", ownWords: [{ word: "دل", weights: "-" }] }),
    ).toThrow(RangeError);
  });

  test("the configuration hash is as before without own weights, and tells them apart", () => {
    const hash = (o: Parameters<Engine["scanLine"]>[1]): string =>
      engine.scanLine("دل", o).versions.config;
    // Of the default configuration, with typedMarks (R-LEX-010) and lex.unvowelled in it.
    expect(hash({})).toBe("1e527c0c2f8b43");
    expect(hash({ ownWords: [] })).toBe(hash({}));
    const a = hash({ ownWords: [{ word: "دل", weights: "=" }] });
    expect(a).not.toBe(hash({}));
    expect(hash({ ownWords: [{ word: "دل", weights: "-" }] })).not.toBe(a);
    // The order the words are given in is no difference.
    const two = [
      { word: "دل", weights: "=" },
      { word: "جاں", weights: "=" },
    ];
    expect(hash({ ownWords: two })).toBe(hash({ ownWords: two.toReversed() }));
  });

  test("the operations pass both on", () => {
    const lines = [LINE, SOUND];
    const ownWords = [{ word: "ززکی", weights: "-=" }];
    const fixed = [{ line: 0, word: 2, weights: "===" }];
    expect(OPERATIONS.scanPoem.run(engine, { lines, ownWords, fixed })).toEqual(
      engine.scanPoem(lines, { ownWords }, fixed),
    );
    expect(OPERATIONS.islah.run(engine, { lines, focus: 0, ownWords, fixed })).toEqual(
      engine.islah(lines, 0, { ownWords }, fixed),
    );
  });
});
