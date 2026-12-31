// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-10 (#34): the unknown-word model (R-G2P-001, ADR-009), its
// training, and what the improved profile does with its guesses.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import {
  END,
  FIRST_GRAPHONE,
  G2P_HEADER_WORDS,
  type G2pModel,
  guess,
  guessCode,
  guessCost,
  MAX_CHUNKS,
  MAX_LETTERS,
  openG2p,
  packChunk,
  quietVav,
  START,
  SURE_GUESS,
  unpackChunk,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import {
  CHUNKS,
  G2P_BUDGET,
  learnAlignment,
  lemmaGroups,
  partOf,
  trainG2p,
  type TrainingWord,
  trainingWords,
} from "../src/g2p/index.ts";
import { brotliSize, encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { built, ROOT, rows } from "./dictionaries.ts";

const readings = keyReadings(rows);
const words = trainingWords(readings);
const groups = lemmaGroups(words, readings, rows);
const part = (p: string): TrainingWord[] =>
  words.filter((w) => partOf(groups.get(w.key) ?? "") === p);
const train = part("train");
const trained = trainG2p(train);
const model: G2pModel = openG2p(trained.bytes);
const shipped = trainG2p(words);

describe("R-G2P-001: the split keeps every form of a word in one part", () => {
  test("the parts cover the words once, near 80/10/10", () => {
    const [v, t] = [part("validation").length, part("test").length];
    expect(train.length + v + t).toBe(words.length);
    for (const n of [v, t]) {
      expect(n / words.length).toBeGreaterThan(0.08);
      expect(n / words.length).toBeLessThan(0.12);
    }
  });

  test("a row and its parent, and a derived form and its stem, share a group", () => {
    const keyOf = new Map(rows.map((r) => [r.id, r.key]));
    let checked = 0;
    for (const r of rows) {
      const p = keyOf.get(r.parent);
      if (p === undefined || !groups.has(r.key) || !groups.has(p)) continue;
      expect(groups.get(r.key)).toBe(groups.get(p) ?? "");
      checked++;
    }
    expect(checked).toBeGreaterThan(5000);
    // No parent row joins these two: کتابی derives from کتاب (R-LEX-020).
    expect(groups.get("کتابی")).toBe(groups.get("کتاب") ?? "");
    expect(groups.get("کتاب")).not.toBe(groups.get("مکان") ?? "");
  });
});

describe("R-G2P-001: alignment puts a weight on the letter that ends its syllable", () => {
  const aligner = learnAlignment(
    train.flatMap((w) =>
      w.weights.map((weight) => ({
        letters: Array.from(w.key),
        weight,
        count: 1 / w.weights.length,
      })),
    ),
  );
  const cases: [string, string, string[]][] = [
    ["کتاب", "-=-", ["-", "", "=", "-"]],
    ["شوخی", "=x", ["", "=", "", "x"]],
    ["بھولا", "=x", ["", "", "=", "", "x"]],
    ["انتظار", "=-=-", ["", "=", "-", "", "=", "-"]],
  ];
  for (const [word, weight, want] of cases)
    test(`${word} ${weight}`, () => {
      expect(aligner.align(Array.from(word), weight)).toEqual(want);
    });

  test("an alignment spells the weights; impossible weights give none", () => {
    for (const w of train.slice(0, 2000))
      for (const x of w.weights) {
        const a = aligner.align(Array.from(w.key), x);
        if (a !== null) expect(a.join("")).toBe(x);
      }
    expect(aligner.align(["ک"], "===")).toBeNull();
    expect(aligner.align([], "=")).toBeNull();
  });
});

describe("R-G2P-001: the artefact", () => {
  test("training is deterministic and within its budget", () => {
    expect(trainG2p(train).bytes).toEqual(trained.bytes);
    expect(brotliSize(shipped.bytes)).toBeLessThanOrEqual(G2P_BUDGET);
    expect(shipped.skipped).toEqual([]);
  });

  test("every chunk packs and unpacks; other numbers are refused", () => {
    for (const c of CHUNKS) expect(unpackChunk(packChunk(c))).toBe(c);
    for (const n of [3, 4, 1 | (3 << 2), 1 | (1 << 5)]) expect(unpackChunk(n)).toBeNull();
    expect(() => packChunk("===")).toThrow("too long");
    expect(() => packChunk("?")).toThrow("chunk");
  });

  test("a corrupt artefact is refused when it is opened", () => {
    const edit = (f: (u: Uint32Array) => void): Uint8Array => {
      const b = trained.bytes.slice();
      f(new Uint32Array(b.buffer));
      return b;
    };
    expect(() => openG2p(new Uint8Array(8))).toThrow("truncated header");
    expect(() => openG2p(edit((u) => void (u[0] = 1)))).toThrow("not an unknown-word model");
    expect(() => openG2p(edit((u) => void (u[1] = 9)))).toThrow("format 9, expected 1");
    expect(() => openG2p(trained.bytes.subarray(0, -4))).toThrow("expected");
    expect(() => openG2p(edit((u) => void (u[5] = (u[5] ?? 0) + 2)))).toThrow("expected");
    const unigram = G2P_HEADER_WORDS;
    expect(() => openG2p(edit((u) => void (u[unigram + END] = 0)))).toThrow("unigram");
    const offsets = unigram + trained.graphones + FIRST_GRAPHONE;
    expect(() => openG2p(edit((u) => void (u[offsets + 1] = 2 ** 31)))).toThrow("bigram offsets");
    // Read from an unaligned view, as a slice of a larger buffer may be.
    const shifted = new Uint8Array(trained.bytes.length + 1);
    shifted.set(trained.bytes, 1);
    expect(openG2p(shifted.subarray(1)).read(["د", "ل"])).toEqual(model.read(["د", "ل"]));
  });

  test("random damage is refused or still reads words without failing", () => {
    let refused = 0;
    for (let i = 0; i < 300; i++) {
      const b = trained.bytes.slice();
      const at = (i * 7919) % b.length;
      b[at] = (b[at] ?? 0) ^ (1 << (i % 8));
      let m: G2pModel;
      try {
        m = openG2p(b);
      } catch (e) {
        expect((e as Error).message).toStartWith("g2p: ");
        refused++;
        continue;
      }
      for (const r of m.read(Array.from("انتظار"))) expect(Number.isFinite(r.p)).toBe(true);
    }
    expect(refused).toBeGreaterThan(0);
  });
});

describe("R-G2P-001: probabilities", () => {
  // Written apart from the engine: every way to share the weights, each
  // probability from counts kept in maps (Witten and Bell's interpolation).
  const few: TrainingWord[] = [
    { key: "دل", weights: ["="] },
    { key: "دلا", weights: ["-=", "=="] },
    { key: "لاد", weights: ["=-"] },
    { key: "ادا", weights: ["-="] },
  ];
  const small = trainG2p(few);
  const reader = openG2p(small.bytes);
  const aligner = learnAlignment(
    few.flatMap((w) =>
      w.weights.map((weight) => ({
        letters: Array.from(w.key),
        weight,
        count: 1 / w.weights.length,
      })),
    ),
  );
  const spelt = few.flatMap((w) =>
    w.weights.map((x) => {
      const a = aligner.align(Array.from(w.key), x);
      if (a === null) throw new Error("does not align");
      return ["^", ...Array.from(w.key, (l, i) => l + (a[i] ?? "")), "$"];
    }),
  );
  const inventory = [...new Set(spelt.flatMap((s) => s.slice(1, -1)))];
  const p = (history: string[], g: string): number => {
    const next: string[] = [];
    for (const s of spelt)
      for (let i = 1; i < s.length; i++)
        if (i >= history.length && history.every((h, k) => s[i - history.length + k] === h))
          next.push(s[i] ?? "");
    const types = history.length === 0 ? inventory.length + 1 : new Set(next).size;
    const back = history.length === 0 ? 1 / (inventory.length + 1) : p(history.slice(1), g);
    if (types === 0) return back;
    return (next.filter((x) => x === g).length + types * back) / (next.length + types);
  };

  test("equal a direct count over every alignment", () => {
    for (const word of ["دل", "لا", "دلا", "اد"]) {
      const want = new Map<string, number>();
      const go = (i: number, path: string[], q: number): void => {
        const letter = Array.from(word)[i];
        if (letter === undefined) {
          const w = path
            .slice(1)
            .map((g) => g.slice(1))
            .join("");
          if (w !== "") want.set(w, (want.get(w) ?? 0) + q * p(path.slice(-2), "$"));
          return;
        }
        for (const g of inventory)
          if (g.startsWith(letter)) go(i + 1, [...path, g], q * p(path.slice(-2), g));
      };
      go(0, ["^"], 1);
      const got = reader.read(Array.from(word));
      expect(got.length).toBeGreaterThan(0);
      for (const r of got) expect(r.p).toBeCloseTo(want.get(r.weight) ?? -1, 12);
      expect(got.map((r) => r.p)).toEqual(got.map((r) => r.p).toSorted((a, b) => b - a));
    }
  });

  test("a letter never seen, no letters, or too many give no reading", () => {
    expect(reader.read(["ک"])).toEqual([]);
    expect(reader.read([])).toEqual([]);
    expect(model.read(Array.from("ا".repeat(MAX_LETTERS))).length).toBeGreaterThan(0);
    expect(model.read(Array.from("ا".repeat(MAX_LETTERS + 1)))).toEqual([]);
  });

  test("the cost is -log2 p to the nearest whole bit, at most 7", () => {
    for (let i = 1; i <= 1000; i++) {
      const q = i / 1000;
      expect(guessCost(q)).toBe(Math.min(7, Math.round(Math.log2(1 / q))));
    }
    expect(guessCost(0)).toBe(7);
  });
});

describe("BM-ACC-04: the model beats the letter counts on validation words", () => {
  test("R-G2P-001 first guess at least 65%, among three 88%; legacy under 50%", () => {
    const v = part("validation");
    const right = (read: (k: string) => string[]): number =>
      v.filter((w) => read(w.key).some((x) => w.weights.includes(x))).length / v.length;
    expect(right((k) => [guess(model, k, [], 1)[0]?.weight ?? ""])).toBeGreaterThan(0.65);
    expect(
      right((k) =>
        guess(model, k, [], 1)
          .slice(0, 3)
          .map((g) => g.weight),
      ),
    ).toBeGreaterThan(0.88);
    expect(right((k) => [guessCode(k)])).toBeLessThan(0.5);
  });
});

describe("R-WGT-080: the quiet و in a guessed word", () => {
  test("is found after خ before ا or ی, and before a gliding ئ", () => {
    const at = (w: string): [number, string][][] => quietVav(Array.from(w)).map((m) => [...m]);
    for (const w of ["خواب", "خویش"])
      expect(at(w)).toEqual([
        [
          [0, "silent"],
          [1, "silent"],
        ],
      ]);
    for (const w of ["ہوئی", "ہوئے"])
      expect(at(w)).toEqual([
        [
          [0, "short"],
          [1, "silent"],
        ],
      ]);
    for (const w of ["خوب", "خود", "جواب", "ہوا", "وئی", "آئی", "سوئم"]) expect(at(w)).toEqual([]);
  });

  test("the reading is always offered and names the rule", () => {
    const want: [string, string][] = [
      ["خواب", "=-"],
      ["ہوئی", "-x"],
    ];
    // Without any word like them, the model still has to offer it.
    const blind = openG2p(
      trainG2p(train.filter((w) => quietVav(Array.from(w.key)).length === 0)).bytes,
    );
    for (const m of [model, blind])
      for (const [word, weight] of want) {
        const r = guess(m, word, [], 1).find((g) => g.weight === weight);
        expect(r?.rules).toEqual(["R-G2P-001", "R-WGT-080"]);
      }
    expect(guess(model, "جواب", [], 1).some((g) => g.rules.includes("R-WGT-080"))).toBe(false);
  });
});

describe("R-WGT-070: typed shadda in a guessed word", () => {
  test("doubles the letter; the undoubled reading costs licence.tashdid_dropped", () => {
    // ٹپّل: no such word in the lexicon.
    const plain = guess(model, "بطل", [], 1);
    const one = guess(model, "بطل", [1], 1);
    const doubled = one.filter((g) => g.rules.includes("R-WGT-070"));
    expect(doubled.length).toBeGreaterThan(0);
    // The first copy closes a syllable and the second opens one.
    for (const g of doubled) expect(g.weight).toMatch(/^-?=[-=x]/);
    const top = plain[0];
    const undoubled = one.find((g) => g.weight === top?.weight && g.rules.length === 1);
    if (undoubled) expect(undoubled.cost).toBe((top?.cost ?? 0) + 1);
    const dear = guess(model, "بطل", [1], 8);
    expect(dear[0]?.rules).toContain("R-WGT-070");
  });
});

describe("R-WGT-070 and R-WGT-080 on one word", () => {
  test("a و typed with a shadda ends a long syllable, so it is not the quiet و", () => {
    const asked: [string, ReadonlyMap<number, string> | undefined][] = [];
    const spy: G2pModel = {
      graphones: 1,
      read: (letters, rules) => {
        asked.push([letters.join(""), rules]);
        return model.read(letters, rules);
      },
    };
    guess(spy, "ہوئی", [1], 1);
    const doubled = asked.filter(([w]) => w === "ہووئی");
    expect(doubled.length).toBeGreaterThan(0);
    for (const [, rules] of doubled) expect(rules?.get(1)).toBe("long");
    // A shadda elsewhere leaves the rule as it is.
    const both = guess(model, "خوابل", [3], 1).filter((g) => g.rules.includes("R-WGT-070"));
    expect(both.some((g) => g.rules.includes("R-WGT-080"))).toBe(true);
  });
});

describe("R-G2P-001: the improved profile", () => {
  const catalogue: unknown = JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  );
  const lexicon = encodeLexicon(readings).bytes;
  const engine = createEngine({ lexicon, catalogue, g2p: shipped.bytes });
  const none = createEngine({ lexicon, catalogue });
  // A word the lexicon does not have, in the place of دل in Ghalib's line.
  const UNKNOWN = "ژپ";
  const LINE = `${UNKNOWN}ِ ناداں تجھے ہوا کیا ہے`;

  test("guesses only words no other source reads, and says so (FR-TAQ-07)", () => {
    expect(built.find(UNKNOWN)).toBe(-1);
    const r = engine.scanLine(LINE);
    expect(r.words[0]?.confidence).toBe("model");
    for (const x of r.words[0]?.readings ?? []) {
      expect(x.source).toBe("g2p");
      expect(x.entryIds).toEqual([]);
      expect(x.rules[0]).toBe("R-G2P-001");
      expect(x.cost).toBeGreaterThanOrEqual(1);
    }
    expect(r.words.slice(1).every((w) => w.confidence !== "model")).toBe(true);
    expect(r.diagnostics.map((d) => d.code)).toEqual(["lex.guessed_word"]);
    expect(r.level).toBe("fits");
    expect(r.matches[0]?.metreId).toBe(
      engine.scanLine("دلِ ناداں تجھے ہوا کیا ہے").matches[0]?.metreId ?? "",
    );
  });

  test("without a model, or with it switched off, such a line is not checked", () => {
    for (const r of [none.scanLine(LINE), engine.scanLine(LINE, { lookupModel: false })]) {
      expect(r.level).toBe("notChecked");
      expect(r.diagnostics.map((d) => d.code)).toEqual(["lex.unknown_word"]);
    }
    expect(none.versions.g2p).toBeNull();
    expect(engine.versions.g2p).toMatch(/^[0-9a-f]{14}$/);
  });

  test("a line of known words gives the same result with and without the model", () => {
    const strip = (r: object): object => ({ ...r, versions: null });
    for (const l of ["ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے", "میں کل بازار گیا تھا"])
      expect(strip(engine.scanLine(l))).toEqual(strip(none.scanLine(l)));
  });

  test("the parity profile never uses it", () => {
    const o = { profile: "parity" } as const;
    expect(engine.scanLine(LINE, o).words).toEqual(none.scanLine(LINE, o).words);
  });

  test("R-RNK-040: no fit on a guess is not checked; confirmed by the user, it does not fit", () => {
    const prose = `${UNKNOWN} میں کتاب پڑھنے والے لوگوں کی تعداد بہت کم ہوتی جا رہی ہے`;
    const r = engine.scanLine(prose);
    expect(r.level).toBe("notChecked");
    expect(r.matches).toEqual([]);
    // One guess: والے is a form of والا (R-LEX-025).
    expect(r.diagnostics.map((d) => d.code)).toEqual(["lex.guessed_word", "lex.guess_unfit"]);
    const word = r.words.findIndex((w) => w.surface === UNKNOWN);
    expect(engine.scanLine(prose, {}, [{ word, reading: 0 }]).level).toBe("noFit");
  });

  test("R-RNK-040: a fit only on an unlikely guess is not sure, unless the user chose it", () => {
    // Ghalib 40:240. It fits only with جانکاہئ as `==x`, which the model ranks low.
    const line = "کہیں حقیقتِ جانکاہئِ مرض لکھیے";
    const r = engine.scanLine(line);
    expect(r.level).toBe("notSure");
    const reading = r.matches[0]?.path?.[2] ?? -1;
    expect(r.words[2]?.readings[reading]?.weights).toBe("==x");
    expect((r.words[2]?.readings[reading]?.cost ?? 0) - 1).toBeGreaterThan(SURE_GUESS);
    expect(engine.scanLine(line, {}, [{ word: 2, reading }]).level).toBe("fits");
  });

  test("R-LEX-070 R-RNK-040: a weight the user gives is no guess, in the line or the poem", () => {
    const line = "کہیں حقیقتِ جانکاہئِ مرض لکھیے";
    const own = { ownWords: [{ word: "جانکاہئ", weights: "==-" }] };
    expect(engine.scanLine(line, {}, [{ word: 2, weights: "==-" }]).level).toBe("fits");
    expect(engine.scanLine(line, own).level).toBe("fits");
    // A weight that is none settles nothing.
    expect(engine.scanLine(line, {}, [{ word: 2, weights: "12" }]).level).toBe("notSure");
  });

  test("R-WGT-070: a typed shadda is found after letters the key folds", () => {
    // ۓ is two letters in the key; ي and ك are the Arabic forms of ی and ک.
    for (const word of ["ژپۓلّہ", "ژيپّل", "ژكپّل"]) {
      const w = engine.scanLine(word).words[0];
      expect(w?.confidence).toBe("model");
      expect(w?.readings.some((r) => r.rules.includes("R-WGT-070"))).toBe(true);
    }
  });

  test("R-CRW-011: izafat written as a hamza on a guessed word joins it to the next", () => {
    const r = engine.scanLine("ژپیدۂ دل", {});
    expect(r.words[0]?.confidence).toBe("model");
    expect(r.words[0]?.readings[0]?.rules).toEqual(["R-G2P-001", "R-NRM-014"]);
    // کئ, for کئی: the lexicon has the word, so it is not guessed.
    expect(engine.scanLine("کئ دل").words[0]?.readings).toEqual([]);
  });
});

test("the graphone IDs before the letters are the start and the end", () => {
  expect([START, END, FIRST_GRAPHONE]).toEqual([0, 1, 2]);
  expect(CHUNKS.length).toBeLessThanOrEqual(MAX_CHUNKS);
});
