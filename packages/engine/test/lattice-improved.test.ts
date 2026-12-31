// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-04: the improved profile's cross-word edges and carry states. Test
// names carry the rule ID. The weights a rule gives are legacy's, so the
// first suite checks them against the parity port, which the oracle pins
// (lattice.test.ts). The examples enumerate every path of small lattices
// with the reference matcher's path walk and state the exact expected set.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  compile,
  CONSONANT_CARRIED,
  crossWordParity,
  improvedLattice,
  type LatticeEdge,
  matchAll,
  type Pattern,
  PLAIN,
  PROVISIONAL_COSTS,
  removeAraab,
  VOWEL_CARRIED,
  type WordReadings,
} from "../src/internal.ts";
import { allPaths } from "./reference.ts";

/** `word:code,code` per word, space-separated. */
function line(s: string): WordReadings[] {
  return s.split(" ").map((w) => {
    const [word = "", codes = ""] = w.split(":");
    return { word, readings: codes.split(",").map((code) => ({ code, rules: ["R"], cost: 0 })) };
  });
}

/** Every path as weights, cost and the offsets after carried boundaries, sorted. */
function paths(l: readonly (readonly LatticeEdge[])[]): string[] {
  return allPaths(l)
    .map((p) => {
      const carried: number[] = [];
      let offset = 0;
      p.edges.forEach((e, i) => {
        const edge = l[i]?.[e];
        offset += edge?.weights.length ?? 0;
        if (edge && edge.to !== PLAIN) carried.push(offset);
      });
      return `${p.weights.join("")} ${p.cost}${carried.length ? ` carried@${carried.join(",")}` : ""}`;
    })
    .sort();
}

const scan = (s: string): string[] => paths(improvedLattice(line(s)));
/** The expected set, in the order `paths` gives. */
const set = (...xs: string[]): string[] => xs.sort();

