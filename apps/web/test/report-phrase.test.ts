// SPDX-License-Identifier: GPL-2.0-only
// A report of a phrase (FR-REP-02): words side by side, with or without the
// izafat between them, whatever the engine made of them. On real results.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine } from "@zihaf/engine";
import { loadArtefacts } from "../src/engine/loader.ts";
import { engineZers, one, phrase, pressed, type Span } from "../src/report/phrase.ts";
import { BASE, fakeSite } from "./engine-fakes.ts";

let engine: Engine;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
});
const press = (words: readonly number[]): Span | null =>
  words.reduce<Span | null>((s, w) => pressed(s, w), null);

describe("FR-REP-02: words chosen in the misra", () => {
  test("one word, then its neighbours on either side, with no gap", () => {
    expect(press([2])).toEqual(one(2));
    expect(press([2, 3])).toEqual({ from: 2, to: 3 });
    expect(press([2, 1, 3])).toEqual({ from: 1, to: 3 });
  });
  test("an end leaves the phrase, and a word elsewhere or inside it begins anew", () => {
    expect(press([1, 2, 3, 1])).toEqual({ from: 2, to: 3 });
    expect(press([1, 2, 3, 3])).toEqual({ from: 1, to: 2 });
    expect(press([1, 2, 3, 2])).toEqual(one(2));
    expect(press([1, 2, 5])).toEqual(one(5));
    expect(press([4, 4])).toEqual(one(4));
  });
});

describe("FR-REP-02, R-CRW-012: the phrase as the reporter says it is read", () => {
  test("starts from what the engine read, supplied or typed", () => {
    const chain = "حباب موجہ رفتار ہے نقش قدم میرا";
    for (const line of [chain, "حبابِ موجۂ رفتار ہے نقشِ قدم میرا"])
      expect([line, engineZers(engine.scanLine(line))]).toEqual([line, new Set([0, 1, 4])]);
    const r = engine.scanLine(chain);
    expect(phrase(r, { from: 0, to: 2 }, engineZers(r))).toBe("حبابِ موجۂ رفتار");
  });
  test("one the engine missed can be said, and one it was wrong about unsaid", () => {
    const r = engine.scanLine("آخر اس درد کی دوا کیا ہے");
    expect(engineZers(r).size).toBe(0);
    expect(phrase(r, { from: 2, to: 4 }, new Set([2]))).toBe("دردِ کی دوا");
    const typed = engine.scanLine("دلِ ناداں تجھے ہوا کیا ہے");
    expect(phrase(typed, { from: 0, to: 1 }, new Set())).toBe("دل ناداں");
  });
  test("the mark is written as the word's last letter takes it", () => {
    const of = (line: string): string =>
      phrase(engine.scanLine(line), { from: 0, to: 1 }, new Set([0]));
    expect(["پردہ ساز", "راہ وفا", "دنیا دل", "آرزو دل", "زندگی دل"].map(of)).toEqual([
      "پردۂ ساز",
      "راہِ وفا",
      "دنیائے دل",
      "آرزوئے دل",
      "زندگیِ دل",
    ]);
  });
  test("R-CRW-013: a zer with a shadda on the same letter is an izafat too, and is taken off alone", () => {
    const r = engine.scanLine("خطِّ جامِ مے سراسر رشتۂ گوہر ہوا");
    expect(engineZers(r)).toEqual(new Set([0, 1, 4]));
    expect(phrase(r, { from: 0, to: 1 }, new Set())).toBe("خطّ جامِ");
  });
  test("R-CRW-012: an izafat the engine supplied is written as it wrote it: پرتوِ, not پرتوئے", () => {
    const r = engine.scanLine("شب ہم کو میرؔ پرتو مہتاب لے گیا");
    expect(engineZers(r)).toEqual(new Set([4]));
    expect(phrase(r, { from: 4, to: 5 }, engineZers(r))).toBe("پرتوِ مہتاب");
  });
  test("what follows the last word is not asked: it stays as typed", () => {
    const r = engine.scanLine("دلِ ناداں تجھے ہوا کیا ہے");
    expect(phrase(r, one(0), new Set())).toBe("دلِ");
    expect(phrase(engine.scanLine("دل ناداں"), one(0), new Set([0]))).toBe("دل");
  });
});
