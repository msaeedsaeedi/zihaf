// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-02: lexicon build and read. Lookup order follows findWord and
// wordCode (Scansion.cs:1663–1870); expected weights are ones the oracle gave
// (`assign`, see packages/engine/test/weights.test.ts). The automaton is
// checked against a plain sorted list of keys, the independent reference.

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import {
  HEADER_WORDS,
  layout,
  openLexicon,
  type Section,
  SPLIT_FLAG,
} from "@zihaf/engine/internal";
import type { LexRow } from "../src/lexicon/model.ts";
import {
  alifFinal,
  automaton,
  brotliSize,
  type BuiltReading,
  compareLookups,
  differenceCause,
  encodeLexicon,
  keyReadings,
  type LegacyLookup,
  legacyKeys,
  legacyLookupsFile,
  LEXICON_BUDGET,
  readLegacyLookups,
  readLexicon,
} from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");

const row = (id: string, key: string, more: Partial<LexRow> = {}): LexRow => ({
  id,
  key,
  sense: 0,
  muarrab: "",
  syllables: "",
  language: "",
  kind: id.startsWith("e:")
    ? "exception"
    : id.startsWith("p:")
      ? "plural"
      : id.startsWith("v:")
        ? "variation"
        : "base",
  parent: "",
  codes: "",
  note: "",
  ...more,
});

/** id, weight and flags of each reading, compactly. */
const brief = (rs: readonly BuiltReading[] | undefined): string[] =>
  (rs ?? []).map(
    (r) =>
      `${r.id || r.source} ${r.weight}${r.viaParent ? " parent" : ""}${r.shadowed ? " shadowed" : ""}`,
  );

describe("R-LEX-001: rows added after the migration", () => {
  // Legacy's dictionary has no n: row, so legacy weighs such a word by its
  // heuristics; the parity profile must not see the row.
  test("an n: row of a new word is read, shadowed", () => {
    const r = keyReadings([row("n:1", "سہی", { syllables: "سَ+ہی", language: "persian" })]);
    expect(brief(r.get("سہی"))).toEqual(["n:1 -x shadowed"]);
  });

  test("an n: row that is not a base row is refused (it would be visible to parity)", () => {
    expect(() => keyReadings([row("n:3", "دل", { kind: "exception", codes: "==" })])).toThrow(
      "n:3",
    );
    expect(() =>
      keyReadings([
        row("m:1", "دل", { syllables: "دِل" }),
        row("n:4", "دلے", { kind: "variation", parent: "m:1", syllables: "دِ+لے" }),
      ]),
    ).toThrow("n:4");
  });

  test("an n: plural from a source is read last and shadowed, with its parent's language", () => {
    const r = keyReadings([
      row("m:1", "دل", { syllables: "دِل", language: "persian" }),
      row("p:1", "دلوں", { parent: "m:1", syllables: "دِل+وں" }),
      row("n:5", "دلوں", { kind: "plural", parent: "m:1", syllables: "دِ+لوں" }),
    ]);
    expect(brief(r.get("دلوں"))).toEqual(["p:1 =-", "n:5 -x shadowed"]);
    expect(r.get("دلوں")?.[1]?.language).toBe("persian");
    expect(r.get("دلوں")?.[1]?.source).toBe("plural");
  });

  test("beside a legacy row, the legacy row stays visible and first", () => {
    const r = keyReadings([
      row("n:2", "مرد", { syllables: "مَر+د", language: "persian" }),
      row("m:9", "مرد", { sense: 1, syllables: "مَرد", language: "persian" }),
    ]);
    expect(brief(r.get("مرد"))).toEqual(["m:9 =-", "n:2 =- shadowed"]);
  });
});

