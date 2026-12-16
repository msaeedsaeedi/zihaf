// SPDX-License-Identifier: GPL-2.0-only
// The taqti view's logic (WP-WEB-03) on the built artefacts. The grid is
// checked against the catalogue's metre patterns and the words' own
// readings, not against the view's arithmetic.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine, type MetreEntry } from "@zihaf/engine";
import { loadArtefacts } from "../src/engine/loader.ts";
import {
  distinctMatches,
  type Fixes,
  resultKey,
  fixedFor,
  firstBreak,
  grid,
  guessedWords,
  insertMark,
  keepFixes,
  metreWeights,
  poemLines,
  setFix,
  showWeight,
  showWeights,
} from "../src/taqti/model.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

let engine: Engine;
let metres: Map<string, MetreEntry>;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  metres = new Map(engine.metres().map((m) => [m.id, m]));
});

// Lines of Ghalib's from the CLI's tests and a few common shapes.
const VERSE = [
  ...LINES.slice(0, 2),
  "یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا",
  "کوئی امید بر نہیں آتی",
  "دل ہی تو ہے نہ سنگ و خشت درد سے بھر نہ آئے کیوں",
];

/** The pattern as weights, with the variant's extra shorts (R-MTR-002, R-MTR-003). */
function expected(pattern: string, variant: string): string {
  let p = pattern;
  if (variant === "caesuraShort" || variant === "both") p = p.replace("+", "-+");
  if (variant === "finalShort" || variant === "both") p += "-";
  return p.replace(/[/+]/g, "");
}

describe("WP-WEB-03 R-MTR-060: the metre's reading of each syllable", () => {
  test("is the metre's pattern, and agrees with every fixed weight", () => {
    let checked = 0;
    for (const profile of ["improved", "parity"] as const)
      for (const line of VERSE)
        for (const m of engine.scanLine(line, { profile }).matches) {
          const metre = metres.get(m.metreId);
          if (!m.feet || !metre) continue;
          const read: (string | null)[] = metreWeights(m, metre);
          expect(read.join("")).toBe(expected(metre.pattern, m.variant));
          Array.from(m.weights ?? "").forEach((w, i) => {
            if (w !== "x") expect(read[i]).toBe(w);
          });
          checked++;
        }
    expect(checked).toBeGreaterThan(5);
  });

  test("leaves flexible weights open where there are no feet", () => {
    const m = engine.scanLine(VERSE[0] ?? "").matches[0];
    if (!m) throw new Error("no match");
    const read: (string | null)[] = metreWeights({ ...m, feet: null }, metres.get(m.metreId));
    Array.from(m.weights ?? "").forEach((w, i) => expect(read[i]).toBe(w === "x" ? null : w));
  });
});

describe("FR-TAQ-07 R-G2P-001: guessed words are marked", () => {
  test("by name on the line, and on their word in the grid", () => {
    const line = engine.scanLine("ژپِ ناداں تجھے ہوا کیا ہے");
    expect(guessedWords(line)).toEqual(["ژپِ"]);
    const m = line.matches[0];
    if (!m) throw new Error("no match");
    expect(grid(line, m, metres.get(m.metreId))?.words.map((w) => w.guessed)).toEqual([
      true,
      ...line.words.slice(1).map(() => false),
    ]);
    expect(guessedWords(engine.scanLine(VERSE[0] ?? ""))).toEqual([]);
  });
});

describe("WP-WEB-03 R-MTR-070: the grid", () => {
  test("puts each word over its own syllables, in order, covering the line", () => {
    for (const line of VERSE) {
      const r = engine.scanLine(line);
      for (const m of r.matches) {
        const g = grid(r, m, metres.get(m.metreId));
        if (!g) throw new Error(`no grid for ${line}`);
        expect(g.words.map((w) => w.surface)).toEqual(r.words.map((w) => w.surface));
        expect(g.words.flatMap((w) => w.cells.map((c) => c.at))).toEqual(
          Array.from(m.weights ?? "", (_, i) => i),
        );
        g.words.forEach((w) => {
          const reading = r.words[w.word]?.readings[w.reading];
          // A word no cross-word rule touched has as many cells as its reading has weights.
          if (reading && !w.rules.some((x) => x.startsWith("R-CRW-")))
            expect(w.cells.length).toBe(reading.weights.length);
        });
        // Every cell sits in the foot whose band covers it.
        for (const c of g.words.flatMap((w) => w.cells)) {
          const f = g.feet[c.foot];
          if (m.feet) expect(f && c.at >= f.first && c.at <= f.last).toBe(true);
        }
      }
    }
  });

  test("is null where the match keeps no path", () => {
    const r = engine.scanLine(VERSE[0] ?? "");
    const m = r.matches[0];
    if (!m) throw new Error("no match");
    expect(grid(r, { ...m, path: null, spans: null, weights: null }, undefined)).toBeNull();
  });
});

