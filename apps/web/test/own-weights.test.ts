// SPDX-License-Identifier: GPL-2.0-only
// FR-TAQ-06 on the page: a weight and a bahr of the user's own (R-LEX-070,
// R-RNK-061). What the page says was chosen is checked against the engine's scan.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine, MAX_OWN_FEET, MAX_OWN_WORDS } from "@zihaf/engine";
import { isOwnWeight } from "@zihaf/engine/internal";
import { metreModule } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetres } from "../src/metres/catalogue.ts";
import { findMetres } from "../src/taqti/metre-search.ts";
import {
  bahrFeet,
  type Choices,
  choicesFrom,
  chooseWeight,
  chosenIn,
  chosenWeight,
  everywhereInput,
  feetOfWeights,
  fixedFor,
  MAX_FEET,
  MAX_WORDS,
  NO_CHOICES,
  OWN,
  ownFeet,
  pinForFeet,
  setEverywhere,
  startFeet,
  stored,
  validPin,
  withOwnBahr,
} from "../src/taqti/own.ts";
import { type Catalogue, lineView, needsIslah, poemView } from "../src/taqti/view.ts";
import { BASE, fakeSite } from "./engine-fakes.ts";

let engine: Engine;
let cat: Catalogue;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  cat = {
    metres: new Map(engine.metres().map((m) => [m.id, m])),
    ...metreModule(loadMetres(catalogueDir())),
  };
});
const NAMES = { ur: "میری بحر", en: "My bahr" };
const KHAFIF = "khafif-musaddas-makhbun-mahzuf";
const A = "دل ناداں تجھے ہوا کیا ہے";
const B = "تجھے آخر ہوا کیا ہے";
const key = "تجھے";

describe("R-LEX-070: weights the user gives words", () => {
  test("in one misra: only there, and gone with its text", () => {
    const c = chooseWeight(NO_CHOICES, A, 2, key, "==");
    expect(chosenWeight(c, A, 2, key)).toBe("==");
    expect(chosenWeight(c, B, 0, key)).toBeNull();
    expect(
      fixedFor(
        [
          { at: 4, text: B },
          { at: 5, text: A },
        ],
        c,
      ),
    ).toEqual([{ line: 1, word: 2, weights: "==" }]);
    expect(chooseWeight(c, A, 2, key, null)).toEqual(NO_CHOICES);
  });

  test("everywhere: the choice moves to the poem, changes there, and moves back", () => {
    let c = setEverywhere(chooseWeight(NO_CHOICES, A, 2, key, "=="), A, 2, key, true);
    expect(c).toEqual({ ...NO_CHOICES, everywhere: new Map([[key, "=="]]) });
    expect(chosenWeight(c, B, 0, key)).toBe("==");
    c = chooseWeight(c, B, 0, key, "-=");
    expect(chosenWeight(c, A, 2, key)).toBe("-=");
    const back = setEverywhere(c, B, 0, key, false);
    expect(chosenWeight(back, B, 0, key)).toBe("-=");
    expect(chosenWeight(back, A, 2, key)).toBeNull();
    expect(chooseWeight(c, A, 2, key, null)).toEqual(NO_CHOICES);
  });

  test("a misra's own weight wins over the poem's, and letting it go leaves the poem's", () => {
    const poem: Choices = {
      ...NO_CHOICES,
      fixes: new Map([[A, new Map([[2, "="]])]]),
      everywhere: new Map([[key, "=="]]),
    };
    expect(chosenWeight(poem, A, 2, key)).toBe("=");
    expect(chosenWeight(chooseWeight(poem, A, 2, key, "-"), B, 0, key)).toBe("==");
    expect(chosenWeight(chooseWeight(poem, A, 2, key, null), A, 2, key)).toBe("==");
  });

  test("the reading shown as chosen is the one the engine kept", () => {
    const lines = [A, B, "دلِ ززکی ہوا کیا ہے"];
    let checked = 0;
    for (const [i, text] of lines.entries()) {
      const words = engine.scanLine(text).words;
      for (const [word, w] of words.entries())
        for (const weights of ["=", "-", "-=", "==", "=-=", ...w.readings.map((r) => r.weights)]) {
          const c = chooseWeight(NO_CHOICES, text, word, w.key, weights);
          for (const choice of [c, setEverywhere(c, text, word, w.key, true)]) {
            const r = engine.scanPoem(
              lines,
              { ownWords: everywhereInput(choice) },
              fixedFor(
                lines.map((l, at) => ({ at, text: l })),
                choice,
              ),
            );
            const line = r.lines[i];
            if (!line) throw new Error("no line");
            const k = chosenIn(line, choice, text).get(word);
            expect(line.words[word]?.readings[k ?? -1]).toBeDefined();
            for (const m of line.matches) {
              expect(m.path?.[word]).toBe(k ?? -1);
              checked++;
            }
          }
        }
    }
    expect(checked).toBeGreaterThan(50);
  });

  test("what is stored comes back, without a misra that is gone or what is damaged", () => {
    const c: Choices = {
      ...NO_CHOICES,
      fixes: new Map([
        [A, new Map([[2, "=="]])],
        [B, new Map([[0, "-="]])],
      ]),
      everywhere: new Map([["ہوا", "-="]]),
    };
    const kept = JSON.parse(JSON.stringify(stored(c, [` ${A} `, ""]))) as unknown;
    expect(choicesFrom(kept)).toEqual({ ...c, fixes: new Map([[A, new Map([[2, "=="]])]]) });
    for (const bad of [
      null,
      3,
      "x",
      [],
      { fixes: 3, everywhere: {} },
      { fixes: [[A, [[2, "12"]]]], everywhere: [["", "="]] },
      { fixes: [[A, [[-1, "="]]], [3, []], null], everywhere: [["دل", ""], "x", null] },
      { fixes: [[A, [[1.5, "="], null]]], everywhere: [["دل", "=".repeat(13)]] },
    ])
      expect(choicesFrom(bad)).toEqual(NO_CHOICES);
    const many = Array.from({ length: 60 }, (_, i) => [`لفظ${i}`, "="]);
    expect(choicesFrom({ fixes: [], everywhere: many }).everywhere.size).toBe(MAX_WORDS);
  });

  test("stored words that are one to the engine are kept once, and the poem is still read", () => {
    const c = choicesFrom({
      everywhere: [
        ["\u064E", "="],
        ["تجھے", "=="],
        ["تِجھے", "--"],
      ],
    });
    expect([...c.everywhere]).toEqual([["تجھے", "=="]]);
    expect(engine.scanPoem([A], { ownWords: everywhereInput(c) }).lines).toHaveLength(1);
  });

  test("the page's limits are the engine's", () => {
    expect([MAX_WORDS, MAX_FEET]).toEqual([MAX_OWN_WORDS, MAX_OWN_FEET]);
    for (const w of ["", "-", "=x-", "2", "=".repeat(12), "=".repeat(13)])
      expect(choicesFrom({ fixes: [], everywhere: [["دل", w]] }).everywhere.size === 1).toBe(
        isOwnWeight(w),
      );
  });
});

