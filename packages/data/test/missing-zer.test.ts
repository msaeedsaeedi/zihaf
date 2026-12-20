// SPDX-License-Identifier: GPL-2.0-only
// R-ISL-050: the missing-zer hint, with the real lexicon and catalogue. The
// expected marks are those of the printed verse, written by hand; the last
// tests type each suggested text and scan it as any other.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type PoemResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readMetreLabels, readTable } from "../src/corpus/index.ts";
import { scoreZer, unmark, unmarkLine } from "../src/generated/zer.ts";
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
const labels = readMetreLabels(read("corpus", "pritchett-ghalib.tsv"));
const ghalib = [
  ...Map.groupBy(readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv"), (r) => r.poem),
].flatMap(([poem, rs]) => {
  const family = familyOf.get(labels.get(poem) ?? "");
  return family === undefined ? [] : [{ poem, family, lines: rs.map((r) => r.text) }];
});

/** Muhammad Husain Azad, "Hubb-e vatan", as a site gives it: no izafat marks. */
const AZAD = [
  "اے آفتاب حب وطن تو کدھر ہے آج",
  "تو ہے کدھر کہ کچھ نہیں آتا نظر ہے آج",
  "تجھ بن جہاں ہے آنکھوں میں اندھیر ہو رہا",
  "اور انتظام دل ہے زبر زیر ہو رہا",
];
const MUZARE = "muzare-musamman-akhrab-makfuf-mahzuf";
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const texts = (r: PoemResult) => r.missingZer?.lines.map((l) => l?.text ?? null) ?? null;

describe("R-ISL-050: the missing-zer hint", () => {
  test("R-ISL-050: names the word, and the line with its mark", () => {
    const r = engine.scanPoem(AZAD);
    expect(r.dominant?.metreId).toBe(MUZARE);
    expect(r.outliers).toEqual([0]);
    expect(r.missingZer).toEqual({
      metreId: MUZARE,
      family: r.dominant?.family ?? "",
      lines: [
        { words: [{ word: 2, spelling: "حبِ" }], text: "اے آفتاب حبِ وطن تو کدھر ہے آج" },
        null,
        null,
        null,
      ],
    });
  });

  test("R-ISL-050: held to a pinned metre; a lone line without one gets no hint", () => {
    const line = ["دل ناداں تجھے ہوا کیا ہے"];
    expect(engine.scanPoem(line).missingZer).toBeNull();
    expect(texts(engine.scanPoem(line, { metre: KHAFIF }))).toEqual(["دلِ ناداں تجھے ہوا کیا ہے"]);
    // A pin the mark does not help.
    expect(engine.scanPoem(line, { metre: MUZARE }).missingZer).toBeNull();
  });

  test("R-ISL-050, R-TOK-010: a ZWNJ typed at the word's end does not hide it, and is not in the spelling (#211)", () => {
    const ZWNJ = "\u200C";
    // The last has a zero-width joiner before it, which normalising removes (R-NRM-031).
    for (const end of [ZWNJ, ZWNJ + ZWNJ, `\u200D${ZWNJ}`]) {
      const r = engine.scanPoem([`دل${end} ناداں تجھے ہوا کیا ہے`], { metre: KHAFIF });
      expect(texts(r)).toEqual(["دلِ ناداں تجھے ہوا کیا ہے"]);
      expect(r.missingZer?.lines[0]?.words).toEqual([{ word: 0, spelling: "دلِ" }]);
    }
    // A silent ہ takes the hamza in its place (Ghalib).
    const heh = "سینہ شمشیر سے باہر ہے دم شمشیر کا";
    const pinned = { metre: "ramal-musamman-mahzuf" };
    const plain = texts(engine.scanPoem([heh], pinned));
    expect(plain?.[0]).toStartWith("سینۂ شمشیر");
    expect(texts(engine.scanPoem([heh.replace("سینہ", `سینہ${ZWNJ}`)], pinned))).toEqual(plain);
  });

  test("R-ISL-050: the mark a word takes: hamza on a silent ہ, else zer", () => {
    const first = ghalib.find((g) => g.lines[0]?.startsWith("نقش فریادی"));
    const bare = (first?.lines ?? []).map((l) => unmarkLine(l).text);
    const r = engine.scanPoem(bare);
    // Too few of its lines are left in the metre for R-POEM-010.
    expect(r.dominant).toBeNull();
    expect(r.missingZer?.metreId).toBe("ramal-musamman-mahzuf");
    const words = r.missingZer?.lines.flatMap((l) => l?.words.map((w) => w.spelling) ?? []);
    expect(words).toContain("سینۂ");
    expect(words).toContain("شوخیِ");
    expect(words).toContain("پیکرِ");
    // راہ ends in a sounded ہ, by its letters.
    expect(
      texts(engine.scanPoem(["راہ وفا میں دل کو گنوا کر چلے گئے"], { metre: MUZARE }))?.[0],
    ).toStartWith("راہِ وفا");
  });

  test("R-ISL-050: spaces and punctuation stay as typed", () => {
    const typed = "  اے آفتاب  حب وطن، تو کدھر ہے آج!";
    expect(texts(engine.scanPoem([typed, ...AZAD.slice(1)]))?.[0]).toBe(
      "  اے آفتاب  حبِ وطن، تو کدھر ہے آج!",
    );
  });

  test("R-ISL-050: no hint where a word does not take izafat, or a mark is typed", () => {
    const only = (text: string) => texts(engine.scanPoem([text, ...AZAD.slice(1)]))?.[0] ?? null;
    // Already marked, and in the metre.
    expect(only("اے آفتاب حبِ وطن تو کدھر ہے آج")).toBeNull();
    // جگہ and بات are Indic words, گھر too: same weights, no izafat.
    expect(only("اے آفتاب گھر وطن تو کدھر ہے آج")).toBeNull();
    // The و that joins two words, whatever the metre would like.
    const joined = engine.scanPoem(["معشوقی و بے حوصلگی طرفہ بلا ہے"], {
      metre: "hazaj-musamman-akhrab-makfuf-mahzuf",
    });
    expect(joined.missingZer?.lines[0]?.words.some((w) => w.word === 0) ?? false).toBe(false);
    // A word the lexicon does not have is of no known origin.
    expect(only("اے آفتاب ژپ وطن تو کدھر ہے آج")).toBeNull();
    // Prose.
    expect(only("میں کل بازار گیا تھا اور وہاں سے سبزی خریدی")).toBeNull();
  });

  /** The hints on every labelled ghazal with its marks off, by poem. */
  const hints = ghalib.map((g) => engine.scanPoem(g.lines.map((l) => unmarkLine(l).text)));
  /** The hint on the line with these words, in its ghazal. */
  const hintOn = (part: string) => {
    const r = hints.find((h) => h.lines.some((l) => l.input.includes(part)));
    const i = r?.lines.findIndex((l) => l.input.includes(part)) ?? -1;
    if (!r || i < 0) throw new Error(`no line with ${part}`);
    return { line: r.lines[i], hint: r.missingZer?.lines[i] ?? null };
  };

  test("R-ISL-050: no mark on a word of Indic origin, though the metre would take it", () => {
    const indic = new Set(["کر", "اک", "کسی", "بھی", "گئی", "کوئی", "ہوتی", "گھر", "بات"]);
    const named = hints.flatMap((r) =>
      (r.missingZer?.lines ?? []).flatMap((l, i) =>
        (l?.words ?? []).map((w) => r.lines[i]?.words[w.word]?.surface ?? ""),
      ),
    );
    expect(named.length).toBeGreaterThan(300);
    expect(named.filter((w) => indic.has(w))).toEqual([]);
    // حقِ ودیعتِ ناز as printed; unguarded, this line gets کرِ حق.
    expect(hintOn("نیم غمزہ ادا کر").hint?.words.map((w) => w.spelling)).toEqual(["حقِ"]);
  });

  test("R-ISL-050: the fewest marks that bring the line in", () => {
    // حیرت کدۂ شوخیِ ناز, as printed, has two; one brings it in.
    expect(hintOn("نے بہ حیرت کدہ").hint?.words.map((w) => w.spelling)).toEqual(["شوخیِ"]);
  });

  test("R-ISL-050: no hint that stands on an unlikely guess of a word (R-RNK-040)", () => {
    const { line, hint } = hintOn("ترانہ ھَل");
    expect(line?.words.some((w) => w.confidence === "model")).toBe(true);
    expect(hint).toBeNull();
  });

  test("R-ISL-050: at most two marks in a line", () => {
    for (const g of ghalib)
      for (const l of engine.scanPoem(g.lines.map((x) => unmarkLine(x).text)).missingZer?.lines ??
        [])
        if (l) expect(l.words.length === 1 || l.words.length === 2).toBe(true);
  }, 60_000);

  test("R-ISL-050: nothing for the parity profile, free verse, or lines not checked", () => {
    expect(engine.scanPoem(AZAD, { profile: "parity" }).missingZer).toBeNull();
    expect(engine.scanPoem([]).missingZer).toBeNull();
    expect(engine.scanPoem(["hello", "12", "ژپکوں"]).missingZer).toBeNull();
    const free = [
      "ہوئے نامور بے نشاں کیسے کیسے",
      "نکیلے سجیلے",
      "جواں کیسے کیسے نہ گل ہیں نہ غنچے",
      "نہ گل ہیں نہ غنچے نو بوٹے نہ پتے زمیں کھا",
      "وہاں ان کو گزرے",
      "قیامت کے فتنے کو کم دیکھتے",
      "ہیں تماشا نکیلے سجیلے",
    ];
    const r = engine.scanPoem(free);
    expect(r.free?.footId).toBe("fauulun");
    expect(r.missingZer).toBeNull();
  });

  test("R-ISL-050: no mark across punctuation; spaces of any kind are fine", () => {
    const hint = (text: string) => texts(engine.scanPoem([text], { metre: KHAFIF }));
    for (const stop of ["،", "۔", "!", " ، ", " -"])
      expect(hint(`دل${stop} ناداں تجھے ہوا کیا ہے`)).toBeNull();
    expect(hint("دل  ناداں تجھے ہوا کیا ہے")).toEqual(["دلِ  ناداں تجھے ہوا کیا ہے"]);
    expect(hint("دل \u200Fناداں تجھے ہوا کیا ہے")).toEqual(["دلِ \u200Fناداں تجھے ہوا کیا ہے"]);
  });

  test("R-ISL-050: an Arabic keyboard's ه takes the hamza too", () => {
    const first = ghalib.find((g) => g.lines.some((l) => l.includes("شمشیر سے باہر")));
    const bare = (first?.lines ?? []).map((l) =>
      unmarkLine(l).text.replaceAll("سینہ", "سین\u0647"),
    );
    expect(bare.join()).toContain("سین\u0647");
    expect(texts(engine.scanPoem(bare))?.find((l) => l?.includes("شمشیر سے"))).toStartWith("سینۂ");
  });

  test("R-ISL-050: a pin is the only metre tried, not its family (R-RNK-060)", () => {
    let seen = 0;
    const elsewhere: string[] = [];
    for (const g of ghalib.slice(0, 60))
      for (const m of metres.filter((x) => x.family === g.family)) {
        const r = engine.scanPoem(
          g.lines.map((l) => unmarkLine(l).text),
          { metre: m.id },
        );
        for (const l of r.missingZer?.lines ?? []) {
          if (!l) continue;
          seen++;
          if (engine.scanLine(l.text, { metre: m.id }).level !== "fits") elsewhere.push(l.text);
        }
      }
    expect(seen).toBeGreaterThan(100);
    expect(elsewhere).toEqual([]);
  }, 60_000);

  test("R-ISL-050: the readings the user chose are kept (FR-TAQ-06)", () => {
    // Every hint must still be there, or go, as the line typed with the marks says.
    let changed = 0;
    for (const g of ghalib.slice(0, 60)) {
      const lines = g.lines.map((l) => unmarkLine(l).text);
      const free = engine.scanPoem(lines);
      if (!free.dominant) continue;
      free.lines.forEach((l, line) =>
        l.words.forEach((w, word) => {
          if (w.readings.length < 2 || !free.missingZer?.lines[line]) return;
          const fix = { line, word, reading: w.readings.length - 1 };
          const r = engine.scanPoem(lines, {}, [fix]);
          const hint = r.missingZer?.lines[line];
          if (JSON.stringify(hint) !== JSON.stringify(free.missingZer.lines[line])) changed++;
          if (!hint || hint.words.some((x) => x.word === word)) return;
          const typed = engine.scanLine(hint.text, {}, [{ word, reading: fix.reading }]);
          expect(typed.matches.map((m) => m.family)).toContain(r.missingZer?.family ?? "");
        }),
      );
    }
    expect(changed).toBeGreaterThan(0);
  }, 60_000);

  test("R-ISL-050: no mark after a letter that takes none", () => {
    const last = hints.flatMap((r) =>
      (r.missingZer?.lines ?? []).flatMap((l, i) =>
        (l?.words ?? []).map((w) => r.lines[i]?.words[w.word]?.surface.at(-1) ?? ""),
      ),
    );
    expect(last.filter((c) => /[^\p{L}]|[اآوےںؤئۂۓ]/u.test(c))).toEqual([]);
  });

  test("R-ISL-050: the suggested text is in the metre when it is typed", () => {
    let hints = 0;
    const bad: string[] = [];
    for (const g of ghalib) {
      const r = engine.scanPoem(g.lines.map((l) => unmarkLine(l).text));
      for (const l of r.missingZer?.lines ?? []) {
        if (!l) continue;
        hints++;
        const typed = engine.scanLine(l.text);
        if (typed.level !== "fits" || !typed.matches.some((m) => m.family === r.missingZer?.family))
          bad.push(l.text);
      }
    }
    expect(bad).toEqual([]);
    expect(hints).toBeGreaterThan(300);
  }, 60_000);

  test("R-ISL-050: it changes no line, metre or outlier", () => {
    const typed = engine.scanPoem(AZAD);
    expect(typed.lines).toEqual(AZAD.map((l) => engine.scanLine(l)));
    expect(typed.lines[0]?.level).not.toBe("fits");
    expect(
      typed.lines.some((l) =>
        l.matches.some((m) => m.spans?.some((s) => s.rules.includes("R-ISL-050"))),
      ),
    ).toBe(false);
  });

  test("R-ISL-050: right far more often than wrong, on verse with its marks off", () => {
    const some = ghalib.slice(0, 60);
    const s = scoreZer(engine, some, [], "test");
    expect(s.hinted / s.off).toBeGreaterThan(0.75);
    expect(s.right / s.hinted).toBeGreaterThan(0.88);
    expect(s.lost).toBeGreaterThan(10);
    expect(s.lostRight / s.lost).toBeGreaterThan(0.75);
    expect(s.lostWrong).toBeLessThan(3);
    for (const m of s.mixed) expect(m.hinted / m.groups).toBeLessThan(0.15);
  }, 120_000);
});

describe("taking izafat marks off", () => {
  test("each way of writing it, and never the line's last word", () => {
    expect(["دلِ", "قطرۂ", "شوخئ", "شوخیٔ", "دل", "ئ", "ِ"].map(unmark)).toEqual([
      "دل",
      "قطرہ",
      "شوخی",
      "شوخی",
      null,
      null,
      null,
    ]);
    expect(unmarkLine("دلِ ناداں دلِ")).toEqual({ text: "دل ناداں دلِ", starts: [0] });
    expect(unmark("حبِ،")).toBe("حب،");
    expect(unmarkLine("اے  آفتابِ «حبِ وطن!")).toEqual({
      text: "اے  آفتاب «حب وطن!",
      starts: [4, 11],
    });
  });
});