describe("R-LEX-001: the keys sent to the oracle", () => {
  test("only single-word keys in legacy's dictionary: no phrase, ں variant or n:-only key", () => {
    const r = keyReadings([
      row("m:1", "زمین", { syllables: "زَ+مین", language: "persian" }),
      row("m:2", "دل لگی", { syllables: "دِل+لَ+گی" }),
      row("n:1", "سہی", { syllables: "سَ+ہی", language: "persian" }),
      row("n:2", "دل", { syllables: "دِل" }),
      row("m:3", "دل", { syllables: "دِل" }),
    ]);
    // The phrase is not in the artefact at all: no lookup can reach it (#146).
    expect([...r.keys()].sort()).toEqual(["دل", "زمین", `${"زمین".slice(0, -1)}ں`, "سہی"].sort());
    expect(legacyKeys(r)).toEqual(["دل", "زمین"]);
  });
});

describe("R-WGT-050: the noon-ghunna variant of a ن entry", () => {
  test("R-WGT-050: a ں spelling gets the ن entry's readings without the final short", () => {
    // زمین weighs -=- (oracle `words`); its final ن is the short.
    const k = keyReadings([
      row("m:1", "زمین", { syllables: "زَ+مِین", language: "persian" }),
      row("m:2", "زمین", { sense: 1, syllables: "زَ+مِین", language: "persian" }),
    ]);
    expect(brief(k.get("زمیں"))).toEqual(["m:1 -= shadowed", "m:2 -= shadowed"]);
    expect(k.get("زمیں")?.every((r) => r.source === "noon-ghunna")).toBe(true);
  });
  test("R-WGT-050: a reading that does not end in a short keeps its weight", () => {
    // تراسن weighs -== (oracle `words` gives تراسں -== too).
    const k = keyReadings([row("m:3", "تراسن", { syllables: "تَرا+سَن" })]);
    expect(brief(k.get("تراسن"))).toEqual(["m:3 -=="]);
    expect(brief(k.get("تراسں"))).toEqual(["m:3 -== shadowed"]);
  });
  test("R-WGT-050: no variant over an existing ں key, from shadowed readings or for phrases", () => {
    const k = keyReadings([
      row("m:1", "زمین", { syllables: "زَ+مِین", language: "persian" }),
      row("m:5", "زمیں", { syllables: "زَ+مِیں" }),
      row("e:9", "کون", { codes: "=" }),
      row("m:6", "کون", { syllables: "کَون" }),
      row("m:7", "جان من", { syllables: "جا+نے+مَن" }),
    ]);
    expect(brief(k.get("زمیں"))).toEqual(["m:5 -x"]);
    // Only the visible exception code is carried, not the shadowed base row.
    expect(brief(k.get("کوں"))).toEqual(["e:9 = shadowed"]);
    expect(k.has("جان مں")).toBe(false);
  });
  test("R-WGT-050: a sourced row gives its ں spelling too, beside a 2015 row or alone (#268)", () => {
    // Platts p. 599: ramaẓān, commonly ramẓān.
    const k = keyReadings([
      row("m:1", "رمضان", { syllables: "رَم+ضان", language: "arabic" }),
      row("n:1", "رمضان", { sense: 1, syllables: "رَ+مَ+ضان", language: "arabic" }),
      row("n:2", "ممنون", { syllables: "مَم+نون", language: "arabic" }),
    ]);
    expect(brief(k.get("رمضاں"))).toEqual(["m:1 == shadowed", "n:1 --= shadowed"]);
    expect(brief(k.get("ممنوں"))).toEqual(["n:2 == shadowed"]);
    // Legacy's dictionary has neither ں key, nor the word with no 2015 row.
    expect(legacyKeys(k)).toEqual(["رمضان"]);
  });
  test("R-WGT-050: a sourced row does not bring back a 2015 row that legacy cannot see", () => {
    const k = keyReadings([
      row("e:9", "کون", { codes: "=" }),
      row("m:6", "کون", { syllables: "کَون" }),
      row("n:1", "کون", { sense: 1, syllables: "کُون" }),
    ]);
    expect(k.get("کوں")?.map((r) => r.id)).toEqual(["e:9", "n:1"]);
  });
});

