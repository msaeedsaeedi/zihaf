// SPDX-License-Identifier: GPL-2.0-only
// Metre accuracy on labelled development lines (BM-ACC-01, ADR-033): counts
// worked out by hand on made-up outputs, then two of Ghalib's lines through
// the engine in both profiles.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readLabelPages, readMetreLabels, readTable } from "../src/corpus/index.ts";
import {
  fromLineResult,
  labelledTruth,
  metreAccuracy,
  missesTsv,
  type Output,
  type Truth,
} from "../src/eval/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const out = (id: string, metres: string[][]): Output => ({
  id,
  metres,
  accepted: null,
  reading: null,
  readings: [],
  word: null,
  near: [],
});

describe("BM-ACC-01: metre accuracy on labelled lines", () => {
  const families = new Map([
    ["r1", "r"],
    ["r2", "r"],
    ["h1", "h"],
  ]);
  const truth: Truth[] = [
    { id: "a", unit: "p", metre: "r1" },
    { id: "b", unit: "p", metre: "r1" },
    { id: "c", unit: "q", metre: "r1" },
    { id: "d", unit: "s", metre: "h1" },
    { id: "e", unit: "s", metre: "h1" },
    { id: "f", unit: "s", metre: "h1" },
  ];
  const outputs = [
    out("a", [["r2"], ["h1"]]), // another metre of the family, first
    out("b", [["h1", "r1"]]), // in a tie, listed second: later, half credit
    out("c", [["h1"], ["r2"]]), // dearer match: later, no top-1 credit
    out("d", [["r1", "r2"], ["r1"]]), // only another family: wrong
    out("e", []), // no match
    // f: no output at all counts as no match, never as a smaller set
  ];
  const r = metreAccuracy(truth, outputs, families);

  test("first, any, wrong and none are counted by family, and add up to the lines", () => {
    expect(r.all).toEqual({ lines: 6, first: 1, any: 3, wrong: 1, none: 2 });
    expect(r.top1).toBe(1.5);
  });
  test("the same counts per labelled metre, most lines first, with its poems", () => {
    expect(metreAccuracy(truth.toReversed(), outputs, families).byMetre).toEqual(r.byMetre);
    expect(r.byMetre).toEqual([
      { metre: "h1", poems: 1, lines: 3, first: 0, any: 0, wrong: 1, none: 2 },
      { metre: "r1", poems: 2, lines: 3, first: 1, any: 3, wrong: 0, none: 0 },
    ]);
  });
  test("the misses are the wrong and unmatched lines with each metre found once", () => {
    expect([...r.misses]).toEqual([
      ["d", ["r1", "r2"]],
      ["e", []],
      ["f", []],
    ]);
  });
  test("a metre outside the catalogue, a stray or repeated output and a missing label are errors", () => {
    expect(() => metreAccuracy(truth, [out("a", [["zz"]])], families)).toThrow("zz is not in");
    expect(() => metreAccuracy(truth, [out("z", [])], families)).toThrow("not in the truth");
    expect(() => metreAccuracy(truth, [out("a", []), out("a", [])], families)).toThrow("two out");
    expect(() => metreAccuracy([{ id: "a", unit: "p" }], [], families)).toThrow("has no metre");
    expect(() => metreAccuracy([{ id: "a", unit: "p", metre: null }], [], families)).toThrow(
      "a has no label",
    );
  });

  test("the list has one row per line missed by any variant, and says what each variant did", () => {
    const other = metreAccuracy(truth, [out("a", [["h1"]]), out("d", [["h1"]])], families);
    const tsv = missesTsv(
      [
        { name: "v1", accuracy: r },
        { name: "v2", accuracy: other },
      ],
      truth,
      {
        text: new Map(truth.map(({ id }) => [id, `text ${id}`])),
        pages: new Map([["p", "http://x/p"]]),
        metres: new Map([
          ["r1", { nameUr: "ر", pattern: "=-" }],
          ["h1", { nameUr: "ہ", pattern: "-=" }],
        ]),
      },
    );
    expect(tsv.split("\n")).toEqual([
      "line\ttext\tlabel\tlabel_ur\tpattern\tv1\tv2\tpage",
      "a\ttext a\tr1\tر\t=-\tright\twrong: h1\thttp://x/p",
      "b\ttext b\tr1\tر\t=-\tright\tno match\thttp://x/p",
      "c\ttext c\tr1\tر\t=-\tright\tno match\t",
      "d\ttext d\th1\tہ\t-=\twrong: r1, r2\tright\t",
      "e\ttext e\th1\tہ\t-=\tno match\tno match\t",
      "f\ttext f\th1\tہ\t-=\tno match\tno match\t",
      "",
    ]);
  });
});

