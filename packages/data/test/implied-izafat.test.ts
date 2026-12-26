// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-012: an izafat with no mark typed, with the real lexicon and
// catalogue. What is expected comes from print: the weights of Bahr-ul-Fasahat
// (golden-pilot.tsv) and the izafat marks of Ghalib's text, taken off for the scan.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type EngineConfig, type LineResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readGolden, readMetreLabels, readTable } from "../src/corpus/index.ts";
import { acc09, fromLineResult, summary } from "../src/eval/index.ts";
import { unmark, unmarkLine } from "../src/generated/izafat.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const metres = readMetres(read("catalogue", "metres.tsv"));
const readings = keyReadings(rows);
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  // With the guesser, as on the site: R-G2P-001.
  g2p: trainG2p(trainingWords(readings)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
  ) as unknown,
});
const familyOf = new Map(metres.map((m) => [m.id, m.family]));
const patterns = new Map(metres.map((m) => [m.id, m.pattern]));
const labels = readMetreLabels(read("corpus", "pritchett-ghalib.tsv"));
const ghalib = [
  ...Map.groupBy(readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv"), (r) => r.poem),
].flatMap(([poem, rs]) => {
  const family = familyOf.get(labels.get(poem) ?? "");
  return family === undefined ? [] : [{ poem, family, lines: rs.map((r) => r.text) }];
});

const MUZARE = "muzare-musamman-akhrab-makfuf-mahzuf";
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const OFF: Partial<EngineConfig> = { impliedIzafat: false };
/** The izafats supplied in the line's match of a metre's family, as it would be written. */
const suppliedIn = (r: LineResult, family: string | undefined) =>
  r.matches.find((m) => m.family === family)?.impliedIzafat ?? null;
/** Every spelling supplied in any match of the line. */
const spellings = (r: LineResult): string[] =>
  r.matches.flatMap((m) => m.impliedIzafat?.words.map((w) => w.spelling) ?? []);

describe("R-CRW-012: the izafat is read though it is not typed", () => {
  const golden = readGolden(read("corpus", "golden-pilot.tsv"), "golden-pilot.tsv");
  // فکر جور, دامن یار, قابل تعزیر, دل مضطر: the book splits each with its izafat.
  test.each(["bf:03a", "bf:05b", "bf:09b", "bf:10a"])(
    "R-CRW-012: %s has the book's weights, and not without the rule",
    (id) => {
      const row = golden.find((r) => r.id === id);
      if (!row) throw new Error(id);
      const truth = [{ id, unit: id, metre: row.metre, weights: row.weights.split(" ") }];
      const right = (overrides?: Partial<EngineConfig>): number =>
        summary(acc09(truth, [fromLineResult(id, engine.scanLine(row.text, overrides), patterns)]))
          .correct;
      expect(right()).toBe(1);
      expect(right(OFF)).toBe(0);
    },
  );

  test("R-CRW-012: دل ناداں (B13) fits, and the match names the word and its spelling", () => {
    const line = "دل ناداں تجھے ہوا کیا ہے";
    const r = engine.scanLine(line);
    expect(r.level).toBe("fits");
    const m = r.matches.find((x) => x.metreId === KHAFIF);
    expect(m?.impliedIzafat).toEqual({
      words: [{ word: 0, spelling: "دلِ" }],
      text: "دلِ ناداں تجھے ہوا کیا ہے",
    });
    expect(m?.spans?.[0]?.rules).toContain("R-CRW-012");
    // The same weights as with the zer typed, which costs nothing (R-CRW-010).
    const typed = engine
      .scanLine("دلِ ناداں تجھے ہوا کیا ہے")
      .matches.find((x) => x.metreId === KHAFIF);
    expect(m?.weights).toBe(typed?.weights ?? null);
    expect(typed?.impliedIzafat).toBeNull();
    expect((m?.cost ?? 0) - (typed?.cost ?? 0)).toBe(engine.config.costs.licence.izafatImplied);
  });

  test("R-CRW-012: the plain readings stay: no match is lost and none costs more", () => {
    let more = 0;
    for (const { lines } of ghalib.slice(0, 40))
      for (const text of lines) {
        const on = engine.scanLine(text);
        const off = engine.scanLine(text, OFF);
        for (const m of off.matches) {
          const same = on.matches.find((x) => x.metreId === m.metreId);
          expect([text, m.metreId, same !== undefined]).toEqual([text, m.metreId, true]);
          expect(same?.cost ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(m.cost);
        }
        if (on.matches.length > off.matches.length) more++;
      }
    // The comparison is of two different scans.
    expect(more).toBeGreaterThan(0);
  });

  test("R-CRW-012: hamza on a silent ہ, zer on a sounded one", () => {
    const heh = engine.scanLine("سینہ شمشیر سے باہر ہے دم شمشیر کا", {
      metre: "ramal-musamman-mahzuf",
    });
    expect(spellings(heh)).toContain("سینۂ");
    const rah = engine.scanLine("راہ وفا میں دل کو گنوا کر چلے گئے", { metre: MUZARE });
    expect(rah.matches[0]?.impliedIzafat?.text).toStartWith("راہِ وفا");
  });

  test("R-CRW-012, R-TOK-010: a ZWNJ at the word's end does not hide it (#211); other text stays", () => {
    const r = engine.scanLine("  دل\u200C ناداں  تجھے ہوا کیا ہے!", { metre: KHAFIF });
    expect(r.matches[0]?.impliedIzafat?.text).toBe("  دلِ ناداں  تجھے ہوا کیا ہے!");
  });
});

describe("R-CRW-012: a form has the origin of the word it is made from", () => {
  // Jawab-e-Shikwa, as typed on Rekhta, without its marks.
  const RAMAL = "ramal-musamman-makhbun-mahzuf-maqtu";
  test.each([
    ["عالم کیف ہے دانائے رموز کم ہے", "عالمِ کیف ہے دانائے رموزِ کم ہے"],
    ["امتی باعث رسوائی پیغمبر ہیں", "امتی باعثِ رسوائیِ پیغمبر ہیں"],
    ["یہ ضروری ہے حجاب رخ لیلا نہ رہے", "یہ ضروری ہے حجابِ رخِ لیلا نہ رہے"],
    ["گل بر انداز ہے خون شہدا کی لالی", "گل بر انداز ہے خونِ شہدا کی لالی"],
  ])("R-CRW-012: %s", (typed, marked) => {
    const r = engine.scanLine(typed, { metre: RAMAL });
    expect(r.level).toBe("fits");
    expect(r.matches[0]?.impliedIzafat?.text).toBe(marked);
    expect(engine.scanLine(typed, { ...OFF, metre: RAMAL }).level).not.toBe("fits");
  });

  // As Bahr-ul-Fasahat splits it (p. 221): دستے | جنو سے.
  test("R-CRW-012: a plural spelt like جنوں does not hide جنون, so دستِ جنوں has its izafat", () => {
    const row = readGolden(read("corpus", "golden.tsv"), "golden.tsv").find(
      (r) => r.id === "bf:12a",
    );
    if (!row) throw new Error("bf:12a");
    const truth = [
      { id: row.id, unit: "bf:12", metre: row.metre, weights: row.weights.split(" ") },
    ];
    const right = (overrides?: Partial<EngineConfig>): number =>
      summary(
        acc09(truth, [fromLineResult(row.id, engine.scanLine(row.text, overrides), patterns)]),
      ).correct;
    expect([right(), right(OFF)]).toEqual([1, 0]);
    // Atish (1682), in the metre of its ghazal.
    const line = engine.scanLine("جوش جنوں مرے لیے تخت رواں ہوا");
    expect(suppliedIn(line, MUZARE)?.words.map((w) => w.spelling)).toContain("جوشِ");
  });

  // آئیں is of آنا here, but is spelt like آئین: the plain reading comes first (Known errors).
  test("R-CRW-012: a verb spelt like a noun in ں is read plain first; دیں, faith, has its izafat", () => {
    const verb = engine.scanLine("دل آئیں گے ہم کو تو یاد کرو");
    expect(verb.level).toBe("fits");
    expect(verb.matches[0]?.impliedIzafat).toBeNull();
    // Dagh (11846), غارت گرِ دیں.
    const noun = engine.scanLine("کون کہتا ہے یہ غارت گر دیں اچھے ہیں");
    expect(noun.matches[0]?.impliedIzafat?.words.map((w) => w.spelling)).toEqual(["گرِ"]);
  });

  test("R-CRW-012: a plural made the Urdu way whose ن spelling is no word still follows none", () => {
    for (const next of ["کتابوں", "لڑکیوں"])
      expect(spellings(engine.scanLine(`دل ${next} کو یاد کرتا ہے`))).not.toContain("دلِ");
  });

  test("R-CRW-012: بے follows a noun, جذبۂ بے اختیار, and takes none itself", () => {
    const r = engine.scanLine("جذبہ بے اختیار شوق دیکھا چاہیے", { metre: "ramal-musamman-mahzuf" });
    expect(r.matches[0]?.impliedIzafat?.text).toBe("جذبۂ بے اختیارِ شوق دیکھا چاہیے");
  });

  // Platts p. 372, P جام, a cup; p. 163, A بلا, affliction. The 2015 rows are other,
  // Indic words spelt alike (#285, #267). Steingass p. 1130, langī, lameness; the metre is
  // that of the split printed in Bahr-ul-Fasahat p. 278, عذرے لن (bf:26d, #290).
  test.each([
    [
      "چھلک جاتا ہے جام عمر اپنا وائے ناکامی",
      "hazaj-musamman-salim",
      "چھلک جاتا ہے جامِ عمر اپنا وائے ناکامی",
    ],
    ["بناویں گے شہروں میں دشت بلا", "mutaqarib-musamman-mahzuf", "بناویں گے شہروں میں دشتِ بلا"],
    [
      "اب اپنے قلم کو بھی ہے عذر لنگی",
      "rubai-hazaj-musamman-akhrab-maqbuz-abtar",
      "اب اپنے قلم کو بھی ہے عذرِ لنگی",
    ],
  ])("R-CRW-012: a Persian or Arabic word spelt like an Indic one, %s", (typed, metre, marked) => {
    const r = engine.scanLine(typed, { metre });
    expect(r.level).toBe("fits");
    expect(r.matches[0]?.impliedIzafat?.text).toBe(marked);
  });

  // The misras without the radif جام شراب hold no جام, and show the metre by themselves.
  // That is the engine's own reading of them: no published label for the ghazal was found.
  test("R-CRW-012, R-POEM-010: Dagh's ghazal in جام شراب has the metre of its other misras (#285)", () => {
    const poem = readTable("differential", read("corpus", "differential.tsv"), "differential.tsv")
      .filter((r) => r.poem === "dagh:11919")
      .map((r) => r.text);
    const others = poem.filter((l) => !l.endsWith("جام شراب"));
    expect([poem.length, others.length]).toEqual([14, 6]);
    const family = engine.scanPoem(others).dominant?.family;
    expect(family).toBe(familyOf.get("ramal-musamman-salim-makhbun-mahzuf") ?? "");
    const whole = engine.scanPoem(poem);
    expect(whole.dominant?.family).toBe(family ?? "");
    // مست و سرشار کو سرشار سنبھالے کیا خاک too, with سنبھالے read from its verb (R-LEX-001).
    expect(whole.outliers).toEqual([]);
  });

  // علم and راہ are Arabic and Persian, and their plurals here Urdu; آنگن is of a Sanskrit base.
  test.each(["علموں", "راہیں", "آنگن"])("R-CRW-012: not before the plural %s", (w) => {
    const typed = engine.scanLine(`دلِ ${w} تجھے ہوا کیا ہے`);
    // With the mark typed it is the poem's metre, so only the rule keeps it out.
    expect(typed.matches.some((m) => m.metreId === KHAFIF)).toBe(true);
    const bare = engine.scanLine(`دل ${w} تجھے ہوا کیا ہے`);
    expect(spellings(bare)).not.toContain("دلِ");
  });
});

describe("R-CRW-012: where it is not read", () => {
  const AZAD = "اے آفتاب حب وطن تو کدھر ہے آج";
  const swapped = (from: string, to: string) => spellings(engine.scanLine(AZAD.replace(from, to)));

  test("R-CRW-012: the line these are made from does have one", () => {
    expect(spellings(engine.scanLine(AZAD))).toContain("حبِ");
  });

  test("R-CRW-012: with the switch off, in the parity profile, or with the mark typed", () => {
    expect(spellings(engine.scanLine(AZAD, OFF))).toEqual([]);
    expect(spellings(engine.scanLine(AZAD, { profile: "parity" }))).toEqual([]);
    expect(swapped("حب", "حبِ")).not.toContain("حبِ");
  });

  test("R-CRW-012: an Indic word, an unknown word, or a mark of punctuation between", () => {
    expect(swapped("حب", "گھر")).not.toContain("گھرِ");
    expect(swapped("حب", "ژپ")).not.toContain("ژپِ");
    expect(swapped("حب وطن", "حب، وطن")).not.toContain("حبِ");
  });

  test("R-CRW-012: the و that joins two words is no izafat, nor is the last word in one", () => {
    const r = engine.scanLine("معشوقی و بے حوصلگی طرفہ بلا ہے");
    expect(spellings(r)).not.toContain("معشوقیِ");
    for (const { lines } of ghalib)
      for (const l of lines) {
        const s = engine.scanLine(l);
        for (const m of s.matches)
          for (const w of m.impliedIzafat?.words ?? [])
            expect(w.word).toBeLessThan(s.words.length - 1);
      }
  }, 30_000);

  // Platts' grammar, §§155, 244-247. Checked over every labelled ghazal, so on real neighbours.
  const bare = ghalib.flatMap((g) =>
    g.lines.map((l) => ({ family: g.family, typed: l, off: unmarkLine(l) })),
  );
  const scans = bare.map((b) => engine.scanLine(b.off.text));
  const pairs = scans.flatMap((r) =>
    r.matches.flatMap(
      (m) =>
        m.impliedIzafat?.words.map(
          (w) => [r.words[w.word]?.key ?? "", r.words[w.word + 1]?.key ?? ""] as const,
        ) ?? [],
    ),
  );

  test("R-CRW-012: no function word takes one, and none but an adjective follows one", () => {
    expect(pairs.length).toBeGreaterThan(500);
    const takes = new Set(pairs.map(([a]) => a));
    const follows = new Set(pairs.map(([, b]) => b));
    for (const w of ["کہ", "نہ", "بہ", "از", "ہر", "اگر", "مگر", "لیکن", "خواہ"])
      expect([w, takes.has(w)]).toEqual([w, false]);
    for (const w of ["کہ", "نہ", "بہ", "از", "اگر", "مگر", "لیکن", "تا", "یا", "تو"])
      expect([w, follows.has(w)]).toEqual([w, false]);
    // دلِ ہر, صدمۂ یک; در and پر are nouns too: درِ یار, پرِ پروانہ.
    expect(follows.has("ہر")).toBe(true);
    expect(takes.has("در")).toBe(true);
    expect(takes.has("پر")).toBe(true);
  });

  test("R-CRW-012: at most three in a line, and lines do need three", () => {
    const n = scans.flatMap((r) => r.matches.map((m) => m.impliedIzafat?.words.length ?? 0));
    expect(Math.max(...n)).toBe(3);
  });

  // Ghalib 29:12 as printed, its three marks taken off.
  test("R-CRW-012: a chain of three is read, as printed", () => {
    const r = engine.scanLine("حباب موجہ رفتار ہے نقش قدم میرا");
    expect(suppliedIn(r, "hazaj-musamman-salim")?.text).toBe("حبابِ موجۂ رفتار ہے نقشِ قدم میرا");
  });

  // The same line with the marks typed one at a time, in any order.
  test("R-CRW-012: a hamza typed on the next word hides no izafat before it", () => {
    const line = "حباب موجۂ رفتار ہے نقش قدم میرا";
    expect(suppliedIn(engine.scanLine(line), "hazaj-musamman-salim")?.text).toBe(
      "حبابِ موجۂ رفتار ہے نقشِ قدم میرا",
    );
    // As with the hamza not typed, for every pair in which it is supplied too.
    let seen = 0;
    for (const [i, r] of scans.entries())
      for (const m of r.matches.slice(0, 1)) {
        const words = m.impliedIzafat?.words ?? [];
        const heh = words.find((w) => w.spelling.endsWith("ۂ"));
        if (!heh || !words.some((w) => w.word === heh.word - 1)) continue;
        const { start, end } = r.words[heh.word]?.span ?? { start: 0, end: 0 };
        const typed = r.input.slice(0, start) + heh.spelling + r.input.slice(end);
        const got = engine.scanLine(typed).matches.find((x) => x.metreId === m.metreId);
        expect([i, typed, got?.impliedIzafat?.words]).toEqual([
          i,
          typed,
          words.filter((w) => w.word !== heh.word),
        ]);
        seen++;
      }
    expect(seen).toBeGreaterThan(0);
  });

  test("R-CRW-012: most unmarked lines come back to their metre, on words that had a mark", () => {
    const inMetre = (rs: readonly LineResult[]): number =>
      rs.filter((r, i) => r.matches[0]?.family === bare[i]?.family).length / rs.length;
    const without = inMetre(bare.map((b) => engine.scanLine(b.off.text, OFF)));
    expect(without).toBeLessThan(0.65);
    expect(inMetre(scans)).toBeGreaterThan(0.8);
    let named = 0;
    let marked = 0;
    scans.forEach((r, i) => {
      for (const { word } of suppliedIn(r, bare[i]?.family)?.words ?? []) {
        named++;
        if (bare[i]?.off.starts.includes(r.words[word]?.span.start ?? -1)) marked++;
      }
    });
    expect(marked / named).toBeGreaterThan(0.85);
  });
});

describe("R-CRW-012: in a poem", () => {
  const AZAD = [
    "اے آفتاب حب وطن تو کدھر ہے آج",
    "تو ہے کدھر کہ کچھ نہیں آتا نظر ہے آج",
    "تجھ بن جہاں ہے آنکھوں میں اندھیر ہو رہا",
    "اور انتظام دل ہے زبر زیر ہو رہا",
  ];

  test("R-CRW-012: a line with an unmarked izafat is in the poem's metre, and says so", () => {
    const r = engine.scanPoem(AZAD);
    expect(r.dominant?.metreId).toBe(MUZARE);
    expect(r.outliers).toEqual([]);
    expect(suppliedIn(r.lines[0] as LineResult, r.dominant?.family)?.text).toBe(
      "اے آفتاب حبِ وطن تو کدھر ہے آج",
    );
    expect(engine.scanPoem(AZAD, OFF).outliers).toEqual([0]);
  });

  test("R-CRW-012: typed as suggested, the line has the same metre and lacks nothing", () => {
    let seen = 0;
    for (const { family, lines } of ghalib)
      for (const l of lines) {
        const s = suppliedIn(engine.scanLine(unmarkLine(l).text), family);
        if (!s) continue;
        seen++;
        const typed = engine.scanLine(s.text);
        expect([s.text, typed.matches.some((m) => m.family === family)]).toEqual([s.text, true]);
        expect(suppliedIn(typed, family)).toBeNull();
      }
    expect(seen).toBeGreaterThan(400);
  }, 30_000);

  test("R-CRW-012: islah has a metre the scan fits as the scan has it, and any other as typed", () => {
    const line = "دل ناداں تجھے ہوا کیا ہے";
    const r = engine.islah([line], 0, { metre: KHAFIF });
    expect(r.candidates[0]?.edits).toBe(0);
    expect(r.candidates[0]?.impliedIzafat?.text).toBe("دلِ ناداں تجھے ہوا کیا ہے");
    const all = engine.islah([line], 0).candidates;
    const fits = new Set(engine.scanLine(line).matches.map((m) => m.metreId));
    const others = all.filter((c) => !fits.has(c.metreId));
    expect(others.length).toBeGreaterThan(0);
    expect(others.every((c) => c.impliedIzafat === null && c.edits > 0)).toBe(true);
    const off = engine.islah([line], 0, OFF).candidates;
    for (const c of others) {
      const same = off.find((x) => x.metreId === c.metreId);
      if (same) expect(c).toEqual(same);
    }
  });

  test("R-CRW-012, R-ISL-010: islah leaves out no metre the scan fits with one", () => {
    // Its cheapest reading as typed or with more izafats can fill the list first.
    const long = "جلوہ گل نے کیا تھا واں چراغاں آب جو";
    const bare = ghalib.flatMap((p) => p.lines.map((l) => unmarkLine(l).text));
    let seen = 0;
    for (const line of [long, ...bare.filter((_, i) => i % 20 === 0)]) {
      const matches = engine.scanLine(line).matches.slice(0, 10);
      const supplied = matches.filter((m) => m.impliedIzafat !== null);
      if (supplied.length === 0) continue;
      const got = engine.islah([line], 0).candidates;
      for (const m of supplied) {
        const c = got.find((x) => x.metreId === m.metreId);
        expect([line, m.metreId, c?.cost, c?.edits, c?.impliedIzafat]).toEqual([
          line,
          m.metreId,
          m.cost,
          0,
          m.impliedIzafat,
        ]);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(50);
  }, 30_000);

  test("R-CRW-012: no Hindi or zamzama metre is read with one, and none is lost by it", () => {
    let hindi = 0;
    for (const { lines } of ghalib)
      for (const l of lines) {
        const bare = unmarkLine(l).text;
        const of = (r: LineResult) =>
          r.matches
            .filter((m) => /^(hindi|zamzama)-/.test(m.metreId))
            .map((m) => [m.metreId, m.cost, m.impliedIzafat]);
        const on = of(engine.scanLine(bare));
        hindi += on.length;
        expect(on).toEqual(of(engine.scanLine(bare, OFF)));
      }
    expect(hindi).toBeGreaterThan(100);
  }, 30_000);
});

describe("taking the marks off a line", () => {
  test("unmark: a zer, a hamza above, ۂ and ئ at the end, before punctuation too", () => {
    expect(["دلِ", "شوخیٔ،", "سینۂ", "شوخئ", "دل", "کِس"].map(unmark)).toEqual([
      "دل",
      "شوخی،",
      "سینہ",
      "شوخی",
      null,
      null,
    ]);
  });
});
