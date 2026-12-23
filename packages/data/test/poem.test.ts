// SPDX-License-Identifier: GPL-2.0-only
// The poem level (WP-ENG-07) on the real lexicon and catalogue: Ghalib's
// development ghazals against Pritchett's metres (ADR-033), quatrains made
// in known rubai metres, and islah held to the poem's metre.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readMetreLabels, readTable } from "../src/corpus/index.ts";
import { generate, vocabulary } from "../src/generated/run.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const metres = readMetres(read("catalogue", "metres.tsv"));
const familyOf = new Map(metres.map((m) => [m.id, m.family]));
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
  ) as unknown,
});
const verse = readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv");
const poems = [...readMetreLabels(read("corpus", "pritchett-ghalib.tsv"))].map(([poem, metre]) => ({
  lines: verse.filter((r) => r.poem === poem).map((r) => r.text),
  family: familyOf.get(metre) ?? "?",
}));
const longest = poems.filter((p) => p.lines.length >= 8).slice(0, 40);

describe("R-POEM-010: Ghalib's ghazals", () => {
  test("FR-TAQ-02: the poem's metre is Pritchett's, by family", () => {
    expect(longest.length).toBe(40);
    const wrong = longest.filter((p) => engine.scanPoem(p.lines).dominant?.family !== p.family);
    // The full count is in docs/evidence/benchmark.md (BM-ACC-02).
    expect(wrong.length).toBeLessThanOrEqual(1);
  });

  test("lines of different ghazals put together have no metre", () => {
    const families = [...new Set(longest.map((p) => p.family))];
    expect(families.length).toBeGreaterThan(5);
    const mixed = families
      .slice(0, 6)
      .map((f) => longest.find((p) => p.family === f)?.lines[0] ?? "");
    const r = engine.scanPoem(mixed);
    expect([r.dominant, r.outliers]).toEqual([null, []]);
  });

  test("FR-TAQ-04: lines already scanned give the same poem", () => {
    const { lines } = longest[0] as (typeof longest)[number];
    const kept = lines.map((l) => engine.scanLine(l));
    expect(engine.poemOf(kept)).toEqual(engine.scanPoem(lines));
  });

  test("R-POEM-001: the parity profile chooses no metre", () => {
    const { lines } = longest[0] as (typeof longest)[number];
    const r = engine.scanPoem(lines, { profile: "parity" });
    expect(r.lines.some((l) => l.level === "fits")).toBe(true);
    expect([r.dominant, r.outliers]).toEqual([null, []]);
  });

  test("R-RNK-060: a pin is the poem's metre and the lines off it are the outliers", () => {
    const { lines } = longest[0] as (typeof longest)[number];
    const pin = metres.find((m) => m.group === "rubai")?.id ?? "";
    const r = OPERATIONS.scanPoem.run(engine, { lines, metre: pin });
    expect(r.dominant).toMatchObject({ metreId: pin, margin: "clear" });
    expect(r.outliers).toEqual(
      r.lines.flatMap((l, i) => (l.level !== "notChecked" && l.matches.length === 0 ? [i] : [])),
    );
    expect(r.outliers.length).toBeGreaterThan(0);
  });
});

const vocab = vocabulary(
  engine,
  verse.slice(0, 150).flatMap((r) => r.text.split(" ")),
  "improved",
);

describe("R-POEM-020: a rubai's lines may be in different rubai metres", () => {
  const rubai = metres.filter((m) => m.group === "rubai");
  const made = generate(engine, vocab, rubai, "improved", 3, "poem-rubai").tiled;

  test("FR-TAQ-08: four lines in four rubai metres are one poem with no outlier", () => {
    const lines = rubai.flatMap((m) => {
      const l = made.find((c) => c.metre === m.id);
      return l ? [{ metre: m.id, text: l.text }] : [];
    });
    expect(lines.length).toBe(12);
    for (let i = 0; i + 4 <= lines.length; i += 4) {
      const four = lines.slice(i, i + 4);
      const r = engine.scanPoem(four.map((l) => l.text));
      expect(r.dominant?.family).toBe(rubai[0]?.id ?? "");
      expect(r.outliers).toEqual([]);
      expect(new Set(four.map((l) => l.metre)).size).toBe(4);
    }
  });
});

describe("R-ISL-020: a line is held to its poem's metre", () => {
  const p = longest.find((x) => {
    const r = engine.scanPoem(x.lines);
    return r.dominant?.margin === "clear" && r.outliers.length === 0;
  });
  if (!p) throw new Error("no ghazal with every checked line in metre");
  // One line loses its first word.
  const less = (l: string): string => l.split(" ").slice(1).join(" ");
  // The last that is out of the metre without it: a supplied izafat can make up for a word (R-CRW-012).
  const at = engine
    .scanPoem(p.lines)
    .lines.findLastIndex(
      (l) =>
        l.level === "fits" &&
        !engine.scanLine(less(l.input)).matches.some((m) => m.family === p.family),
    );
  const broken = p.lines.map((l, i) => (i === at ? less(l) : l));

  test("FR-ISL-04: the poem's metre replaces the guesses, and its outlier is the default line", () => {
    const poem = engine.scanPoem(broken);
    expect(poem.dominant).toMatchObject({ family: p.family, margin: "clear" });
    expect(poem.outliers).toEqual([at]);
    const r = OPERATIONS.islah.run(engine, { lines: broken });
    expect(r.line.input).toBe(broken[at] ?? "?");
    expect([r.poemMetre, r.hedged]).toEqual([poem.dominant?.metreId ?? "?", false]);
    expect(r.candidates.length).toBeGreaterThan(0);
    for (const c of r.candidates) expect(familyOf.get(c.metreId)).toBe(p.family);
    // Each candidate is what a pin on that metre gives.
    for (const c of r.candidates)
      expect(engine.islah(broken, at, { metre: c.metreId }).candidates).toEqual([c]);
  });

  test("alone, the same line is hedged; so is one in a poem whose metre is close or missing", () => {
    const line = broken[at] ?? "";
    const other = longest.find((x) => x.family !== p.family)?.lines[0] ?? "";
    for (const lines of [[line], [line, other]]) {
      const r = engine.islah(lines, 0);
      expect([r.poemMetre, r.hedged]).toEqual([null, true]);
    }
    const close = poems
      .flatMap((x) => x.lines.slice(1).map((l, i) => [x.lines[i] ?? "", l]))
      .find((two) => engine.scanPoem(two).dominant?.margin === "close");
    if (!close) throw new Error("no pair with a close margin");
    const r = engine.islah(close, 0);
    expect([r.poemMetre, r.hedged]).toEqual([null, true]);
  });

  test("a pin goes before the poem's metre", () => {
    const pin = metres.find((m) => m.family !== p.family)?.id ?? "";
    expect(engine.islah(broken, at, { metre: pin }).poemMetre).toBe(pin);
  });
});
