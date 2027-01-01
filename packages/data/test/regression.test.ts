// SPDX-License-Identifier: GPL-2.0-only
// The regression corpus (WP-QA-08, #199, QR-02): every line a fault once
// broke is scanned, and its metre and words must be what their sources say.
// The checks of L-38 are tested on a row of it with one thing broken.

import { describe, expect, test } from "bun:test";
import { regressionContext, regressionLines } from "../scripts/golden-context.ts";
import {
  bareLine,
  checkRegression,
  expectedWords,
  lineHash,
  readTable,
  type RegressionLine,
  tableFile,
  wordsOf,
} from "../src/corpus/index.ts";
import { engine } from "./built-engine.ts";

const lines = await regressionLines();
const context = await regressionContext();

/** What a line's first metre is, and the weights it gives the words named. */
function read(r: Pick<RegressionLine, "text" | "words">): { metre: string; words: string[] } {
  const line = engine.scanLine(r.text);
  const first = line.matches[0];
  const words = expectedWords(r).map(([word]) => {
    const at = line.words.findIndex((w) => wordsOf(w.surface)[0] === word);
    const span = first?.spans?.[at];
    return `${word}:${span === undefined ? "?" : first?.weights?.slice(span.start, span.end)}`;
  });
  return { metre: first?.metreId ?? "none", words };
}

describe("QR-02: a fault that was put right stays right", () => {
  test("the corpus has lines", () => {
    expect(lines.length).toBeGreaterThanOrEqual(15);
  });
  for (const r of lines)
    test(`${r.id} (${r.rules}, ${r.fix}): ${r.text}`, () => {
      expect(read(r)).toEqual({
        metre: r.metre,
        words: expectedWords(r).map(([word, weights]) => `${word}:${weights}`),
      });
    });
});

describe("L-38: the regression corpus", () => {
  const good = lines.find((r) => r.words !== "");
  if (good === undefined) throw new Error("no line names a word");
  const check = (change: Partial<RegressionLine>): string[] =>
    checkRegression([{ ...good, ...change }], context).map((m) => m.slice(good.id.length + 2));

  test("a good row has no finding, from a corpus or from a book", () => {
    expect(check({})).toEqual([]);
    const book = "bahr-ul-fasahat-1927 p. 220";
    expect(check({ text: "ستم کیا ستم", source: book, metre_source: book })).toEqual([]);
  });

  test("a line without a public source, as a reporter's is, is refused (ADR-050)", () => {
    for (const source of ["report 12", "book", "ghalib:0:0:1", "made-up-book-1900 p. 7"])
      expect(check({ source, metre_source: "bahr-ul-fasahat-1927 p. 220" })).toEqual([
        `${source} is no corpus line and no "<known book> p. <page>"`,
      ]);
    expect(() =>
      readTable("regression", tableFile("regression", [{ ...good, source: "" }]), "r.tsv", [
        "words",
        "words_source",
      ]),
    ).toThrow("empty source");
  });

  test("text or poet other than the corpus line's", () => {
    expect(check({ text: `${good.text} اور` })).toEqual([`the text is not that of ${good.source}`]);
    expect(check({ poet: "mir" })).toEqual([`${good.source} is by ghalib`]);
  });

  test("a metre that is unknown, not Pritchett's, or from another ghazal", () => {
    expect(check({ metre: "no-such-metre" })).toEqual([
      "no-such-metre is not in the catalogue",
      `Pritchett's metre is ${good.metre}`,
    ]);
    expect(check({ metre: "hazaj-musamman-salim" })).toEqual([
      `Pritchett's metre is ${good.metre}`,
    ]);
    expect(check({ metre_source: "pritchett 1" })).toEqual([
      `${good.source} is not in Pritchett's ghazal 1`,
    ]);
    expect(check({ metre_source: "the engine" })).toHaveLength(1);
  });

  test("words need a source, a weight and one place in the line", () => {
    expect(check({ words_source: "" })).toEqual(["words and words_source go together"]);
    expect(check({ words: "" })).toEqual(["words and words_source go together"]);
    expect(check({ words_source: "the engine" })).toHaveLength(1);
    expect(check({ words: "کیا:x" })).toEqual(["weight x"]);
    expect(check({ words: "نہیں:-=" })).toEqual(["نہیں is not in the line once"]);
  });

  test("an unknown rule, a fix that is no pull request", () => {
    expect(check({ rules: "R-ZZZ-999" })).toEqual([
      "rule R-ZZZ-999 is not in the rule specification",
    ]);
    expect(check({ fix: "later" })).toEqual(["the fix later is no pull request"]);
  });

  test("a held-out line, and an ID or a line used twice", () => {
    const heldOut = new Set([lineHash(good.text)]);
    expect(checkRegression([good], { ...context, heldOut })).toEqual([
      `${good.id}: is a held-out line`,
    ]);
    // Typed with other punctuation, spacing or marks, its hash is another.
    const heldOutBare = new Set([bareLine(good.text)]);
    const retyped = { ...good, source: "bahr-ul-fasahat-1927 p. 1" };
    for (const text of [good.text.replace(" ", " ، "), good.text.replace("ِ", ""), `${good.text}۔`])
      expect(
        checkRegression([{ ...retyped, text }], { ...context, heldOutBare }).filter((m) =>
          m.includes("held-out"),
        ),
      ).toHaveLength(1);
    expect(checkRegression([good, good], context)).toEqual([
      `${good.id}: listed twice`,
      `${good.id}: its text is listed twice`,
    ]);
  });
});
