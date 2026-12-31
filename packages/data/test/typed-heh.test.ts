// SPDX-License-Identifier: GPL-2.0-only
// R-NRM-013 (#110): an Arabic keyboard has one heh, ه (U+0647), for ہ and ھ.
// The improved profile reads a word typed with it as both. The expected
// readings are those of the same word typed with the right letter.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type LineResult } from "@zihaf/engine";
import {
  FLOOR_COSTS,
  type LookupCosts,
  type LookupSwitches,
  lookupImproved,
  tokenise,
} from "@zihaf/engine/internal";
import { developmentLines } from "../src/behaviour.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { retype, scoreTypedHeh } from "../src/eval/typed-heh.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const ON: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: false,
  lists: true,
  loanShort: false,
  finalCluster: true,
  spelling: true,
  hehAspirate: true,
  typedMarks: true,
};
const OFF: LookupSwitches = { ...ON, hehAspirate: false };
const COSTS: LookupCosts = { ...FLOOR_COSTS.lookup, derived: 3, compound: 4, hehAspirate: 5 };
/** A word as typed, through the tokeniser: weight, cost, source, whether R-NRM-013 gave it. */
const look = (typed: string, sw = ON): (string | number | boolean)[][] => {
  const t = tokenise(typed).tokens[0];
  if (!t) throw new Error(typed);
  return lookupImproved(built, t, sw, COSTS).readings.map((r) => [
    r.weight,
    r.cost,
    r.source,
    r.rules.includes("R-NRM-013"),
  ]);
};

const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const engine = createEngine({ lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue });

describe("R-NRM-013: where the tokeniser sees a typed ه that may be ھ", () => {
  test("R-NRM-013 by its place in the key, after an aspirable letter only", () => {
    const hehs = (s: string) => tokenise(s).tokens.map((t) => t.hehs);
    expect(hehs("پهر")).toEqual([[1]]);
    expect(hehs("هاته راه مجهے")).toEqual([[3], [], [2]]);
    // Marks and a ZWNJ do not count as letters; after a ZWNJ no aspirate forms.
    expect(hehs("بُهی")).toEqual([[1]]);
    expect(hehs("گل\u200Cه")).toEqual([[]]);
    // ہ and ھ typed as themselves, and ه with a hamza, are not in question.
    expect(hehs("پہر پھر غنچهٔ")).toEqual([[], [], []]);
  });
});

describe("R-NRM-013: both spellings of a word typed with ه", () => {
  test("R-NRM-013 ہ spells no word: the ھ spelling's readings, free", () => {
    for (const [typed, right] of [
      ["هاته", "ہاتھ"],
      ["كچه", "کچھ"],
      ["مجهے", "مجھے"],
      ["آنكه", "آنکھ"],
    ] as const) {
      const own = look(right).map((r) => [...r.slice(0, 3), true]);
      expect(own.length).toBeGreaterThan(0);
      expect(look(typed)).toEqual(own);
      expect(look(typed, OFF)).not.toEqual(own);
    }
  });

  test("R-NRM-013 both spell words: ہ first and free, ھ at lex.heh_aspirate", () => {
    // پہر "watch" and پھر "again"; گہر "pearl" and گھر "house".
    expect(look("پهر")).toEqual([
      ["-=", 0, "base", false],
      ["=", 5, "base", true],
    ]);
    expect(look("گهر").map(([w, c]) => [w, c])).toEqual([
      ["-=", 0],
      ["=", 5],
    ]);
    expect(look("پهر", OFF)).toEqual([["-=", 0, "base", false]]);
  });

  test("R-NRM-013 ہ only derives: both kept, ھ at no extra cost", () => {
    // کہاتے derives from کہا; کھاتے is in the lexicon.
    const r = look("كهاتے");
    expect(r.some(([, c, s, h]) => s === "derived" && c === 3 && !h)).toBe(true);
    expect(r.some(([, c, , h]) => c === 0 && h)).toBe(true);
  });

  test("R-NRM-013 one weight from both: the cheaper, so a word beats a derivation", () => {
    // بادہا only derives; بادھا is in the lexicon.
    expect(look("بادها", OFF)).toEqual([["=x", 3, "derived", false]]);
    expect(look("بادها")).toEqual([["=x", 0, "base", true]]);
  });

  test("R-NRM-013 the ھ spelling must be in the lexicon or derive, not be a compound", () => {
    expect(look("ہاتھدل")[0]?.[2]).toBe("compound");
    expect(look("هاتهدل")).toEqual([]);
  });

  test("R-NRM-013 R-NRM-014 a word in izafat by its hamza is tried too", () => {
    expect(look("بهروسهٔ", OFF)).toEqual([]);
    expect(look("بهروسهٔ").map(([w, c]) => [w, c])).toEqual(look("بھروسۂ").map(([w, c]) => [w, c]));
  });

  test("R-NRM-013 ہ alone spells a word: nothing is added", () => {
    for (const [typed, right] of [
      ["جگه", "جگہ"],
      ["شہر", "شہر"],
    ] as const)
      expect(look(typed)).toEqual(look(right));
  });

  test("R-NRM-013 two ه in a word may differ", () => {
    // The first is ھ and the second ہ.
    for (const [typed, right] of [
      ["دهوكه", "دھوکہ"],
      ["ٹهكانه", "ٹھکانہ"],
      ["اٹهاره", "اٹھارہ"],
    ] as const)
      expect(look(typed)).toEqual(look(right).map(([w, c, src]) => [w, c, src, true]) as never);
  });

  test("R-NRM-013 a typed ہ is never read as ھ: بہتے is not بھتے", () => {
    for (const w of ["بہتے", "پہر", "کہاتے", "ہاتہ"]) expect(look(w)).toEqual(look(w, OFF));
  });

  test("R-NRM-013 neither spells a word: as without the rule", () => {
    expect(look("ژڈهژ")).toEqual(look("ژڈهژ", OFF));
  });
});

