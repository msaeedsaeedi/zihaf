// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-04: the legacy cross-word rules and the parity lattice. Test names
// carry the rule ID. The oracle fixture (tools/oracle, mode `crossword`,
// written by tools/oracle/scripts/crossword-parity.ts) pins every branch the
// seeded random lines reach, including lines where the legacy code throws.
// Every expected value in the examples below was produced by the oracle in
// the same mode; none is derived from the port.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  cheapestPath,
  compile,
  crossWordParity,
  LegacyFault,
  type LegacyWord,
  matchAll,
  type Pattern,
  parityLattice,
  PLAIN,
} from "../src/internal.ts";

interface Case {
  readonly in: string;
  readonly results?: { word: string; codes: string[]; graft: string[] }[];
  readonly error?: string;
}

const cases: Case[] = readFileSync(join(import.meta.dir, "fixtures", "crossword.jsonl"), "utf8")
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

/** The oracle's input format: words split by TAB, each word|length|ids|codes. */
function parse(line: string): LegacyWord[] {
  return line.split("\t").map((field) => {
    const [word = "", length = "", ids = "", codes = ""] = field.split("|");
    return {
      word,
      length: Number(length),
      ids: ids === "" ? [] : ids.split(",").map(Number),
      readings: codes.split(",").map((code) => ({ code, rules: [] })),
    };
  });
}