describe("R-LEX-001: readings in legacy source order", () => {
  test("R-LEX-001: an exception shadows every other source; its codes are readings", () => {
    const k = keyReadings([
      row("m:5", "تئیں", { syllables: "تَ+ئیں" }),
      row("e:86", "تئیں", { codes: "-=|=|==" }),
    ]);
    expect(brief(k.get("تئیں"))).toEqual(["e:86 -=", "e:86 =", "e:86 ==", "m:5 -x shadowed"]);
  });
  test("R-LEX-001: base rows in ID order, not sense order; languages accumulate", () => {
    // m:3 has no language, so it weighs =x; m:9 comes after the Arabic m:4
    // and keeps its final long (R-WGT-020).
    const k = keyReadings([
      row("m:9", "دنیا", { sense: 0, syllables: "دُن+یا", language: "unknown" }),
      row("m:4", "دنیا", { sense: 2, syllables: "دُن+یا", language: "arabic" }),
      row("m:3", "دنیا", { sense: 1, syllables: "دُن+یا", language: "unknown" }),
    ]);
    expect(brief(k.get("دنیا"))).toEqual(["m:3 =x", "m:4 ==", "m:9 =="]);
  });
  test("R-LEX-001: only the first base row's variations are read through it", () => {
    const rows = [
      row("m:1", "دنیا", { syllables: "دُن+یا", language: "arabic" }),
      row("m:2", "دنیا", { sense: 1, syllables: "دُن+یا" }),
      row("v:7", "دنا", { parent: "m:1", syllables: "دُن+یا" }),
      row("v:8", "دنی", { parent: "m:2", syllables: "دُن+یا" }),
    ];
    const k = keyReadings(rows);
    // Through the Arabic parent the final stays long; by its own word, with
    // no language, it is flexible.
    expect(brief(k.get("دنیا"))).toEqual(["m:1 ==", "m:2 ==", "v:7 == parent"]);
    // دنا is three letters in final alif, so R-LEX-060 adds -=.
    expect(brief(k.get("دنا"))).toEqual(["v:7 =x", "alif-final -="]);
    expect(brief(k.get("دنی"))).toEqual(["v:8 =x"]);
  });
  test("R-LEX-001: base rows shadow plurals, plurals shadow variations", () => {
    const k = keyReadings([
      row("v:2", "یاروں", { parent: "m:1", syllables: "یا+رو" }),
      row("p:4", "یاروں", { parent: "m:1", syllables: "یا+روں" }),
      row("m:1", "یار", { syllables: "یار" }),
      row("p:5", "دلوں", { parent: "m:8", syllables: "دِ+لوں" }),
      row("m:6", "دلوں", { syllables: "دِ+لوں" }),
    ]);
    expect(brief(k.get("یاروں"))).toEqual(["p:4 =x", "v:2 =x shadowed"]);
    expect(brief(k.get("دلوں"))).toEqual(["m:6 -x", "p:5 -x shadowed"]);
    // v:2 is a variation of یار's first base row, so it is also read
    // through یار: legacy weighs it with the word یار, whose final ر keeps
    // the last syllable long (oracle `assign`: ==).
    expect(brief(k.get("یار"))).toEqual(["m:1 =-", "v:2 == parent"]);
  });
  test("R-LEX-001: a reading legacy cannot weigh fails the build", () => {
    // An empty key with a long final syllable throws in legacy (R-WGT-010).
    expect(() => keyReadings([row("m:1", "", { syllables: "با" })])).toThrow("legacy throws");
  });
});