describe("ADR-033: labelled development lines", () => {
  const row = (poem: string, n: string) => ({ poem, n, text: "t", source: "s" });
  test("each line of a labelled poem takes its poem's metre; an unlabelled poem is left out", () => {
    expect(
      labelledTruth([row("p:1", "1"), row("p:2", "1"), row("p:1", "2")], new Map([["p:1", "m"]])),
    ).toEqual([
      { id: "p:1:1", unit: "p:1", metre: "m" },
      { id: "p:1:2", unit: "p:1", metre: "m" },
    ]);
  });
  test("a labelled poem without lines is an error, not a smaller set", () => {
    expect(() => labelledTruth([row("p:1", "1")], new Map([["p:9", "m"]]))).toThrow("p:9");
  });
  test("the page of each matched poem; no url column is an error", () => {
    expect([...readLabelPages("ghazal\tpoem\turl\n1\tp:1\tu1\n2\t\tu2\n")]).toEqual([
      ["p:1", "u1"],
    ]);
    expect(() => readLabelPages("ghazal\tpoem\n1\tp:1\n")).toThrow("url column");
  });

  const metres = readMetres(read("catalogue", "metres.tsv"));
  const families = new Map(metres.map((m) => [m.id, m.family]));
  const ghalib = readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv");
  const truth = labelledTruth(ghalib, readMetreLabels(read("corpus", "pritchett-ghalib.tsv")));
  const engine = createEngine({
    lexicon: encodeLexicon(keyReadings(rows)).bytes,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
    ) as unknown,
  });

  test("the committed labels give 2,160 lines in 168 poems", () => {
    expect([truth.length, new Set(truth.map((t) => t.unit)).size]).toEqual([2160, 168]);
  });

  // Her metre G5 ends ==; a line of the same ghazal may end --=, which the
  // catalogue lists as another metre of the family, under another name.
  const G5 = "ramal-musamman-makhbun-mahzuf-maqtu";
  const byId = new Map(metres.map((m) => [m.id, m]));
  const scan = (id: string) => {
    const text = ghalib.find((r) => `${r.poem}:${r.n}` === id)?.text ?? "";
    return engine.scanLine(text, { profile: "improved" });
  };

  test("a G5 line that ends --= is right by family, though not her metre by ID or name", () => {
    const id = "ghalib:31:36:15";
    const line = scan(id);
    const found = "ramal-musamman-salim-makhbun-mahzuf";
    expect(line.matches.map((m) => m.metreId)).toEqual([found]);
    expect(line.matches[0]?.weights).toMatch(/--=$/u);
    expect(byId.get(found)?.nameEn).not.toBe(byId.get(G5)?.nameEn);
    const own = truth.filter((t) => t.id === id);
    expect(own.map((t) => t.metre)).toEqual([G5]);
    const r = metreAccuracy(
      own,
      [
        fromLineResult(
          id,
          line,
          new Map(readMetres(read("catalogue", "metres.tsv")).map((m) => [m.id, m.pattern])),
        ),
      ],
      families,
    );
    expect(r.all).toEqual({ lines: 1, first: 1, any: 1, wrong: 0, none: 0 });
    expect([...r.misses]).toEqual([]);
  });

  test("another ramal of eight feet, ramal mahzuf, is wrong for a G5 line", () => {
    const id = "ghalib:29:1:1";
    const line = scan(id);
    expect(line.matches.map((m) => m.metreId)).toEqual(["ramal-musamman-mahzuf"]);
    const r = metreAccuracy(
      [{ id, unit: "ghalib:29:1", metre: G5 }],
      [
        fromLineResult(
          id,
          line,
          new Map(readMetres(read("catalogue", "metres.tsv")).map((m) => [m.id, m.pattern])),
        ),
      ],
      families,
    );
    expect(r.all).toEqual({ lines: 1, first: 0, any: 0, wrong: 1, none: 0 });
    expect([...r.misses]).toEqual([[id, ["ramal-musamman-mahzuf"]]]);
  });
});

describe("BM-ACC-09 on real scans: x is settled by the metre", () => {
  const metres = readMetres(read("catalogue", "metres.tsv"));
  const engine = createEngine({
    lexicon: encodeLexicon(keyReadings(rows)).bytes,
    catalogue: JSON.parse(
      JSON.stringify(catalogueArtefact(metres, readFeet(read("catalogue", "feet.tsv")))),
    ) as unknown,
  });
  const patterns = new Map(metres.map((m) => [m.id, m.pattern]));
  const ghalib = readTable("ghalib", read("corpus", "ghalib.tsv"), "ghalib.tsv").slice(0, 60);

  test("the first reading of a regular metre has no x, and one part per word", () => {
    let flexible = 0;
    let izafat = 0;
    for (const r of ghalib) {
      const line = engine.scanLine(r.text, { profile: "improved" });
      const least = line.matches[0]?.cost;
      const first = line.matches.find((m) => m.cost === least);
      if (first?.weights == null || patterns.get(first.metreId)?.includes("(")) continue;
      if (first.weights.includes("x")) flexible++;
      const words = line.words.map((w, i) => w.readings[first.path?.[i] ?? 0]?.weights.length);
      if (words.reduce((a, b) => (a ?? 0) + (b ?? 0), 0) !== first.weights.length) izafat++;
      const reading = fromLineResult(r.poem, line, patterns).reading;
      expect(reading?.weights.join("").includes("x"), `${r.poem}:${r.n}`).toBe(false);
      expect(reading?.weights.length, `${r.poem}:${r.n}`).toBe(line.words.length);
      // Every place is the metre's, with the variant's extra short.
      const v = first.variant;
      const want =
        (patterns.get(first.metreId) ?? "").replaceAll(
          "+",
          v === "caesuraShort" || v === "both" ? "-" : "",
        ) + (v === "finalShort" || v === "both" ? "-" : "");
      expect(reading?.weights.join(""), `${r.poem}:${r.n}`).toBe(want.replaceAll("/", ""));
    }
    // The check means something only if such lines were among them.
    expect(flexible).toBeGreaterThan(10);
    expect(izafat).toBeGreaterThan(0);
  });
});
