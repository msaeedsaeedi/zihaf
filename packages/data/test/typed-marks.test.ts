// SPDX-License-Identifier: GPL-2.0-only
// R-LEX-010 and R-NRM-041 (WP-ENG-16, #110): a mark typed inside a word
// removes the readings it contradicts, and only ever removes. On the
// committed lexicon, against its rows as they are written there.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, DEFAULT_CONFIG } from "@zihaf/engine";
import { resolveConfig } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/index.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const file = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(file("catalogue", "metres.tsv")),
      readFeet(file("catalogue", "feet.tsv")),
    ),
  ),
);
const lexicon = encodeLexicon(keyReadings(await readLexicon(join(ROOT, "data", "lexicon")))).bytes;
const engine = createEngine({ lexicon, catalogue });

const word = (text: string, typedMarks = true) => {
  const r = engine.scanLine(text, { typedMarks });
  const w = r.words[0];
  if (!w) throw new Error(`no word in ${text}`);
  return { ...w, notes: r.diagnostics.filter((d) => d.code === "lex.mark_unfit") };
};
const weights = (text: string): string[] => word(text).readings.map((r) => r.weights);

describe("R-LEX-010: a typed mark removes the readings it contradicts", () => {
  test("another vowel on the letter, or a vowel where the lexicon has a jazm", () => {
    expect(weights("علم").sort()).toEqual(["-=", "=-"]);
    expect(weights("عِلم")).toEqual(["=-"]);
    expect(weights("عَلَم")).toEqual(["-="]);
    expect(weights("سِحر")).toEqual(["=-"]);
    expect(weights("مَقدم")).toEqual(["=="]);
  });

  test("rows of one weight are told apart too: the reading is then of the word typed", () => {
    expect(word("عالم").readings[0]?.syllables).toEqual(["عا", "لم"]);
    for (const [typed, last] of [
      ["عالِم", "لِم"],
      ["عالَم", "لَم"],
    ] as const) {
      const [r, ...more] = word(typed).readings;
      expect([r?.syllables, more]).toEqual([["عا", last], []]);
      expect(r?.entryIds.length).toBeLessThan(word("عالم").readings[0]?.entryIds.length ?? 0);
    }
  });

  test("مِلک: the reading of milk is left, not mulk or malik", () => {
    const ids = word("مِلک").readings.flatMap((r) => r.entryIds);
    // m:50140 and m:50141 are مِلْک; m:50134 is مُلْک; the rest are مَلَک and مَلِک.
    expect(ids).toEqual(["m:50140", "m:50141"]);
  });

  test("a shadda contradicts a letter the row has once, and agrees with a doubled one", () => {
    expect(weights("رسا").sort()).toEqual(["-=", "-x", "=="]);
    expect(weights("رسّا")).toEqual(["=="]);
    expect(weights("محبّت")).toEqual(weights("محبت"));
    expect(word("محبّت").notes).toEqual([]);
  });

  test("R-WGT-070: verse's undoubled reading is a row, never added for a typed shadda", () => {
    expect(weights("رکھا").sort()).toEqual(["-x", "=x"]);
    expect(weights("دکان").sort()).toEqual(["-=-", "==-"]);
    for (const w of ["محبّت", "مدّت", "رسّا"]) {
      const { readings } = word(w);
      expect(readings.map((r) => r.weights)).toEqual([w === "محبّت" ? "-==" : "=="]);
      expect(readings.flatMap((r) => r.rules)).not.toContain("R-WGT-070");
    }
  });

  test("the mark of an aspirate may be on either letter", () => {
    for (const typed of ["دُھول", "دھُول"]) {
      expect([typed, word(typed).notes]).toEqual([typed, []]);
      expect(word(typed).readings.length).toBeGreaterThan(0);
    }
    expect(word("دُھول").readings).toEqual(word("دھُول").readings);
  });

  test("a row that is silent on the letter stays, at lex.unvowelled where another agrees", () => {
    const cost = (text: string) => word(text).readings.map((r) => [r.weights, r.cost, r.rules]);
    // e:126 gives دکان both weights and no split, m:24210 is دُکّان, v:1189 دُکان, and v:1188, its other spelling دوکان, says nothing.
    expect(word("دکّان").readings.map((r) => r.entryIds)).toEqual([
      ["e:126"],
      ["e:126", "m:24210", "v:1188"],
    ]);
    expect(cost("دکّان")).toEqual([
      ["-=-", 1, ["R-LEX-010"]],
      ["==-", 0, []],
    ]);
    // شکّر: neither spelt row doubles the ک, the 2015 exception does not say. Nothing agrees, nothing costs.
    expect(cost("شکّر")).toEqual([
      ["-=", 0, []],
      ["=-", 0, []],
    ]);
  });

  test("a verb form is checked by its infinitive's vowel, and stands where a row is removed", () => {
    // Rows: چھَٹی, the sixth, and چھُٹّی, a holiday. The verbs: چھُٹنا and چھَٹنا.
    const of = (text: string) => word(text).readings.map((r) => [r.weights, r.source]);
    expect(of("چھٹی")).toEqual([
      ["-x", "lexicon"],
      ["=x", "lexicon"],
    ]);
    expect(of("چُھٹی")).toEqual([
      ["=x", "lexicon"],
      ["-x", "derived"],
    ]);
    expect(word("چُھٹی").readings[1]?.entryIds).toEqual(["m:73224"]);
    expect(of("چَھٹی")).toEqual([["-x", "lexicon"]]);
    // Ghalib (ghalib:37:116:25), which fits only so.
    expect(engine.scanLine("غالب چُھٹی شراب پر اب بھی کبھی کبھی").matches[0]?.metreId).toBe(
      "muzare-musamman-akhrab-makfuf-mahzuf",
    );
  });

  test("R-LEX-026: the vowel typed on کرتا picks the verb or the shirt, each with its own end (#343)", () => {
    // کُرتا is the noun's row, its end fixed; کَرتا is of کَرنا, its end flexible (R-WGT-020).
    expect(weights("کُرتا")).toEqual(["=="]);
    expect(weights("کَرتا")).toContain("=x");
    expect(word("کَرتا").readings.find((r) => r.weights === "=x")).toMatchObject({
      source: "derived",
      entryIds: ["m:75071"],
    });
  });

  test("what follows a word is no constraint on it: a final zer or hamza is izafat", () => {
    for (const [plain, izafat] of [
      ["دل ناداں", "دلِ ناداں"],
      ["علم دل", "علمِ دل"],
    ] as const) {
      const [a, b] = [word(plain), word(izafat)];
      expect(b.readings).toEqual(a.readings);
      expect(b.notes).toEqual([]);
    }
  });

  test("off, marks are ignored, and the switch is part of the configuration hash", () => {
    expect(word("عِلم", false).readings).toEqual(word("علم", false).readings);
    expect(engine.scanLine("عِلم", { typedMarks: false }).versions.config).not.toBe(
      engine.scanLine("عِلم").versions.config,
    );
    expect(() => resolveConfig(DEFAULT_CONFIG, { typedMarks: 1 as unknown as boolean })).toThrow(
      "typedMarks must be true or false",
    );
  });

  test("the parity profile ignores marks in a word it knows, as legacy does", () => {
    const parity = (t: string) => engine.scanLine(t, { profile: "parity" }).words[0]?.readings;
    expect(parity("عِلم")).toEqual(parity("علم"));
  });
});