describe("R-LEX-060: three-letter words in final alif", () => {
  test("R-LEX-060: the extra reading and when it is withheld", () => {
    expect(alifFinal("دوا", "=x")).toBe("-=");
    expect(alifFinal("دوا", "-=")).toBeUndefined();
    expect(alifFinal("دوا", "-x")).toBeUndefined();
    expect(alifFinal("آشا", "=-")).toBe("==");
    expect(alifFinal("آشا", "=x")).toBeUndefined();
    // ھ and ں are not counted.
    expect(alifFinal("بھلا", "=x")).toBe("-=");
    expect(alifFinal("دوای", "=x")).toBeUndefined();
    expect(alifFinal("دوان", "=x")).toBeUndefined();
    expect(alifFinal("دا", "x")).toBeUndefined();
  });
  test("R-LEX-060: the reading follows the shadowed ones and is visible", () => {
    const k = keyReadings([
      row("m:2", "ہوا", { syllables: "ہَ+وا" }),
      row("p:3", "ہوا", { parent: "m:2", syllables: "ہَ+وا" }),
    ]);
    expect(brief(k.get("ہوا"))).toEqual(["m:2 -x", "p:3 -x shadowed"]);
    const k2 = keyReadings([row("m:2", "ہوا", { syllables: "ہو+ا" })]);
    expect(brief(k2.get("ہوا"))).toEqual(["m:2 =-", "alif-final -="]);
  });
});

