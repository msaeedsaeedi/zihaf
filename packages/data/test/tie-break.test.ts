// SPDX-License-Identifier: GPL-2.0-only
// R-RNK-050, and R-LEX-010 for کیا. Of two metres of one family that a line fits at one cost, the
// one that keeps the lexicon's exception rows comes first. The weights expected
// here are published: کیا "what" and کیوں are one long (handbook §4.3; Faruqi
// 6.18.2.4, p. 101), so these lines end in فعلن, two longs, not فَعِلن.

import { describe, expect, test } from "bun:test";
import { createEngine, type LineResult } from "@zihaf/engine";
import { loadArtefacts } from "../src/artefacts.ts";

const engine = createEngine(await loadArtefacts());

/** The weights a line's first match gives one of its words. */
function read(line: LineResult, word: string): string | undefined {
  const i = line.words.findIndex((w) => w.surface === word);
  return line.words[i]?.readings[line.matches[0]?.path?.[i] ?? -1]?.weights;
}

describe("R-RNK-050 tie between metres of one family", () => {
  test.each([
    ["دلِ ناداں تجھے ہوا کیا ہے", "کیا", "khafif-musaddas-makhbun-mahzuf-maqtu"],
    ["آخر اس درد کی دوا کیا ہے", "کیا", "khafif-musaddas-makhbun-mahzuf-maqtu"],
    ["ضعف میں طعنۂ اغیار کا شکوہ کیا ہے", "کیا", "ramal-musamman-makhbun-mahzuf-maqtu"],
    ["ہو چکا قطع تعلق تو جفائیں کیوں ہوں", "کیوں", "ramal-musamman-makhbun-mahzuf-maqtu"],
  ])("R-RNK-050 %s: %s is one long", (text, word, metre) => {
    const line = engine.scanLine(text);
    expect(read(line, word)).toBe("=");
    expect(line.matches[0]?.metreId).toBe(metre);
  });

  test("R-RNK-050 the sher's metre is the one its lines are read in", () => {
    const poem = engine.scanPoem(["دلِ ناداں تجھے ہوا کیا ہے", "آخر اس درد کی دوا کیا ہے"]);
    expect(poem.dominant?.metreId).toBe("khafif-musaddas-makhbun-mahzuf-maqtu");
  });

  test("R-RNK-050 the other reading stays: کیا, did, where only it fits", () => {
    // Golden line bf:26c (Bahr-ul-Fasahat): the split gives کیا two syllables.
    expect(read(engine.scanLine("ہم نے بھی کیا نامے کا لکھنا موقوف"), "کیا")).toBe("-=");
  });

  test("R-RNK-050 a word with no exception row keeps the search order", () => {
    // Both endings read آزمانے جائیں from equal rows, so the basic form stays.
    expect(engine.scanLine("ہم کہاں قسمت آزمانے جائیں").matches[0]?.metreId).toBe(
      "khafif-musaddas-makhbun-mahzuf",
    );
  });
});

describe("R-LEX-010 a mark typed on کیا says which word it is", () => {
  // Platts p. 887: kiyā, done, and kyā, what; Rekhta Dictionary: کِیا, vazn 12.
  const TIED = "بتوں کو محرم اسرار تو نے کیوں # یا رب";

  test.each([
    ["کیا", "="],
    ["کِیا", "-x"],
  ])("R-LEX-010 %s is %s where both fit", (word, weights) => {
    const line = engine.scanLine(TIED.replace("#", word));
    expect(line.matches[0]?.family).toBe("mujtass-musamman-makhbun");
    expect(read(line, word)).toBe(weights);
  });

  test("R-LEX-010 only did agrees with a zer, and did does not agree with a zabar", () => {
    const weights = (word: string): string[] | undefined =>
      engine
        .scanLine(word)
        .words[0]?.readings.filter((r) => r.cost === 0)
        .map((r) => r.weights);
    expect(weights("کِیا")).toEqual(["-x"]);
    expect(weights("کَیا")).not.toContain("-x");
  });
});