describe("R-RNK-061: a bahr of the user's own", () => {
  test("weights typed foot by foot are its feet; anything else is none", () => {
    const want = ["2122", "1212", "2122"];
    const patterns = new Map(bahrFeet(cat).map((f) => [f.id, f.pattern]));
    for (const typed of ["2122 1212 2122", " ۲۱۲۲ ۱۲۱۲  ۲۱۲۲ ", "=-==/-=-=/=-=="]) {
      const feet = feetOfWeights(cat, typed);
      expect(
        feet?.map((f) => (patterns.get(f) ?? "").replaceAll("=", "2").replaceAll("-", "1")),
      ).toEqual(want);
    }
    for (const typed of ["", "رمل", "2122 9", "21221212", "2122 11111", "2122 ".repeat(9)])
      expect(feetOfWeights(cat, typed)).toBeNull();
    expect(feetOfWeights(cat, "2122 ".repeat(8))).toHaveLength(MAX_FEET);
  });

  test("the feet offered are all the engine takes, with their weights", () => {
    const feet = bahrFeet(cat);
    expect(feet).toHaveLength(23);
    for (const f of feet) {
      const r = engine.scanLine(A, { ownFeet: [f.id] });
      expect(r.level).toBe("noFit");
      expect(cat.names[f.id]).toBeDefined();
    }
    expect(feet.find((f) => f.id === "faailaatun")?.pattern).toBe("=-==");
  });

  test("feet of a bahr we have are that bahr; others are the user's own", () => {
    for (const [id, m] of cat.metres) {
      if (m.group !== "regular" && m.group !== "rubai") continue;
      const pin = pinForFeet(cat, cat.feet[id] ?? []);
      expect(ownFeet(pin)).toBeNull();
      expect(cat.feet[pin]).toEqual(cat.feet[id] ?? []);
    }
    const feet = ["faailaatun", "mafaailun"];
    expect(ownFeet(pinForFeet(cat, feet))).toEqual(feet);
  });

  test("a stored pin is kept only if it is a bahr", () => {
    const own = pinForFeet(cat, ["faailaatun", "mafaailun"]);
    for (const good of [KHAFIF, own, null]) expect(validPin(good, cat)).toBe(good);
    for (const bad of [
      "x",
      OWN,
      "own:",
      "own:nope",
      "own:hindi-fa",
      `own:${Array.from({ length: 9 }, () => "fi").join()}`,
    ])
      expect(validPin(bad, cat)).toBeNull();
  });

  test("the builder starts from the bahr in use, or empty", () => {
    expect(startFeet(cat, KHAFIF, KHAFIF)).toEqual(["faailaatun", "mafaailun", "failun"]);
    const own = pinForFeet(cat, ["faailaatun", "mafaailun"]);
    expect(startFeet(cat, own, OWN)).toEqual(["faailaatun", "mafaailun"]);
    expect(startFeet(cat, null, null)).toEqual([]);
    const hindi = [...cat.metres.values()].find((m) => m.group === "hindi")?.id ?? "";
    expect(startFeet(cat, hindi, hindi)).toEqual([]);
  });

  test("it is shown as a bahr of the catalogue is, and not among those to find", () => {
    const feet = ["faailaatun", "mafaailun"];
    const pin = pinForFeet(cat, feet);
    const own = withOwnBahr(cat, pin, NAMES);
    const line = "دل ناداں تجھے ہوا";
    const lines = [line, "دل ناداں ہوا"];
    const r = engine.scanPoem(lines, { ownFeet: feet });
    const poem = poemView(r, OWN, own);
    expect([poem.metreId, poem.basis, poem.near]).toEqual([OWN, "pin", []]);
    expect(poem.bahr?.weights.join("")).toBe("=-==-=-=");
    const none = new Map<number, number>();
    const v = lineView(r, 0, poem, own, none);
    expect([v.level, v.taqti?.cols.map((c) => c.need).join("")]).toEqual(["fits", "=-==-=-="]);
    expect(v.taqti?.feet.map((f) => f.en)).toEqual(feet.map((f) => cat.names[f]?.[1] ?? "?"));
    expect(needsIslah(r, 1, poem, none)).toBe(false);
    expect(own.metres.get(OWN)?.nameUr).toBe(NAMES.ur);
    expect(findMetres(own, "")).not.toContain(OWN);
    expect(withOwnBahr(cat, KHAFIF, NAMES)).toBe(cat);
  });
});