describe("WP-ENG-02: automaton and artefact", () => {
  const sample = keyReadings([
    row("m:1", "دل", { syllables: "دل", language: "persian" }),
    row("m:2", "ہوا", { syllables: "ہو+ا" }),
    row("m:3", "دلوں", { syllables: "دِ+لوں" }),
    row("m:4", "جان", { syllables: "جان", language: "sanskrit,persian", sense: 12 }),
    row("e:9", "کہ", { codes: "-|=" }),
  ]);

  test("WP-ENG-02: readings round-trip through the artefact", () => {
    const lex = openLexicon(encodeLexicon(sample).bytes);
    // Five keys, and جاں from جان (R-WGT-050).
    expect(lex.keys).toBe(6);
    for (const [key, rs] of sample)
      expect(lex.readings(key)).toEqual(
        rs.map((r) => ({
          weight: r.weight,
          id: r.id,
          source: r.source,
          languages: r.language === "" ? [] : r.language.split(","),
          sense: r.sense,
          viaParent: r.viaParent,
          shadowed: r.shadowed,
          parityOnly: r.parityOnly,
          syllables: r.syllables === null ? null : [...r.syllables],
        })),
      );
    expect(lex.readings("جان")[0]?.languages).toEqual(["sanskrit", "persian"]);
    expect(lex.readings("ہوا").map((r) => r.source)).toEqual(["base", "alif-final"]);
    expect(lex.readings("جاں").map((r) => [r.source, r.id, r.shadowed])).toEqual([
      ["noon-ghunna", "m:4", true],
    ]);
  });
  test("WP-ENG-02: prefixes, extensions and unknown letters are not found", () => {
    const lex = openLexicon(encodeLexicon(sample).bytes);
    for (const k of ["", "د", "دلو", "دلوںں", "جا", "کہہ", "x", "دل ", "دل😀"]) {
      expect(lex.find(k)).toBe(-1);
      expect(lex.readings(k)).toEqual([]);
    }
  });
  test("WP-ENG-02: an artefact at an unaligned offset is read from a copy", () => {
    const b = encodeLexicon(sample).bytes;
    const shifted = new Uint8Array(b.length + 1);
    shifted.set(b, 1);
    expect(openLexicon(shifted.subarray(1)).readings("دل")).toEqual(openLexicon(b).readings("دل"));
  });
  test("WP-ENG-02: malformed artefacts are refused", () => {
    const b = encodeLexicon(sample).bytes;
    const edit = (f: (c: Uint8Array) => void): Uint8Array => {
      const c = b.slice();
      f(c);
      return c;
    };
    expect(() => openLexicon(b.subarray(0, 16))).toThrow("truncated header");
    expect(() => openLexicon(edit((c) => (c[0] = 0)))).toThrow("not a lexicon");
    expect(() => openLexicon(edit((c) => (c[4] = 5)))).toThrow("format 5");
    // Format 2 had no syllables (R-WGT-090); format 3 no parity-only rows (ADR-049).
    expect(() => openLexicon(edit((c) => (c[4] = 2)))).toThrow("format 2, expected 4");
    expect(() => openLexicon(edit((c) => (c[4] = 3)))).toThrow("format 3, expected 4");
    expect(() => openLexicon(b.subarray(0, b.length - 4))).toThrow("expected");
    const longer = new Uint8Array(b.length + 4);
    longer.set(b);
    expect(() => openLexicon(longer)).toThrow("expected");
    // A non-ASCII byte in the meta block (the last bytes before padding).
    const metaEnd = b.lastIndexOf("}".charCodeAt(0));
    expect(() => openLexicon(edit((c) => (c[metaEnd] = 0xc3)))).toThrow("not ASCII");
  });
  test("WP-ENG-02 INT-01: a corrupt automaton or record is refused when opened", () => {
    const b = encodeLexicon(sample).bytes;
    const h = new Uint32Array(b.slice(0, HEADER_WORDS * 4).buffer);
    const c = {
      nAlphabet: h[2] ?? 0,
      nNodes: h[3] ?? 0,
      nEdges: h[4] ?? 0,
      nKeys: h[5] ?? 0,
      nRecords: h[6] ?? 0,
      metaBytes: h[7] ?? 0,
      pieceUnits: h[8] ?? 0,
      nSyllables: h[9] ?? 0,
    };
    const l = layout(c);
    const get = (x: Uint8Array, s: Section, i: number, size: 1 | 4 = 4): number =>
      size === 1
        ? (x[s.offset + i] ?? 0)
        : new DataView(x.buffer).getUint32(s.offset + 4 * i, true);
    const put = (s: Section, i: number, v: number, size: 1 | 4 = 4): Uint8Array => {
      const x = b.slice();
      if (size === 1) x[s.offset + i] = v;
      else new DataView(x.buffer).setUint32(s.offset + 4 * i, v, true);
      return x;
    };
    const putHalf = (s: Section, i: number, v: number): Uint8Array => {
      const x = b.slice();
      new DataView(x.buffer).setUint16(s.offset + 2 * i, v, true);
      return x;
    };
    const split =
      Array.from({ length: c.nRecords }, (_, r) => 3 * r + 2).find(
        (i) => (get(b, l.records, i) & SPLIT_FLAG) !== 0,
      ) ?? 0;
    const rootEnd = get(b, l.nodeFirst, 1);
    // A non-root node with an edge, to point it at itself.
    const node = Array.from({ length: c.nNodes }, (_, n) => n).find(
      (n) => n > 0 && get(b, l.nodeFirst, n + 1) > get(b, l.nodeFirst, n),
    );
    const its = get(b, l.nodeFirst, node ?? 0);
    const cases: [string, Uint8Array][] = [
      ["alphabet order", put(l.alphabet, 1, get(b, l.alphabet, 0))],
      ["alphabet symbol", put(l.alphabet, c.nAlphabet - 1, 0x110000)],
      ["node offsets", put(l.nodeFirst, 0, 1)],
      ["node 1 final flag", put(l.nodeFinal, 1, 2, 1)],
      ["edge 0 target", put(l.edgeTarget, 0, 0)],
      [`edge ${its} target`, put(l.edgeTarget, its, node ?? 0)],
      [
        `edge ${rootEnd - 1} skip`,
        put(l.edgeSkip, rootEnd - 1, get(b, l.edgeSkip, rootEnd - 1) + 1),
      ],
      ["key offsets", put(l.keyFirst, 0, 1)],
      ["record 0 weight", put(l.records, 0, 1 | (3 << 4))],
      ["record 0 id", put(l.records, 1, (6 << 29) >>> 0)],
      ["record 0 info", put(l.records, 2, 7 << 16)],
      // Bits 27–31 are reserved; bit 26 is parity-only (ADR-049).
      ["record 0 info", put(l.records, 2, get(b, l.records, 2) | (1 << 27))],
      ["record 0 language set", put(l.records, 2, 0xffff)],
      // R-WGT-090: a record that says it has no syllables after all.
      ["syllable count", put(l.records, split, get(b, l.records, split) & ~SPLIT_FLAG)],
      ["syllable 0 piece", putHalf(l.syllables, 0, 0xffff)],
      ["piece text", putHalf(l.pieceText, c.pieceUnits - 1, 0x2a)],
    ];
    for (const [what, x] of cases)
      expect(() => openLexicon(x)).toThrow(`corrupt artefact (${what})`);
    const marked = openLexicon(put(l.records, 2, get(b, l.records, 2) | (1 << 26)));
    expect(marked.readings(marked.keyList()[0] ?? "")[0]?.parityOnly).toBe(true);
  });

  test("WP-ENG-02 INT-01: after any one byte changes, opening throws or lookups end", async () => {
    const b = encodeLexicon(sample).bytes;
    const keys = [...sample.keys(), "دلو", "کہہ", "x"];
    await fc.assert(
      fc.property(
        fc.integer({ min: HEADER_WORDS * 4, max: b.length - 1 }),
        fc.integer({ min: 1, max: 255 }),
        (at, mask) => {
          const x = b.slice();
          x[at] = (x[at] ?? 0) ^ mask;
          let lex: ReturnType<typeof openLexicon>;
          try {
            lex = openLexicon(x);
          } catch (e) {
            expect(String(e)).toContain("lexicon:");
            return;
          }
          for (const k of keys) lex.readings(k);
          lex.keyList();
        },
      ),
      { numRuns: 2000, seed: 20261211 },
    );
  });

  test("WP-ENG-02: unsorted keys are refused", () => {
    expect(() => automaton(["ب", "ا"], true)).toThrow("not sorted");
    expect(() => automaton(["ا", "ا"], true)).toThrow("not sorted");
  });

  const keySets = fc
    .uniqueArray(
      fc.string({
        unit: fc.constantFrom("ا", "ب", "ت", "ں", "ھ", "ی"),
        minLength: 1,
        maxLength: 7,
      }),
      {
        minLength: 1,
        maxLength: 60,
      },
    )
    .map((ks) => ks.sort());
  test("WP-ENG-02: every key is found at its rank in sorted order, and nothing else (property)", async () => {
    await fc.assert(
      fc.property(
        keySets,
        fc.array(
          fc.string({ unit: fc.constantFrom("ا", "ب", "ت", "ں", "ھ", "ی", "ج"), maxLength: 8 }),
        ),
        (keys, probes) => {
          const readings = new Map(
            keys.map((k, i) => [
              k,
              [
                {
                  weight: "=",
                  id: `m:${i + 1}`,
                  source: "base" as const,
                  language: "",
                  sense: 0,
                  viaParent: false,
                  shadowed: false,
                  parityOnly: false,
                  syllables: null,
                },
              ],
            ]),
          );
          for (const minimise of [true, false]) {
            const lex = openLexicon(encodeLexicon(readings, minimise).bytes);
            expect(lex.keyList()).toEqual(keys);
            keys.forEach((k, i) => {
              expect(lex.find(k)).toBe(i);
              expect(lex.readings(k)[0]?.id).toBe(`m:${i + 1}`);
            });
            for (const p of probes) expect(lex.find(p)).toBe(keys.indexOf(p));
          }
        },
      ),
      { seed: 20261207, numRuns: 300 },
    );
  });
  test("WP-ENG-02: minimising shares suffixes and never adds nodes (property)", async () => {
    await fc.assert(
      fc.property(keySets, (keys) => {
        expect(automaton(keys, true).nodes.length).toBeLessThanOrEqual(
          automaton(keys, false).nodes.length,
        );
      }),
      { seed: 20261207, numRuns: 200 },
    );
    // Root, then three branches of three nodes: 10 in the trie. Shared: the
    // final node, the ت before it, ی (from ب and ت) and ب (from ا): 5.
    expect(automaton(["ابت", "بیت", "تیت"], false).nodes.length).toBe(10);
    expect(automaton(["ابت", "بیت", "تیت"], true).nodes.length).toBe(5);
  });
});