describe("R-CRW-010 R-CRW-011 R-CRW-020 R-CRW-030 R-CRW-040: improved weights are legacy's", () => {
  interface Case {
    readonly in: string;
    readonly results?: { word: string; codes: string[]; graft: string[] }[];
  }
  const cases = readFileSync(join(import.meta.dir, "fixtures", "crossword.jsonl"), "utf8")
    .replace(/\n$/, "")
    .split("\n")
    .map((l) => JSON.parse(l) as Case);

  // Lines where the profiles differ by design (rules.md, "Profiles"), or
  // that use legacy-only inputs (no IDs, a derived length), are left out.
  const comparable = cases.flatMap((c) => {
    if (!c.results) return [];
    const words = c.in.split("\t").map((f) => {
      const [word = "", length = "", ids = "", codes = ""] = f.split("|");
      return { word, length: Number(length), ids, codes: codes.split(",") };
    });
    const izafat = (w: string): boolean => /[ِٔۂ]$/.test(w);
    const article = (w: string, next?: string): boolean =>
      next !== undefined && next.length > 1 && next.startsWith("ال") && /[َُ]$/.test(w);
    const ok = words.every((w, i) => {
      const next = words[i + 1]?.word;
      return (
        w.ids !== "" &&
        w.length === removeAraab(w.word).length &&
        w.codes.every((x) => x !== "") &&
        // Legacy does not hear a typed final shadda before a vowel (R-CRW-013).
        !/\u0651\p{M}*$/u.test(w.word) &&
        !(izafat(w.word) && next === undefined) &&
        !((izafat(w.word) || article(w.word, next)) && next === "و") &&
        !(article(w.word, next) && izafat(w.word)) &&
        !(i > 0 && article(words[i - 1]?.word ?? "", w.word) && (w.word === "و" || izafat(w.word)))
      );
    });
    return ok ? [{ words, results: c.results }] : [];
  });

  test("the comparison keeps most fixture lines", () => {
    expect(comparable.length).toBeGreaterThan(1000);
  });

  /** A final long vowel read as a consonant: `…=` or `…x` of the word's own code as `…-x`. */
  const joinedCodes = (own: ReadonlySet<string>): string[] =>
    [...own].filter((c) => /[=x]$/.test(c)).map((c) => `${c.slice(0, -1)}-x`);

  test("every legacy code is an improved edge; every other edge is the word's own reading", () => {
    const bad: string[] = [];
    for (const { words, results } of comparable) {
      const lat = improvedLattice(
        words.map((w) => ({
          word: w.word,
          readings: w.codes.map((code) => ({ code, rules: [], cost: 0 })),
        })),
      );
      // Legacy grafts onto a word the article changed; the improved profile does not.
      const articleBefore = (i: number): boolean =>
        /[َُ]$/.test(words[i]?.word ?? "") &&
        (words[i + 1]?.word.startsWith("ال") ?? false) &&
        (words[i + 1]?.word.length ?? 0) > 1;
      results.forEach((r, i) => {
        const got = new Set(lat[i]?.map((e) => e.code));
        const legacy = new Set([...r.codes, ...(articleBefore(i) ? [] : r.graft)]);
        const own = new Set(words[i]?.codes);
        // R-CRW-020, where the profiles differ (handbook §3.3): ی may join و,
        // and a و that stays apart after a vowel is `x`, which holds legacy's `-`.
        const word = removeAraab(words[i]?.word ?? "");
        if (words[i + 1]?.word === "و" && word.endsWith("ی"))
          for (const c of joinedCodes(own)) if (!legacy.has(c)) got.delete(c);
        const prior = removeAraab(words[i - 1]?.word ?? "");
        if (words[i]?.word === "و" && prior !== "و" && /[ایےوہؤ]$/.test(prior)) {
          if (!legacy.has("x")) got.delete("x");
          if (legacy.has("-")) got.add("-");
          if (!legacy.has("")) got.delete("");
        }
        // R-CRW-011: a final و may be a consonant before izafat (§3.2).
        if (/[ِٔۂ]$/.test(words[i]?.word ?? "") && word.endsWith("و"))
          for (const c of joinedCodes(own)) if (!legacy.has(c)) got.delete(c);
        for (const c of legacy)
          if (!got.has(c)) bad.push(`${words.map((w) => w.word).join(" ")}: word ${i} lacks ${c}`);
        for (const c of got)
          if (!legacy.has(c) && !own.has(c))
            bad.push(`${words.map((w) => w.word).join(" ")}: word ${i} has extra ${c}`);
      });
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test("no edge starts in a state nothing enters, none ends in one nothing leaves", () => {
    const bad: string[] = [];
    for (const { words } of comparable) {
      const lat = improvedLattice(
        words.map((w) => ({
          word: w.word,
          readings: w.codes.map((code) => ({ code, rules: [], cost: 0 })),
        })),
      );
      lat.forEach((edges, i) => {
        const entered = new Set(
          i === 0 ? [PLAIN] : [PLAIN, ...(lat[i - 1] ?? []).map((e) => e.to)],
        );
        const left = new Set(
          i === lat.length - 1 ? [PLAIN] : (lat[i + 1] ?? []).map((e) => e.from),
        );
        for (const e of edges) {
          if (!entered.has(e.from))
            bad.push(`${words.map((w) => w.word).join(" ")}: word ${i} from ${e.from}`);
          if (!left.has(e.to))
            bad.push(`${words.map((w) => w.word).join(" ")}: word ${i} to ${e.to}`);
        }
      });
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test("the parity port and the fixture agree on what the comparison reads", () => {
    // Guards the comparison: if the fixture and the port drifted, the test
    // above would compare against the wrong legacy codes.
    for (const { words, results } of comparable.slice(0, 200)) {
      const port = crossWordParity(
        words.map((w) => ({
          word: w.word,
          length: w.length,
          ids: w.ids.split(",").map(Number),
          readings: w.codes.map((code) => ({ code, rules: [] })),
        })),
      );
      expect(port.map((w) => w.readings.map((r) => r.code))).toEqual(results.map((r) => r.codes));
    }
  });
});

describe("R-CRW-030: alif-wasl is optional, costed and carried", () => {
  test("R-CRW-030: دل اب has the plain path and the grafted one", () => {
    expect(scan("دل:= اب:=")).toEqual(["-= 1 carried@1", "== 0"]);
  });
  test("R-CRW-030: a final short is dropped (دوست اب)", () => {
    expect(scan("دوست:=- اب:=")).toEqual(set("== 1 carried@1", "=-= 0"));
  });
  test("R-CRW-030: none after a vowel (کوئی اب) or from a flexible end", () => {
    expect(scan("کوئی:=x اب:=")).toEqual(["=x= 0"]);
    expect(scan("دل:x اب:=")).toEqual(["x= 0"]);
  });
  test("R-CRW-030: none when the next word starts with another letter", () => {
    expect(scan("دل:= تو:x")).toEqual(["=x 0"]);
  });
  test("R-CRW-030: the licence cost is the one given", () => {
    const l = improvedLattice(line("دل:= اب:="), { ...PROVISIONAL_COSTS, alifWasl: 7 });
    expect(paths(l)).toEqual(["-= 7 carried@1", "== 0"]);
  });
  test("R-CRW-030: the grafted edge enters the next word consonant-carried", () => {
    const [w0, w1] = improvedLattice(line("دل:= اب:="));
    expect(w0?.map((e) => e.to)).toEqual([PLAIN, CONSONANT_CARRIED]);
    expect(w1?.map((e) => e.from)).toEqual([PLAIN, CONSONANT_CARRIED]);
    expect(w0?.[1]?.rules).toEqual(["R", "R-CRW-030"]);
  });
});

describe("R-CRW-010 R-CRW-011: typed izafat replaces the plain reading", () => {
  test("R-CRW-010: غمِ دل: xx, its izafat vowel short free or long at a cost", () => {
    expect(scan("غمِ:= دل:=")).toEqual(["x-= 0 carried@2", "x== 1 carried@2"]);
  });
  test("R-CRW-010: a longer consonant-final word (نظرِ دل)", () => {
    expect(scan("نظرِ:-= دل:=")).toEqual(set("--== 1 carried@3", "---= 0 carried@3"));
  });
  test("R-CRW-011: final ی gives both legacy readings (شوخیٔ دل)", () => {
    expect(scan("شوخیٔ:=x دل:=")).toEqual(
      set("=-== 1 carried@3", "=--= 0 carried@3", "=x== 1 carried@3", "=x-= 0 carried@3"),
    );
  });
  test("R-CRW-010: not at the line end", () => {
    expect(scan("دل:= غمِ:=")).toEqual(["== 0"]);
  });
  test("R-CRW-011: the rule is recorded by the word's ending", () => {
    const [w] = improvedLattice(line("دریاِ:-= دل:="));
    expect(w?.[0]?.rules).toEqual(["R", "R-CRW-011"]);
    expect(w?.[0]?.code).toBe("-=x");
  });
});

describe("R-CRW-020: ataf is optional, costed and carried", () => {
  test("R-CRW-020: دوست و دشمن: plain, or و joins دوست", () => {
    expect(scan("دوست:=- و:- دشمن:=-")).toEqual(
      set("=--=- 0", "=-=- 0 carried@2", "===- 1 carried@2"),
    );
  });
  test("R-CRW-020: after ا و stays a syllable of its own, short or long (دنیا و دیں)", () => {
    expect(scan("دنیا:== و:- دیں:=")).toEqual(set("==-= 0", "==== 1"));
  });
  // Handbook §3.3: و after ی is usually separate; ی may join it (shā-di-yo).
  test("R-CRW-020: after ی و is separate, or ی joins it at a cost (صوفی و ملا)", () => {
    expect(scan("صوفی:== و:- ملا:==")).toEqual(
      set("==-== 0", "===== 1", "=--== 1 carried@3", "=-=== 2 carried@3"),
    );
  });
  test("R-CRW-020: a final x after ی is replaced when ی joins و (شادی و غم)", () => {
    expect(scan("شادی:=x و:- غم:=")).toContain("=--= 1 carried@3");
  });
  test("R-CRW-020: after ے و may join, or stand alone and be long (مے و)", () => {
    expect(scan("مے:= و:-")).toEqual(set("=- 0", "== 1", "-- 0 carried@2", "-= 1 carried@2"));
  });
  test("R-CRW-020: a و typed with its zabar is still the conjunction, no vowel ending (وَ و)", () => {
    expect(scan("وَ:- و:-")).not.toContain("-= 1");
  });
  test("R-CRW-020: a separate و after a consonant stays short (دل و)", () => {
    expect(scan("دل:= و:-")).not.toContain("== 1");
    expect(scan("دل:= و:-")).toContain("=- 0");
  });
  test("R-CRW-020: two consonants become xx (گل و بلبل)", () => {
    expect(scan("گل:= و:- بلبل:==")).toEqual(set("=-== 0", "x-== 0 carried@2", "x=== 1 carried@2"));
  });
  test("R-CRW-020: و as the first word is not ataf", () => {
    expect(scan("و:- دل:=")).toEqual(["-= 0"]);
  });
  test("R-CRW-020: no ataf after a word in izafat (غمِ و دل)", () => {
    expect(scan("غمِ:= و:- دل:=")).toEqual(["x--= 0 carried@2", "x=-= 1 carried@2"]);
  });
  test("R-CRW-020: the joined و is an empty edge from the carried state", () => {
    const [, w1] = improvedLattice(line("دوست:=- و:- دشمن:=-"));
    expect(w1?.map((e) => [e.from, e.to, e.weights.join(""), e.reading])).toEqual([
      [PLAIN, PLAIN, "-", 0],
      [VOWEL_CARRIED, PLAIN, "", -1],
    ]);
  });
});

describe("R-CRW-011: izafat may make a final و a consonant", () => {
  // Handbook §3.2: usually a syllable of its own (=x); sometimes ja-ve (-x).
  test("R-CRW-011: پرتوِ: a syllable of its own, or و joins it at a cost", () => {
    expect(scan("پرتوِ:== دل:=")).toEqual(
      set("==-= 0 carried@3", "==== 1 carried@3", "=--= 1 carried@3", "=-== 2 carried@3"),
    );
  });
});

describe("R-CRW-013: a last consonant doubled before izafat and و", () => {
  /** `scan`, the first word's row ending as said. */
  const ending = (ends: "doubled" | "vav", s: string): string[] => {
    const [first, ...rest] = line(s);
    const readings = (first?.readings ?? []).map((r) => ({ ...r, ends }));
    return paths(improvedLattice([{ word: first?.word ?? "", readings }, ...rest]));
  };
  // Platts muḥibb, vulgarly muḥib; Thiesen §110: single or double as the metre requires.
  test("R-CRW-013: محبِ وطن: mu-ḥi-be or mu-ḥib-be", () => {
    expect(ending("doubled", "محبِ:-= وطن:-=")).toEqual(
      set("----= 0 carried@3", "--=-= 1 carried@3", "-=--= 0 carried@3", "-==-= 1 carried@3"),
    );
  });
  test("R-CRW-013: a typed shadda leaves the doubled one alone, whatever the row says", () => {
    for (const w of ["محبِّ", "محب\u0651\u0650"])
      expect(scan(`${w}:-= وطن:-=`)).toEqual(set("-=--= 0 carried@3", "-==-= 1 carried@3"));
    // خطِ may be xa-te or xat-te (handbook §3.2); خطِّ is xat-te.
    expect(scan("خطِّ:= دل:=")).toEqual(set("=-= 0 carried@2", "=== 1 carried@2"));
  });
  test("R-CRW-013: before و: اقل و اکثر (Platts aqall-o-aks̤ar)", () => {
    expect(ending("doubled", "اقل:-= و:- اکثر:==")).toEqual(
      set(
        "-=-== 0",
        "---== 0 carried@3",
        "--=== 1 carried@3",
        "-=-== 0 carried@3",
        "-==== 1 carried@3",
      ),
    );
  });
  test("R-CRW-013: nothing doubles without a vowel after it, or a vowel letter at all", () => {
    expect(ending("doubled", "محب:-= دل:=")).toEqual(["-== 0"]);
    expect(ending("doubled", "ہواِ:-= دل:=")).toEqual(scan("ہواِ:-= دل:="));
  });
  test("R-CRW-011: after a zabar the و is usually a consonant (partav), and ū-e costs", () => {
    expect(ending("vav", "پرتوِ:=x دل:=")).toEqual(
      set("=--= 0 carried@3", "=-== 1 carried@3", "==-= 1 carried@3", "==== 2 carried@3"),
    );
  });
});

describe("R-CRW-040: the article after a typed vowel", () => {
  test("R-CRW-040: دارُ السلام: ل closes the syllable, the alif is silent, no alif-wasl", () => {
    expect(scan("دارُ:=- السلام:==-")).toEqual(["===- 0"]);
  });
  test("R-CRW-040: no typed vowel, no article; alif-wasl may apply (دل الحال)", () => {
    expect(scan("دل:= الحال:==")).toEqual(["-== 1 carried@1", "=== 0"]);
  });
});

describe("R-LEX-070: a two-letter word's own weight before the rules between words", () => {
  // `code` of the first word as the lexicon's, and as the user's.
  const both = (word: string, code: string, next: string): string[][] =>
    [false, true].map((own) => {
      const [first, ...rest] = line(`${word}:${code} ${next}`);
      const readings = (first?.readings ?? []).map((r) => (own ? { ...r, own: true as const } : r));
      return paths(improvedLattice([{ word, readings }, ...rest])).map(
        (p) => p.split(" ")[0] ?? "",
      );
    });
  test.each([
    // The rules' own xx (izafat, و) and == (the article) against 2 → 1 1, 1 → 1.
    ["R-CRW-010", "دلِ", "-", "جاں:="],
    ["R-CRW-020", "دل", "-", "و:x"],
    ["R-CRW-040", "دلُ", "-", "الحال:=="],
  ])("%s", (_rule, word, code, next) => {
    const [lexicon = [], own = []] = both(word, code, next);
    expect(lexicon.length).toBeGreaterThan(0);
    expect(own.length).toBeGreaterThan(0);
    const shortest = (xs: string[]): number => Math.min(...xs.map((x) => x.length));
    // One syllable stays one: the lexicon's becomes two.
    expect(shortest(own)).toBe(shortest(lexicon) - 1);
  });
});

describe("R-MTR-010: a carried boundary is no caesura", () => {
  const p = (s: string, caesuras: number[] = []): Pattern => ({
    tokens: Array.from(s) as Pattern["tokens"],
    caesuras,
  });
  test("R-MTR-010: دل اب fits -= without a caesura, not with one after syllable 1", () => {
    const l = improvedLattice(line("دل:= اب:="));
    expect(matchAll(l, compile([p("-="), p("-=", [1]), p("==", [1])]))).toEqual([0, 2]);
  });
  test("R-MTR-010: an izafat boundary takes no caesura either", () => {
    const l = improvedLattice(line("غمِ:= دل:="));
    expect(matchAll(l, compile([p("=-="), p("=-=", [2])]))).toEqual([0]);
  });
});

describe("edge cases (review of #98)", () => {
  test("R-CRW-010: a two-letter word in izafat is R-CRW-010 even when it ends in a vowel", () => {
    const [w] = improvedLattice(line("کاِ:=- دل:="));
    expect(w?.[0]?.code).toBe("xx");
    expect(w?.[0]?.rules).toEqual(["R", "R-CRW-010"]);
  });
  test("R-CRW-010: an empty reading takes no izafat and carries nothing", () => {
    expect(scan("نظرِ: دل:=")).toEqual(["= 0"]);
    expect(improvedLattice(line("نظرِ: دل:="))[0]?.[0]?.rules).toEqual(["R"]);
  });
  test("R-CRW-040: an empty reading on either side of the article is left untagged", () => {
    expect(improvedLattice(line("دارُ:=- السلام:"))[1]?.[0]?.rules).toEqual(["R"]);
    expect(improvedLattice(line("دارُ: السلام:==-"))[0]?.[0]?.rules).toEqual(["R"]);
  });
  test("R-CRW-040 R-CRW-010: the article word can itself be in izafat", () => {
    expect(scan("دارُ:=- السلامِ:==- دل:=")).toEqual(set("===-= 0 carried@4", "===== 1 carried@4"));
  });
  test("R-CRW-020: two و in a row: each may join the word before it (دل, two consonants, gives xx)", () => {
    expect(scan("دل:= و:- و:- دل:=")).toEqual(
      set("=--= 0", "=-= 0 carried@2", "=== 1 carried@2", "x--= 0 carried@2", "x=-= 1 carried@2"),
    );
  });
  test("R-CRW-020: a line of only و is one plain short", () => {
    expect(scan("و:-")).toEqual(["- 0"]);
  });
  test("R-CRW-020 R-CRW-030: alif-wasl onto a word that then takes ataf", () => {
    expect(scan("دل:= اب:= و:-")).toEqual(
      set(
        "==- 0",
        "-=- 1 carried@1",
        "=-- 0 carried@3",
        "=-= 1 carried@3",
        "--- 1 carried@1,3",
        "--= 2 carried@1,3",
      ),
    );
  });
});

describe("improvedLattice", () => {
  test("a line of plain words is the plain lattice", () => {
    const l = improvedLattice(line("دل:=,x تو:x"));
    expect(l.flat().every((e) => e.from === PLAIN && e.to === PLAIN)).toBe(true);
    expect(paths(l)).toEqual(["=x 0", "xx 0"]);
  });
  test("reading priors add to the licence cost", () => {
    const l = improvedLattice([
      { word: "دل", readings: [{ code: "=", rules: ["R"], cost: 5 }] },
      { word: "اب", readings: [{ code: "=", rules: ["R"], cost: 0 }] },
    ]);
    expect(paths(l)).toEqual(["-= 6 carried@1", "== 5"]);
  });
  test("a code with another symbol is refused", () => {
    expect(() => improvedLattice(line("دل:=?"))).toThrow("is not =, - or x");
  });
});

describe("R-CRW-010: an edge names the word's own reading it came from", () => {
  test("izafat on a ی-final word with two readings keeps each edge's reading index", () => {
    // ی-final izafat gives two codes per reading (`-x` and `x` appended),
    // so indices into the expanded list would run past the word's readings.
    const lat = improvedLattice([
      {
        word: "میریِ",
        readings: [
          { code: "=x", rules: [], cost: 0 },
          { code: "==", rules: [], cost: 0 },
        ],
      },
      { word: "دل", readings: [{ code: "=", rules: [], cost: 0 }] },
    ]);
    const first = lat[0] ?? [];
    expect(first.length).toBeGreaterThan(2);
    expect(new Set(first.map((e) => e.reading))).toEqual(new Set([0, 1]));
    expect(
      first
        .filter((e) => e.reading === 1)
        .every((e) => e.code.startsWith("=-") || e.code.startsWith("==")),
    ).toBe(true);
    expect(first.filter((e) => e.reading === 0).every((e) => !e.code.startsWith("=="))).toBe(true);
  });
});
