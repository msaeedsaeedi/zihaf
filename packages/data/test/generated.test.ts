// SPDX-License-Identifier: GPL-2.0-only
// Generated corpora (WP-QA-03; §11 "Generated corpora"): metre forms, the
// tiling generator and the corruption generator, on hand-made words whose
// weights are given, so the expected lines are worked out by hand.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, PROFILES } from "@zihaf/engine";
import { patternFeet } from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { mulberry32, readTable } from "../src/corpus/index.ts";
import { generate, vocabulary } from "../src/generated/run.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";
import {
  acceptedForms,
  corruptLine,
  fitsForm,
  formsOf,
  tile,
  type Word,
} from "../src/generated/index.ts";

const metre = (pattern: string, variants: string[] = []) => ({
  id: "m",
  pattern,
  variants: variants as ("final_short" | "caesura_short")[],
});

describe("forms of a metre (R-MTR-002..004)", () => {
  test("the pattern alone, with feet joined and the caesura as a segment break", () => {
    expect(formsOf(metre("-===/-==="))).toEqual([{ form: "base", segments: ["-===-==="] }]);
    expect(formsOf(metre("=-=/-===+=-=/-==="))).toEqual([
      { form: "base", segments: ["=-=-===", "=-=-==="] },
    ]);
  });
  test("each listed variant adds a form; its extra short is S, which only - fills", () => {
    expect(formsOf(metre("=-=/-===+=-=/-===", ["final_short", "caesura_short"]))).toEqual([
      { form: "base", segments: ["=-=-===", "=-=-==="] },
      { form: "final_short", segments: ["=-=-===", "=-=-===S"] },
      { form: "caesura_short", segments: ["=-=-===S", "=-=-==="] },
      { form: "both", segments: ["=-=-===S", "=-=-===S"] },
    ]);
  });
  test("caesura_short in a metre without a caesura adds nothing", () => {
    expect(formsOf(metre("-===", ["caesura_short"])).map((f) => f.form)).toEqual(["base"]);
  });
  test("R-MTR-020: a Hindi or zamzama (=) becomes L; other tokens are refused", () => {
    expect(formsOf(metre("=(=)/=(=)/=", ["final_short"]))).toEqual([
      { form: "base", segments: ["=L=L="] },
      { form: "final_short", segments: ["=L=L=S"] },
    ]);
    expect(() => formsOf(metre("=(-)/="))).toThrow("pattern");
    expect(() => formsOf(metre("=(=/="))).toThrow("pattern");
    expect(() => formsOf(metre("=L/="))).toThrow("pattern");
  });
  test("R-MTR-020: L fits = or two shorts, never one short or a split across L and =", () => {
    expect(fitsForm("=", "L")).toBe(true);
    expect(fitsForm("--", "L")).toBe(true);
    expect(fitsForm("xx", "L")).toBe(true);
    expect(fitsForm("x", "L")).toBe(true);
    expect(fitsForm("-", "L")).toBe(false);
    expect(fitsForm("=-", "L")).toBe(false);
    expect(fitsForm("---", "L")).toBe(false);
    expect(fitsForm("=--==", "=L==")).toBe(true);
    expect(fitsForm("=-=-=", "=L==")).toBe(false);
    expect(fitsForm("=---=", "=L=")).toBe(false);
    expect(fitsForm("==--", "=L=")).toBe(false);
  });
});

describe("forms a profile accepts (R-MTR-002, R-MTR-003)", () => {
  test("parity accepts both extra shorts in every metre; improved only those listed", () => {
    const m = metre("=-=/-===+=-=/-===");
    expect(acceptedForms(m, "parity").map((f) => f.form)).toEqual([
      "base",
      "final_short",
      "caesura_short",
      "both",
    ]);
    expect(acceptedForms(m, "improved").map((f) => f.form)).toEqual(["base"]);
    expect(acceptedForms(metre("-===", ["final_short"]), "improved").map((f) => f.form)).toEqual([
      "base",
      "final_short",
    ]);
  });
});

describe("fitting weights to a form", () => {
  test("x fills = and -, but not S; S takes only -", () => {
    expect(fitsForm("x=x=", "-===")).toBe(true);
    expect(fitsForm("-=-", "-=S")).toBe(true);
    expect(fitsForm("-=x", "-=S")).toBe(false);
    expect(fitsForm("-==", "-===")).toBe(false);
    expect(fitsForm("==", "-=")).toBe(false);
  });
  test("leniently, x fills S too: the test for a line broken by construction", () => {
    expect(fitsForm("-=x", "-=S", true)).toBe(true);
    expect(fitsForm("-==", "-=S", true)).toBe(false);
  });
});