describe("R-LEX-001: lookup differences from legacy and their causes", () => {
  const rows = [
    row("m:1", "دل", { syllables: "دل" }),
    row("m:2", "دل", { sense: 1, syllables: "دِل" }),
    row("p:3", "دلوں", { parent: "", syllables: "دِ+لوں" }),
    row("e:4", "کہ", { codes: "-|=" }),
  ];
  const look = (key: string, ids: string, codes: string, word = key): LegacyLookup => ({
    key,
    word,
    ids,
    codes,
  });
  const cause = (l: LegacyLookup, changed: readonly string[] = []): string => {
    const [d] = compareLookups(keyReadings(rows), [l], rows);
    return d === undefined ? "same" : differenceCause(d, l, rows, new Set(changed));
  };
  test("R-LEX-001: an exception's id counts once however many codes it has", () => {
    expect(cause(look("کہ", "-4", "-|="))).toBe("same");
    expect(cause(look("کہ", "-4,-4", "-|="))).toBe("unexplained");
  });
  test("R-LEX-001: each cause, and the cases that stay unexplained", () => {
    expect(cause(look("دل", "9", "==", "دلل"))).toBe("token");
    expect(cause(look("دل", "9", "=-"), ["دل"])).toBe("key");
    // Legacy also read m:5, which the migration dropped or held.
    expect(cause(look("دل", "1,5,2", "=|=|="))).toBe("removed");
    // Legacy's only row is gone; a later source is visible now.
    expect(cause(look("دل", "7", "-"))).toBe("removed");
    // A plural dropped as an exact duplicate repeats its base id and code.
    expect(cause(look("دلوں", "8,8", "-x|-x"))).toBe("removed");
    expect(cause(look("دل", "1,2", "=|-"))).toBe("weight");
    // A removed row does not excuse a weight change in a row both read.
    expect(cause(look("دل", "1,5,2", "-|=|-"))).toBe("unexplained");
    // Nor a row legacy never read.
    expect(cause(look("دل", "1", "="))).toBe("unexplained");
  });
  test("R-LEX-001: legacy-readings.tsv round-trips and refuses malformed rows", () => {
    const ls = [
      look("دل", "1,2", "=|="),
      look("ب", "", "!NullReferenceException"),
      look("کہ", "-4", "-|=X"),
    ];
    // Sorted by key: ب (U+0628), دل (U+062F), کہ (U+06A9).
    expect(readLegacyLookups(legacyLookupsFile(ls)).map((l) => l.key)).toEqual(["ب", "دل", "کہ"]);
    expect(readLegacyLookups(legacyLookupsFile(ls))).toContainEqual(look("کہ", "-4", "-|=X"));
    const header = "key\tword\tids\tcodes\n";
    expect(() => readLegacyLookups("key\tids\n")).toThrow("header");
    expect(() => readLegacyLookups(`${header}دل\tدل\t1\n`)).toThrow("four columns");
    expect(() => readLegacyLookups(`${header}دل\tدل\t1,a\t=\n`)).toThrow('ids "1,a"');
    expect(() => readLegacyLookups(`${header}دل\tدل\t1\t=\nدل\tدل\t1\t=\n`)).toThrow("twice");
  });
});