describe("WP-WEB-03 FR-TAQ-06: fixed readings in the view", () => {
  test("follow the line's text, not its place", () => {
    const text = VERSE[1] ?? "";
    const word = engine.scanLine(text).words.findIndex((w) => w.readings.length >= 2);
    expect(word).toBeGreaterThanOrEqual(0);
    const fixes = setFix(new Map(), text, word, 1);
    // The line moved down one place: its choice moves with it.
    const lines = poemLines(["", VERSE[0] ?? "", "", text]);
    expect(lines.map((l) => l.at)).toEqual([1, 3]);
    const fixed = fixedFor(lines, fixes);
    expect(fixed).toEqual([{ line: 1, word, reading: 1 }]);
    const r = engine.scanPoem(
      lines.map((l) => l.text),
      {},
      fixed,
    );
    expect(r.lines[1]?.diagnostics.map((d) => d.code)).not.toContain("inp.no_such_reading");
    for (const m of r.lines[1]?.matches ?? []) expect(m.path?.[word]).toBe(1);
    // An edit to the line drops it; clearing the choice removes the entry.
    expect(keepFixes(fixes, poemLines([`${text} اور`])).size).toBe(0);
    expect(setFix(fixes, text, word, null).size).toBe(0);
  });
});

describe("WP-WEB-03 R-RNK-060 FR-TAQ-06: a shown result belongs to the current pin and choices", () => {
  test("a line's key changes with the pin and its own choices, not another line's", () => {
    const a = "دل ہے";
    const b = "جاں ہے";
    const none: Fixes = new Map();
    const fixedA = setFix(none, a, 0, 1);
    const base = resultKey(a, null, none);
    expect(resultKey(a, "hazaj-musamman-salim", none)).not.toBe(base);
    expect(resultKey(a, null, fixedA)).not.toBe(base);
    expect(resultKey(a, null, setFix(fixedA, a, 0, 0))).not.toBe(resultKey(a, null, fixedA));
    expect(resultKey(a, null, setFix(none, b, 0, 1))).toBe(base);
    expect(resultKey(b, null, none)).not.toBe(base);
    // The order choices were made in does not matter.
    const ab = setFix(setFix(none, a, 0, 1), a, 2, 0);
    const ba = setFix(setFix(none, a, 2, 0), a, 0, 1);
    expect(resultKey(a, null, ab)).toBe(resultKey(a, null, ba));
  });
});

describe("WP-WEB-03: small parts", () => {
  test("each metre is named once, at its best match", () => {
    let repeated = 0;
    for (const line of VERSE) {
      const ms = engine.scanLine(line).matches;
      const name = (id: string): string => metres.get(id)?.nameEn ?? id;
      const d = distinctMatches(ms, name);
      expect(new Set(d.map((m) => name(m.metreId))).size).toBe(d.length);
      expect(new Set(d.map((m) => name(m.metreId)))).toEqual(
        new Set(ms.map((m) => name(m.metreId))),
      );
      // Each name keeps its first (best-ranked) match.
      for (const m of d)
        expect(m).toBe(ms.find((x) => name(x.metreId) === name(m.metreId)) as typeof m);
      if (d.length < ms.length) repeated++;
    }
    expect(repeated).toBeGreaterThan(0);
  });

  test("blank lines are not scanned", () => {
    expect(poemLines(["  ", "دل", "\t", "ہے"])).toEqual([
      { at: 1, text: "دل" },
      { at: 3, text: "ہے" },
    ]);
  });

  test("the notation switch shows = - or 2 1", () => {
    expect([
      showWeight("=", "marks"),
      showWeight("-", "digits"),
      showWeight(null, "marks"),
    ]).toEqual(["=", "1", "x"]);
    expect(showWeights("=-x", "digits")).toBe("2 1 x");
    expect(showWeights("=-x", "marks")).toBe("=-x");
  });

  test("where it breaks: the first line that does not fit", () => {
    const rs = LINES.map((l) => engine.scanLine(l));
    expect(rs.map((r) => r.level)).toEqual(["fits", "fits", "noFit", "notChecked"]);
    expect(firstBreak(rs)).toBe(2);
    expect(firstBreak(rs.slice(0, 2))).toBe(-1);
  });

  test("a mark goes in at the caret, replacing a selection", () => {
    expect(insertMark("دل ناداں", 2, 2, "ِ")).toEqual({ text: "دلِ ناداں", caret: 3 });
    expect(insertMark("abc", 1, 2, "x")).toEqual({ text: "axc", caret: 2 });
  });
});