// Weights: ab -=, c =, d x, e -, fg ==, h =-.
const VOCAB: Word[] = [
  { text: "ab", weights: "-=" },
  { text: "c", weights: "=" },
  { text: "d", weights: "x" },
  { text: "e", weights: "-" },
  { text: "fg", weights: "==" },
  { text: "h", weights: "=-" },
];
const weightsOf = (words: readonly Word[]): string => words.map((w) => w.weights).join("");

describe("tiling", () => {
  test("every tiling fits its form segment by segment, a word boundary at each caesura", () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const out = tile(["-===", "=-S"], VOCAB, rng);
      expect(out).not.toBeNull();
      const [first, second] = out ?? [];
      expect(fitsForm(weightsOf(first ?? []), "-===")).toBe(true);
      expect(fitsForm(weightsOf(second ?? []), "=-S")).toBe(true);
    }
  });
  test("an extra short S is never filled by an x word", () => {
    const rng = mulberry32(3);
    const onlyX: Word[] = [{ text: "d", weights: "x" }];
    expect(tile(["xS"], onlyX, rng)).toBeNull();
  });
  test("no vocabulary that fits: null, not a wrong line", () => {
    expect(tile(["-=-="], [{ text: "c", weights: "=" }], mulberry32(1))).toBeNull();
  });
  test("the same seed gives the same lines", () => {
    const a = tile(["-===-==="], VOCAB, mulberry32(42));
    const b = tile(["-===-==="], VOCAB, mulberry32(42));
    expect(a).toEqual(b);
  });
});

describe("corruption", () => {
  const line: Word[] = [
    { text: "ab", weights: "-=" },
    { text: "fg", weights: "==" },
  ];
  const forms = [{ form: "base", segments: ["-==="] }];
  test("the corrupted line fits no form of the metre, and the truth names the word", () => {
    const rng = mulberry32(11);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const c = corruptLine(line, forms, VOCAB, rng);
      expect(c).not.toBeNull();
      if (c === null) continue;
      seen.add(c.op);
      const w = weightsOf(c.words);
      expect(forms.some((f) => fitsForm(w, f.segments.join(""), true))).toBe(false);
      if (c.op === "drop") {
        expect(c.words).toHaveLength(1);
        // The word after the gap: 0 if the first word went, 1 (past the end) if the last.
        expect(c.words.map((x) => x.text)).toEqual(c.word === 0 ? ["fg"] : ["ab"]);
      } else if (c.op === "add") {
        expect(c.words).toHaveLength(3);
        expect(c.words.filter((x, k) => k !== c.word).map((x) => x.text)).toEqual(["ab", "fg"]);
      } else {
        expect(c.words).toHaveLength(2);
        expect(c.words[c.word]?.weights).not.toBe(line[c.word]?.weights);
      }
    }
    expect([...seen].sort()).toEqual(["add", "drop", "replace"]);
  });
  test("a corruption parity still accepts is not kept: a short added at the end (R-MTR-002)", () => {
    // hazaj-musamman-salim lists no variant, but parity accepts an extra
    // final short in every metre: ab fg e (-===-) is not broken there.
    const m = metre("-===");
    const short: Word[] = [{ text: "e", weights: "-" }];
    for (let s = 0; s < 200; s++) {
      const c = corruptLine(line, acceptedForms(m, "parity"), short, mulberry32(s));
      expect(c?.words.map((w) => w.text)).not.toEqual(["ab", "fg", "e"]);
    }
    const seen = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const c = corruptLine(line, acceptedForms(m, "improved"), short, mulberry32(s));
      seen.add(c?.words.map((w) => w.text).join(" ") ?? "");
    }
    expect(seen.has("ab fg e")).toBe(true);
  });
  test("one word and no vocabulary: no corruption, null", () => {
    // One word, so nothing to drop; no vocabulary to add or replace with.
    const one: Word[] = [{ text: "e", weights: "-" }];
    expect(corruptLine(one, [{ form: "base", segments: ["-"] }], [], mulberry32(1))).toBeNull();
  });
});

const ROOT = join(import.meta.dir, "..", "..", "..");
const LEXICON = encodeLexicon(keyReadings(await readLexicon(join(ROOT, "data", "lexicon")))).bytes;