describe("WP-ENG-02: the committed lexicon (QR-06)", async () => {
  const rows = await readLexicon(join(ROOT, "data", "lexicon"));
  const readings = keyReadings(rows);
  const built = encodeLexicon(readings);
  const lex = openLexicon(built.bytes);

  test("WP-ENG-02: every key reads back its readings", () => {
    expect(lex.keys).toBe(readings.size);
    // Every single word of the lexicon, and besides them only ں variants.
    const words = new Set(rows.map((r) => r.key).filter((k) => !k.includes(" ")));
    expect([...words].filter((k) => !readings.has(k))).toEqual([]);
    for (const [key, rs] of readings)
      if (!words.has(key)) expect(rs.every((r) => r.source === "noon-ghunna")).toBe(true);
    const bad: string[] = [];
    for (const [key, rs] of readings) {
      const got = lex.readings(key);
      if (
        got.length !== rs.length ||
        got.some((r, i) => r.weight !== rs[i]?.weight || r.id !== rs[i]?.id)
      )
        bad.push(key);
    }
    expect(bad).toEqual([]);
  });
  test("WP-ENG-02: the artefact is within the QR-06 budget after brotli", () => {
    expect(brotliSize(built.bytes)).toBeLessThanOrEqual(LEXICON_BUDGET);
  }, 60_000);
  test("R-LEX-001, R-LEX-060: every key legacy can look up agrees with the oracle or has a known cause", () => {
    const legacy = readLegacyLookups(
      readFileSync(join(ROOT, "data", "lexicon", "migration", "legacy-readings.tsv"), "utf8"),
    );
    const changed = new Set(
      readFileSync(join(ROOT, "data", "lexicon", "migration", "changed-keys.tsv"), "utf8")
        .trim()
        .split("\n")
        .slice(1)
        .map((l) => l.split("\t")[2] ?? ""),
    );
    const byKey = new Map(legacy.map((l) => [l.key, l]));
    // The file holds exactly the keys of legacy's dictionary, the ones the
    // generator sends to the oracle (legacyKeys).
    expect(legacy.map((l) => l.key).sort()).toEqual(legacyKeys(readings));
    const diffs = compareLookups(readings, legacy, rows);
    const causes = new Map<string, string[]>();
    for (const d of diffs) {
      const l = byKey.get(d.key);
      if (l === undefined) throw new Error(d.key);
      const c = differenceCause(d, l, rows, changed);
      (causes.get(c) ?? causes.set(c, []).get(c))?.push(
        `${d.key}: legacy ${d.legacy}, built ${d.built}`,
      );
    }
    expect(causes.get("unexplained") ?? []).toEqual([]);
    // Weight differences are exactly the L-12 warning legacy could not read
    // (m:36620, language in HTML markup).
    expect(causes.get("weight") ?? []).toEqual(["عربی: legacy 36620 --x, built 36620 --="]);
    expect(diffs.length).toBeLessThan(legacy.length / 100);
    // About 6 s on a laptop, over bun's 5 s default under load.
  }, 60_000);
});