/** The port's result in the fixture's form, or `!` and the exception. */
function run(line: string): string {
  try {
    const out = crossWordParity(parse(line)).map((w) => ({
      word: w.word,
      codes: w.readings.map((r) => r.code),
      graft: w.graft.map((r) => r.code),
    }));
    return JSON.stringify(out);
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}

const expected = (c: Case): string =>
  c.error !== undefined ? `!${c.error}` : JSON.stringify(c.results);

/** Codes and grafts per word, for the examples. */
const scan = (line: string): string[][] =>
  crossWordParity(parse(line)).map((w) => [
    ...w.readings.map((r) => r.code),
    ...w.graft.map((r) => `+${r.code}`),
  ]);

describe("R-CRW-010 R-CRW-011 R-CRW-020 R-CRW-030 R-CRW-040: the port agrees with the oracle", () => {
  test(`${cases.length} random lines give legacy's codes, grafts or exception`, () => {
    const bad: string[] = [];
    for (const c of cases) {
      const got = run(c.in);
      if (got !== expected(c)) bad.push(`${c.in}\n  port   ${got}\n  legacy ${expected(c)}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  // The fixture is only worth something if it reaches each rule. These counts
  // read legacy's output, not the port's.
  test("the fixture reaches every rule and both exceptions", () => {
    let article = 0;
    let izafatAdded = 0;
    let atafEmptied = 0;
    let graft = 0;
    const errors = new Set<string>();
    for (const c of cases) {
      if (c.error !== undefined) {
        errors.add(c.error);
        continue;
      }
      const words = parse(c.in);
      c.results?.forEach((r, i) => {
        const before = words[i]?.readings.map((x) => x.code) ?? [];
        if (r.codes.length > before.length) izafatAdded++;
        if (r.word === "و" && r.codes.every((x) => x === "") && before.some((x) => x !== ""))
          atafEmptied++;
        if (i > 0 && r.word.startsWith("ال") && r.codes.some((x, k) => x !== before[k])) article++;
        graft += r.graft.length;
      });
    }
    expect(article).toBeGreaterThan(50);
    expect(izafatAdded).toBeGreaterThan(50);
    expect(atafEmptied).toBeGreaterThan(50);
    expect(graft).toBeGreaterThan(200);
    expect([...errors].sort()).toEqual(["ArgumentOutOfRangeException", "IndexOutOfRangeException"]);
  });
});

describe("R-CRW-010: izafat after a consonant-final word", () => {
  test("R-CRW-010: a known two-letter word becomes xx (غمِ دل)", () => {
    expect(scan("غمِ|2|5|=\tدل|2|7|=")).toEqual([["xx"], ["="]]);
  });
  test("R-CRW-010: the two-letter case reads legacy length, not the letters", () => {
    // دلِ has two letters; derivation can leave another length (R-LEX-020).
    expect(scan("دلِ|2|5|=\tوصل|3|7|=-")).toEqual([["xx"], ["=-"]]);
    expect(scan("دلِ|3|5|=\tوصل|3|7|=-")).toEqual([["-x"], ["=-"]]);
  });
  test("R-CRW-010: a word without IDs skips the two-letter case (شبِ, no ID)", () => {
    expect(scan("شبِ|2||=\tوصل|3|7|=-")).toEqual([["-x"], ["=-"]]);
  });
  test("R-CRW-010: legacy applies it to the last word of the line too", () => {
    expect(scan("دل|2|1|=\tغمِ|2|5|=")).toEqual([["="], ["xx"]]);
  });
  test("R-CRW-010: no mark, no izafat (شوخی دل)", () => {
    expect(scan("شوخی|4|1|=x\tدل|2|1|=")).toEqual([["=x"], ["="]]);
  });
  test("R-CRW-010: the reading records the rule", () => {
    const [w] = crossWordParity(parse("غمِ|2|5|=\tدل|2|7|="));
    expect(w?.readings[0]?.rules).toEqual(["R-CRW-010"]);
  });
});

describe("R-CRW-011: izafat after a vowel-final word", () => {
  test("R-CRW-011: final ی gives two readings, -x in place and =x appended (شوخیٔ)", () => {
    expect(scan("شوخیٔ|5|5|==\tتحریر|5|7|-==")).toEqual([["=-x", "==x"], ["-=="]]);
  });
  test("R-CRW-011: final ی with a flexible end (زندگیِ دل)", () => {
    expect(scan("زندگیِ|6|5|=-==\tدل|2|7|=")).toEqual([["=-=-x", "=-==x"], ["="]]);
  });
  test("R-CRW-011: final ا keeps the long and adds x (دریاِ)", () => {
    expect(scan("دریاِ|5|5|-=\tدل|2|7|=")).toEqual([["-=x"], ["="]]);
  });
  test("R-CRW-011: final ۂ shortens the long (نالۂ)", () => {
    expect(scan("نالۂ|4|5|==\tدل|2|7|=")).toEqual([["=-x"], ["="]]);
  });
  test("R-CRW-011: the appended reading records the rule too", () => {
    const [w] = crossWordParity(parse("شوخیٔ|5|5|==\tتحریر|5|7|-=="));
    expect(w?.readings.map((r) => r.rules)).toEqual([["R-CRW-011"], ["R-CRW-011"]]);
  });
  test("R-CRW-011 R-CRW-030: each added reading names the reading it came from", () => {
    // ی-final izafat adds a reading after the others (Scansion.cs:3822–3890);
    // alif-wasl adds one per reading ending in a long or a short (:3971–4002).
    const [w] = crossWordParity(parse("شوخیٔ|5|5|==,-=,=\tتحریر|5|7|-=="));
    expect(w?.readings.map((r) => r.code)).toEqual(["=-x", "--x", "-x", "==x", "-=x", "=x"]);
    expect(w?.origin).toEqual([0, 1, 2, 0, 1, 2]);
    const [g] = crossWordParity(parse("دل|2|1|=,x,-\tاب|2|2|="));
    expect(g?.graft.map((r) => r.code)).toEqual(["-", ""]);
    expect(g?.origin).toEqual([0, 1, 2, 0, 2]);
  });
});

describe("R-CRW-020: ataf", () => {
  test("R-CRW-020: a consonant-final word takes the vowel, و loses its code (دوست و دشمن)", () => {
    expect(scan("دوست|4|1|=-\tو|1|2|-\tدشمن|4|3|=-")).toEqual([["=x"], [""], ["=-"]]);
  });
  test("R-CRW-020: after ے (مے و مینا)", () => {
    expect(scan("مے|2|1|=\tو|1|2|-\tمینا|4|3|==")).toEqual([["-x"], [""], ["=="]]);
  });
  test("R-CRW-020: two consonants become xx (گل و بلبل)", () => {
    expect(scan("گل|2|1|=\tو|1|2|-\tبلبل|4|3|==")).toEqual([["xx"], [""], ["=="]]);
  });
  test("R-CRW-020: after ا nothing changes and و keeps its code (دنیا و دیں)", () => {
    expect(scan("دنیا|4|1|==\tو|1|2|-\tدیں|3|3|=")).toEqual([["=="], ["-"], ["="]]);
  });
  test("R-CRW-020: و as the first word is not ataf", () => {
    expect(scan("و|1|1|-\tدل|2|2|=")).toEqual([["-"], ["="]]);
  });
  test("R-CRW-020: a second و reads the first one's emptied code and throws, as in legacy", () => {
    expect(run("دل|2|1|=\tو|1|2|-\tو|1|3|-")).toBe("!IndexOutOfRangeException");
  });
});

describe("R-CRW-030: alif-wasl", () => {
  test("R-CRW-030: a final long becomes short as an extra reading (دل اب)", () => {
    expect(scan("دل|2|1|=\tاب|2|2|=")).toEqual([["=", "+-"], ["="]]);
  });
  test("R-CRW-030: before آ (دل آیا)", () => {
    expect(scan("دل|2|1|=\tآیا|3|2|==")).toEqual([["=", "+-"], ["=="]]);
  });
  test("R-CRW-030: a final short is dropped (نظر آیا)", () => {
    expect(scan("نظر|3|1|-=,=-\tآیا|3|2|==")).toEqual([["-=", "=-", "+--", "+="], ["=="]]);
  });
  test("R-CRW-030: none after a vowel (کوئی اب)", () => {
    expect(scan("کوئی|4|1|=x\tاب|2|2|=")).toEqual([["=x"], ["="]]);
  });
  test("R-CRW-030: none from a flexible end (دل with x)", () => {
    expect(scan("دل|2|1|x\tاب|2|2|=")).toEqual([["x"], ["="]]);
  });
  test("R-CRW-030: legacy also grafts onto a word the article rule changed (دارُ السلام)", () => {
    expect(scan("دارُ|3|1|=-\tالسلام|6|2|==-")).toEqual([["==", "+=-"], ["=-"]]);
  });
});

describe("R-CRW-040: Arabic article", () => {
  test("R-CRW-040: paish on a consonant (دارُ السلام): ل closes the syllable", () => {
    expect(scan("دارُ|3|1|=-\tالسلام|6|2|==-")[0]?.[0]).toBe("==");
  });
  test("R-CRW-040: a final long becomes -= (بابُ الحال)", () => {
    expect(scan("بابُ|3|1|=\tالحال|5|2|==")).toEqual([["-=", "+--"], ["="]]);
  });
  test("R-CRW-040: a two-consonant word ends ==, the article loses a syllable (دلُ الحال)", () => {
    expect(scan("دلُ|2|1|=\tالحال|5|2|==")).toEqual([["==", "+=-"], ["="]]);
  });
  test("R-CRW-040: a vowel-final word ends long (یاُ الحال)", () => {
    expect(scan("یاُ|2|1|=\tالحال|5|2|==")).toEqual([["="], ["="]]);
  });
  test("R-CRW-040: no typed vowel, no change (فی الحال)", () => {
    expect(scan("فی|2|1|x\tالحال|5|2|==")).toEqual([["x"], ["=="]]);
  });
  test("R-CRW-040: a zer is izafat, not the article (فیِ الحال)", () => {
    expect(scan("فیِ|2|1|x\tالحال|5|2|==")).toEqual([["xx"], ["=="]]);
  });
});

describe("crossWordParity", () => {
  test("does not change its input", () => {
    const line = parse("شوخیٔ|5|5|==\tو|1|2|-\tاب|2|2|=");
    const copy = structuredClone(line);
    crossWordParity(line);
    expect(line).toEqual(copy);
  });
  test("keeps the rules a reading came with", () => {
    const [w] = crossWordParity([
      { word: "غمِ", length: 2, ids: [5], readings: [{ code: "=", rules: ["R-WGT-010"] }] },
    ]);
    expect(w?.readings[0]?.rules).toEqual(["R-WGT-010", "R-CRW-010"]);
  });
});

describe("parityLattice: legacy findMeter's tree children", () => {
  const word = (codes: string[], graft: string[] = []) => ({
    word: "w",
    readings: codes.map((code) => ({ code, rules: ["R"] })),
    graft: graft.map((code) => ({ code, rules: ["R-CRW-030"] })),
    origin: [...codes.keys(), ...graft.map(() => 0)],
  });
  const kept = (codes: string[], graft: string[] = []): [number, string][] =>
    (parityLattice([word(codes, graft)])[0] ?? []).map((e) => [e.reading, e.code]);

  test("a code equal to the first is skipped", () => {
    expect(kept(["=", "-", "="])).toEqual([
      [0, "="],
      [1, "-"],
    ]);
  });
  test("a code equal only to a later one is kept (legacy compares with the first)", () => {
    expect(kept(["=", "-", "-"])).toEqual([
      [0, "="],
      [1, "-"],
      [2, "-"],
    ]);
  });
  test("R-CRW-030: grafts follow the readings and number on from them", () => {
    expect(kept(["-=", "=-"], ["--", "="])).toEqual([
      [0, "-="],
      [1, "=-"],
      [2, "--"],
      [3, "="],
    ]);
  });
  test("R-CRW-030: a graft equal to the first code is skipped", () => {
    expect(kept(["-", "=-"], ["-"])).toEqual([
      [0, "-"],
      [1, "=-"],
    ]);
  });
  test("an empty code (R-CRW-020) is an edge with no syllables", () => {
    const [edges] = parityLattice([word([""])]);
    expect(edges?.map((e) => e.weights)).toEqual([[]]);
  });
  test("a word with no readings has no edges", () => {
    expect(parityLattice([word([])])).toEqual([[]]);
  });
  test("every edge is plain, free, and carries its rules", () => {
    for (const e of parityLattice([word(["=", "-"], ["x"])]).flat()) {
      expect([e.from, e.to, e.cost]).toEqual([PLAIN, PLAIN, 0]);
      expect(e.rules.length).toBeGreaterThan(0);
    }
  });
  // Held legacy rows =X and a madda mark (held.tsv). Legacy's matchers find
  // nothing for another character (StateMachine.cs:28–37), so such a
  // reading fits no metre (R-MTR-001, R-MTR-020).
  test("R-MTR-020: a code with another symbol has no edge; the rest keep their numbers", () => {
    expect(kept(["-x", "=X", "\u0653=x", "="])).toEqual([
      [0, "-x"],
      [3, "="],
    ]);
    expect(kept(["=X"])).toEqual([]);
  });
});

describe("R-CRW-030: the lattice matches through the extra reading", () => {
  const p = (s: string): Pattern => ({ tokens: Array.from(s) as Pattern["tokens"], caesuras: [] });
  const lattice = parityLattice(crossWordParity(parse("دل|2|1|=\tاب|2|2|=")));
  const patterns = [p("=="), p("-="), p("=-")];

  test("R-CRW-030: دل اب fits == plainly and -= by alif-wasl, never =-", () => {
    expect(matchAll(lattice, compile(patterns))).toEqual([0, 1]);
  });
  test("R-CRW-030: the -= match takes the graft edge, the == match the plain one", () => {
    expect(cheapestPath(lattice, patterns, 1)?.path).toEqual([1, 0]);
    expect(cheapestPath(lattice, patterns, 0)?.path).toEqual([0, 0]);
  });
});