describe("through the engine (both profiles)", () => {
  const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
  const engineWith = (edit?: (a: { metres: { id: string; pattern: string }[] }) => void) => {
    const a = JSON.parse(
      JSON.stringify(
        catalogueArtefact(
          metres,
          readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
        ),
      ),
    ) as {
      feet: { id: string; nameUr: string; nameEn: string; pattern: string }[];
      metres: { id: string; pattern: string; feet: string[] }[];
    };
    edit?.(a);
    // An edited pattern gets feet that spell it, so the decoder's feet check
    // (R-MTR-060) passes and the edit reaches the matcher.
    for (const m of a.metres) {
      const parts = patternFeet(m.pattern);
      const spelt = m.feet.map((id) => a.feet.find((f) => f.id === id)?.pattern);
      if (spelt.join("/") === parts.join("/")) continue;
      m.feet = parts.map((p) => `edited:${p}`);
      for (const p of parts)
        if (!a.feet.some((f) => f.id === `edited:${p}`))
          a.feet.push({ id: `edited:${p}`, nameUr: "رکن", nameEn: "edited", pattern: p });
    }
    return createEngine({ lexicon: LEXICON, catalogue: a });
  };
  const words = readTable(
    "ghalib",
    readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
    "ghalib.tsv",
  ).flatMap((r) => r.text.split(" "));

  test("WP-QA-03: every tiled line gets its metre, and no corruption keeps it", () => {
    // R-CRW-012 can mend a corruption by chance, so the weights are checked as typed.
    const engine = engineWith();
    for (const p of PROFILES) {
      const g = generate(
        engine,
        vocabulary(engine, words, p),
        metres,
        p,
        2,
        "zihaf-generated-test",
      );
      expect(g.untiled).toEqual([]);
      expect(g.tiled.length).toBeGreaterThan(500);
      expect(g.tiled.filter((t) => !t.ok).map((t) => t.id)).toEqual([]);
      expect(g.corrupted.length).toBeGreaterThan(200);
      const kept = g.corrupted.filter((c) =>
        engine
          .scanLine(c.text, { profile: p, impliedIzafat: false })
          .matches.some((m) => m.metreId === c.metre),
      );
      expect(kept.map((c) => c.id)).toEqual([]);
      // With the rule a few keep it, each by an izafat the match names; in parity none do.
      const accepted = g.corrupted.filter((c) => c.accepted);
      expect(accepted.length / g.corrupted.length).toBeLessThan(p === "parity" ? 0.001 : 0.05);
      for (const c of accepted) {
        const m = engine
          .scanLine(c.text, { profile: p })
          .matches.find((x) => x.metreId === c.metre);
        expect([c.id, m?.impliedIzafat !== null]).toEqual([c.id, true]);
      }
    }
  });

  test("a catalogue artefact error is caught: one metre's last long made short", () => {
    // The generator reads the catalogue as written; the engine reads a broken artefact.
    const engine = engineWith((a) => {
      const m = a.metres.find((x) => x.id === "ramal-musamman-mahzuf");
      if (m === undefined) throw new Error("no ramal-musamman-mahzuf");
      m.pattern = `${m.pattern.slice(0, -1)}-`;
    });
    for (const p of PROFILES) {
      const g = generate(
        engine,
        vocabulary(engine, words, p),
        metres,
        p,
        2,
        "zihaf-generated-test",
      );
      const missed = new Set(g.tiled.filter((t) => !t.ok).map((t) => t.metre));
      expect([...missed]).toEqual(["ramal-musamman-mahzuf"]);
    }
  });

  test("R-MTR-020: a Hindi long that may no longer split is caught (improved)", () => {
    // Every (=) of one Hindi metre made a plain long in the engine's artefact:
    // tiled lines that read one as two shorts no longer fit it.
    const id = "hindi-mutaqarib-musaddas-muzaaf";
    const engine = engineWith((a) => {
      const m = a.metres.find((x) => x.id === id);
      if (m === undefined) throw new Error(`no ${id}`);
      m.pattern = m.pattern.replaceAll("(=)", "=");
    });
    const p = "improved";
    const g = generate(engine, vocabulary(engine, words, p), metres, p, 4, "zihaf-generated-test");
    const missed = new Set(g.tiled.filter((t) => !t.ok).map((t) => t.metre));
    expect([...missed]).toEqual([id]);
  });
});