describe("R-NRM-013: in a line", () => {
  const verdict = (r: LineResult) => [r.level, r.matches.map((m) => [m.metreId, m.weights])];

  test("R-NRM-013 R-CRW-030 the cross-word rules see the spelling the reading has", () => {
    // ہاتھ ends in a consonant, which may open the next word (alif-wasl); ہ may not.
    const wasl = (s: string) =>
      engine.traceImproved(s)?.lattice[0]?.some((e) => e.rules.includes("R-CRW-030"));
    expect(wasl("ہاتھ اس")).toBe(true);
    expect(wasl("هاته اس")).toBe(true);
    expect(wasl("جگه اس")).toBe(false);
    // Izafat: ساتھِ من and ساتهِ من give the same codes.
    for (const [typed, right] of [
      ["ساتهِ من", "ساتھِ من"],
      ["هاته و دل", "ہاتھ و دل"],
      ["ساتهُ الدل", "ساتھُ الدل"],
      ["دكهُ الدل", "دکھُ الدل"],
    ] as const) {
      const codes = (s: string) =>
        engine
          .traceImproved(s)
          ?.lattice.map((c) =>
            c.map((e) => [e.code, e.cost, e.to, e.rules.filter((x) => x !== "R-NRM-013")]),
          );
      expect(codes(typed)).toEqual(codes(right) as never);
    }
  });

  test("R-NRM-013 where each ه spells one word only, a line gets the verdict of the line typed right", () => {
    const line = "ہاتھ کچھ مجھے آنکھ ساتھ";
    expect(verdict(engine.scanLine(retype(line)))).toEqual(verdict(engine.scanLine(line)));
  });

  test("R-NRM-013 the letters shown are the spelling read, and the diagnostic names both letters", () => {
    const r = engine.scanLine("هاته");
    expect(r.words[0]?.key).toBe("ہاتہ");
    expect(r.words[0]?.readings[0]).toMatchObject({ weights: "=-", syllables: ["ہا", "تھ"] });
    // دیکھی derives, so its letters are shared out by rule (R-WGT-091).
    expect(engine.scanLine("دیكهی").words[0]?.readings[0]?.ruleSyllables).toEqual(["دی", "کھی"]);
    expect(r.diagnostics.map((d) => d.code)).toEqual(["nrm.heh_aspirate"]);
    expect(r.diagnostics[0]?.message.en).toContain("ھ");
  });

  test("R-NRM-013 the switch changes the configuration hash, and parity is not touched", () => {
    const off = engine.scanLine("پهر", { hehAspirate: false });
    expect(off.words[0]?.readings.length).toBe(1);
    expect(off.versions.config).not.toBe(engine.scanLine("پهر").versions.config);
    const parity = (hehAspirate: boolean) =>
      engine.scanLine("پهر هاته", { profile: "parity", hehAspirate }).words;
    expect(parity(true)).toEqual(parity(false));
  });
});

describe("R-NRM-013: the development lines as an Arabic keyboard types them", () => {
  const ghalib = developmentLines(ROOT)
    .filter((l) => l.corpus === "ghalib")
    .filter((_, i) => i % 8 === 0);

  test("retyping changes both letters and nothing else", () => {
    expect(retype("ہاتھ راہ بادۂ")).toBe("هاته راه بادۂ");
  });

  test("R-NRM-013 most lines keep the metres they have with the right letters", () => {
    const on = scoreTypedHeh(engine, ghalib);
    const off = scoreTypedHeh(engine, ghalib, { hehAspirate: false });
    expect(on.lines).toBe(ghalib.length);
    expect(on.right).toBe(off.right);
    // No guesser here; every line, with it, is in docs/evidence/typed-heh.md.
    expect(on.fits / on.right).toBeGreaterThan(0.97);
    expect(off.fits / off.right).toBeLessThan(0.85);
  });
});