describe("R-CRW-012, L-06: a plural or a variant has its base's languages", async () => {
  const readings = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
  test("every row with a parent, against the TSV; every other row has its own", () => {
    const table = new Map<string, { language: string; kind: string; parent: string }>();
    const dir = join(ROOT, "data", "lexicon");
    for (const f of readdirSync(dir).filter((x) => /^u.*\.tsv$/.test(x))) {
      const [head = "", ...lines] = readFileSync(join(dir, f), "utf8").trimEnd().split("\n");
      const cols = head.split("\t");
      const cell = (l: string[], c: string): string => l[cols.indexOf(c)] ?? "";
      for (const l of lines.map((x) => x.split("\t")))
        table.set(cell(l, "id"), {
          language: cell(l, "language"),
          kind: cell(l, "kind"),
          parent: cell(l, "parent"),
        });
    }
    let forms = 0;
    for (const [key, rs] of readings)
      for (const r of rs) {
        const row = table.get(r.id);
        if (!row) continue;
        const form = row.kind === "plural" || row.kind === "variation";
        const want = form ? (table.get(row.parent)?.language ?? "") : row.language;
        if (form && want !== "") forms++;
        if (r.language !== want) expect([key, r.id, r.language]).toEqual([key, r.id, want]);
      }
    expect(forms).toBeGreaterThan(10_000);
  });
});