describe("R-NRM-041: a mark that fits no reading", () => {
  test("an unread shadda doubles no letter, so a reading keeps its split by rule (R-WGT-090)", () => {
    // ادا has one د in every row, and a verb form beside them, which no row splits.
    const split = (t: string) =>
      word(t).readings.flatMap((r) => (r.source === "derived" ? [r.ruleSyllables] : []));
    expect(split("ادا")).toEqual([["ا", "دا"]]);
    expect(word("ادّا").notes).toHaveLength(1);
    expect(split("ادّا")).toEqual(split("ادا"));
  });

  test("every reading stays, and an info diagnostic names the word", () => {
    // The lexicon has only بَنْجَر (#203), and only اِسے.
    for (const [typed, plain] of [
      ["بَنَجر", "بنجر"],
      ["اُسے", "اسے"],
    ] as const) {
      const w = word(typed);
      expect(w.readings).toEqual(word(plain).readings);
      expect(w.notes).toMatchObject([
        { severity: "info", rule: "R-NRM-041", span: { start: 0, end: typed.length } },
      ]);
      expect(w.notes[0]?.message.en).toContain(typed);
      expect(word(plain).notes).toEqual([]);
      expect(word(typed, false).notes).toEqual([]);
    }
  });
});

describe("FR-TAQ-05: adding a diacritic never adds a reading", () => {
  const MARKS = ["\u064E", "\u0650", "\u064F", "\u0652", "\u0651"];
  const keys = [
    ...new Set(
      readTable("ghalib", file("corpus", "ghalib.tsv"), "ghalib.tsv").flatMap((r) =>
        r.text.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC").split(" "),
      ),
    ),
  ].filter((w) => /^[ء-ۓ]{3,}$/u.test(w));

  test("R-LEX-026: a form in the place of its word's rows has their weights, and no other verb's (#343)", () => {
    // لِو is of لینا, `x`, which the rows of لو write as `=` and `-`. چنتا is of چننا, which the
    // zer rules out; چنتنا would give `=-x`, a weight the word has not without it.
    expect(weights("لو")).toEqual(["=", "-"]);
    expect(weights("لِو")).toEqual(["=", "-"]);
    expect(weights("چنتا")).toEqual(["=x"]);
    expect(weights("چِنتا")).toEqual(["=x"]);
  });

  test("any mark on any letter but the last: no new weight, never none, and all of them only with the note", () => {
    let removed = 0;
    let unfit = 0;
    // Every fifth word: each is typed in some fifteen ways.
    for (const key of keys.filter((_, i) => i % 5 === 0)) {
      const plain = word(key).readings;
      // A guess weighs the letters with the shadda (R-WGT-070): it is no row's reading.
      if (plain.some((r) => r.source === "g2p" || r.source === "compound")) continue;
      for (let at = 1; at < key.length; at++)
        for (const mark of MARKS) {
          const typed = key.slice(0, at) + mark + key.slice(at);
          const w = word(typed);
          const extra = w.readings.filter((r) => !plain.some((p) => p.weights === r.weights));
          expect([typed, extra]).toEqual([typed, []]);
          if (plain.length > 0) expect([typed, w.readings.length > 0]).toEqual([typed, true]);
          if (w.notes.length > 0) {
            unfit++;
            expect(w.readings).toEqual(plain);
          } else if (w.readings.length < plain.length) removed++;
        }
    }
    expect(removed).toBeGreaterThan(100);
    expect(unfit).toBeGreaterThan(100);
  });
});
