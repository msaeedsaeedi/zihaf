// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-03: legacy weighing contexts and lint L-12. Expected weights are
// the oracle's (tools/oracle `assign`); the contexts are checked against
// what findWord does (Scansion.cs:1663–1838), case by case.

import { describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Row } from "../src/legacy/dump.ts";
import { legacyContexts } from "../src/legacy/contexts.ts";
import type { LexRow } from "../src/legacy/migrate.ts";
import { COLUMNS } from "../src/legacy/migrate.ts";
import {
  type LegacyWeight,
  legacyWeightsFile,
  type LexFile,
  lintLexicon,
  lintWeights,
  readLegacyWeights,
} from "../src/lexicon/index.ts";

const V = "\u0001"; // MySQL bit(1) true, as the dump writes it
const m = (id: number, word: string, taqti: string, lang: string | null, varied = ""): Row => [
  id,
  word,
  "",
  taqti,
  lang,
  varied,
  "",
];

describe("WP-ENG-03: legacy weighing contexts", () => {
  const tables = new Map<string, Row[]>([
    [
      "mastertable",
      [
        m(5, "دنیا 1", "دُن+یا", null, V),
        m(3, "دنیا", "دُن+یا", "عربی"),
        m(9, "دنیا 2", "دُن+یا", "فارسی"),
        m(11, "دنیا13", "دُن+یا", "عربی"),
        m(12, "سب", "سب", ""),
        m(13, "دنیا 13", "دُن+یا", "عربی"),
        m(10, "دنیا 12", "دُن+یا", "سنسکرت"),
        m(14, "دنیا1", "دُن+یا", "عربی"),
        m(15, "دنیا 0", "دُن+یا", "عربی"),
        m(16, "دنیا 01", "دُن+یا", "عربی"),
        m(17, "ہوا", "\uFEFFہُ+وا\u0085", null),
      ],
    ],
    ["plurals", [[3, " دنیائیں\u0085", "", "\u00A0دُن+یا+ئیں "]]],
    [
      "variations",
      [
        [5, "دنیاں", "", " دُن+یاں ", "عربی"],
        [3, "دنی", "", "دُن+ی", null],
      ],
    ],
  ]);
  const all = new Set([
    "m:5",
    "m:3",
    "m:9",
    "m:10",
    "m:11",
    "m:12",
    "m:13",
    "m:14",
    "m:15",
    "m:16",
    "m:17",
    "p:1",
    "v:1",
    "v:2",
  ]);
  const ctx = legacyContexts(tables, all);
  const find = (id: string, via = "own") => ctx.find((c) => c.id === id && c.via === via);

  test("R-WGT-020: base rows see the languages read so far, in dump order", () => {
    // Dump order is m:5, m:3, m:9; a NULL language is skipped, as GetString throws.
    expect(find("m:5")).toEqual({
      id: "m:5",
      via: "own",
      word: "دنیا",
      taqti: "دُن+یا",
      languages: [],
    });
    expect(find("m:3")?.languages).toEqual(["عربی"]);
    expect(find("m:9")?.languages).toEqual(["عربی", "فارسی"]);
    // An empty language is read (and matches nothing).
    expect(find("m:12")?.languages).toEqual([""]);
  });
  test("R-LEX-001: only suffixes 1–12 after a space are homographs", () => {
    expect(find("m:11")?.word).toBe("دنیا13");
    // Legacy queries "word 1" … "word 12" only (Scansion.cs:1715–1728).
    expect(find("m:13")?.word).toBe("دنیا 13");
    expect(find("m:14")?.word).toBe("دنیا1");
    expect(find("m:15")?.word).toBe("دنیا 0");
    expect(find("m:16")?.word).toBe("دنیا 01");
    // None of them added its Arabic to دنیا; "دنیا 12" is a homograph and sees all before it.
    expect(find("m:9")?.languages).toEqual(["عربی", "فارسی"]);
    expect(find("m:10")).toMatchObject({ word: "دنیا", languages: ["عربی", "فارسی", "سنسکرت"] });
  });
  test("R-LEX-001: variations come through the first row only, if it is varied", () => {
    // m:5 is first for دنیا and varied: its variation v:1 is read with the
    // typed word and all base languages, and the syllables trimmed.
    expect(find("v:1", "parent")).toEqual({
      id: "v:1",
      via: "parent",
      word: "دنیا",
      taqti: "دُن+یاں",
      languages: ["عربی", "فارسی", "سنسکرت"],
    });
    // v:2 hangs off m:3, which is not first: never read through the parent.
    expect(find("v:2", "parent")).toBeUndefined();
  });
  test("WP-ENG-03: syllables and words are trimmed as .NET trims them", () => {
    // U+0085 is .NET white space; U+FEFF is not and stays (it changes the weight).
    expect(find("m:17")?.taqti).toBe("\uFEFFہُ+وا");
  });
  test("R-LEX-001: plurals and variations by their own word see no language", () => {
    expect(find("p:1")).toMatchObject({ word: "دنیائیں", taqti: "دُن+یا+ئیں", languages: [] });
    expect(find("v:1")).toMatchObject({ word: "دنیاں", taqti: "دُن+یاں", languages: [] });
    expect(find("v:2")).toMatchObject({ word: "دنی", taqti: "دُن+ی", languages: [] });
  });
  test("WP-ENG-03: rows outside the lexicon give no context but keep their languages", () => {
    const some = legacyContexts(tables, new Set(["m:9"]));
    expect(some).toEqual([
      { id: "m:9", via: "own", word: "دنیا", taqti: "دُن+یا", languages: ["عربی", "فارسی"] },
    ]);
  });
  test("WP-ENG-03: a first row that is not varied reads no variations", () => {
    const t = new Map(tables);
    t.set("mastertable", [m(3, "دنیا", "دُن+یا", null), m(5, "دنیا 1", "دُن+یا", null, V)]);
    expect(legacyContexts(t, all).filter((c) => c.via === "parent")).toEqual([]);
  });
});

/** A lexicon row; override any field. */
const lex = (r: Partial<LexRow>): LexRow => ({
  id: "m:1",
  key: "دنیا",
  sense: 0,
  muarrab: "",
  syllables: "دُن+یا",
  language: "unknown",
  kind: "base",
  parent: "",
  codes: "",
  note: "",
  ...r,
});
const msgs = (rows: LexRow[], legacy: LegacyWeight[]): string[] =>
  lintWeights(rows, legacy).map((f) => `${f.id} ${f.message}`);

describe("WP-ENG-03: L-12 weights against legacy", () => {
  test("L-12: an unchanged reading is quiet; an edited one warns", () => {
    const legacy: LegacyWeight[] = [{ id: "m:1", via: "own", weight: "=x" }];
    expect(msgs([lex({})], legacy)).toEqual([]);
    expect(msgs([lex({ syllables: "دن+یا" })], legacy)).toEqual([]);
    expect(msgs([lex({ syllables: "د+ن+یا" })], legacy)).toEqual([
      'm:1 own: weighs "--x", legacy "=x"',
    ]);
  });
  test("L-12: languages count up to the row, in ID order, not sense order", () => {
    // m:2 is Arabic. In ID order it comes before m:10, so m:10 keeps a long
    // final; m:1 comes before it and stays flexible.
    const rows = [
      lex({ id: "m:10", sense: 0 }),
      lex({ id: "m:2", sense: 1, language: "arabic" }),
      lex({ id: "m:1", sense: 2, language: "sanskrit" }),
    ];
    expect(
      msgs(rows, [
        { id: "m:1", via: "own", weight: "=x" },
        { id: "m:2", via: "own", weight: "==" },
        { id: "m:10", via: "own", weight: "==" },
      ]),
    ).toEqual([]);
    // A cleaned language list now counts (R-WGT-020): Persian in ا keeps it long.
    expect(
      msgs([lex({ language: "sanskrit,persian" })], [{ id: "m:1", via: "own", weight: "=x" }]),
    ).toEqual(['m:1 own: weighs "==", legacy "=x"']);
  });
  test("L-12: a variation through its parent reads the parent's word and languages", () => {
    const rows = [
      lex({ id: "m:1", key: "سب", syllables: "سب", language: "arabic" }),
      lex({
        id: "v:1",
        key: "سبا",
        syllables: "سَ+با",
        kind: "variation",
        parent: "m:1",
        language: "",
      }),
    ];
    // By its own word سبا: -x. Through the parent's two-letter word سب: = (R-LEX-050).
    expect(
      msgs(rows, [
        { id: "v:1", via: "own", weight: "-x" },
        { id: "v:1", via: "parent", weight: "=" },
      ]),
    ).toEqual([]);
    // Only variations are read through a parent (Scansion.cs:1752–1781).
    const plural = [rows[0] as LexRow, { ...(rows[1] as LexRow), kind: "plural" as const }];
    expect(msgs(plural, [{ id: "v:1", via: "parent", weight: "=" }])).toEqual([
      "v:1 parent: no longer a variation with a parent",
    ]);
    // A plural read by its own word sees no language, even one wrongly set (L-06 rejects it).
    const tagged = lex({
      id: "p:1",
      key: "دنیا",
      kind: "plural",
      parent: "m:1",
      language: "arabic",
    });
    expect(msgs([lex({}), tagged], [{ id: "p:1", via: "own", weight: "=x" }])).toEqual([]);
    const orphan = [rows[0] as LexRow, { ...(rows[1] as LexRow), parent: "" }];
    expect(msgs(orphan, [{ id: "v:1", via: "parent", weight: "=" }])).toEqual([
      "v:1 parent: no longer a variation with a parent",
    ]);
  });
  test("L-12: a removed row, an exception and a faulting row warn", () => {
    expect(msgs([], [{ id: "m:1", via: "own", weight: "=x" }])).toEqual([
      "m:1 own: the row is no longer in the lexicon",
    ]);
    expect(
      msgs(
        [lex({ kind: "exception", syllables: "", codes: "x" })],
        [{ id: "m:1", via: "own", weight: "x" }],
      ),
    ).toEqual(["m:1 own: an exception is not weighed"]);
    // An empty key with a long final syllable throws in legacy (word1[-1]).
    expect(
      msgs([lex({ key: "", syllables: "با" })], [{ id: "m:1", via: "own", weight: "=" }]),
    ).toEqual(['m:1 own: weighs "!IndexOutOfRangeException", legacy "="']);
  });
  test("L-12: the weights file round-trips and rejects malformed lines", () => {
    const ws: LegacyWeight[] = [
      { id: "v:2", via: "parent", weight: "" },
      { id: "m:10", via: "own", weight: "!IndexOutOfRangeException" },
      { id: "v:2", via: "own", weight: "=x" },
      { id: "m:9", via: "own", weight: "-=" },
    ];
    const text = legacyWeightsFile(ws);
    expect(text.split("\n").slice(1, -1)).toEqual([
      "m:9\town\t-=",
      "m:10\town\t!IndexOutOfRangeException",
      "v:2\town\t=x",
      "v:2\tparent\t",
    ]);
    expect(readLegacyWeights(text)).toHaveLength(4);
    expect(() => readLegacyWeights("id\tweight\n")).toThrow("header");
    expect(() => readLegacyWeights("id\tvia\tweight\nm:1\tself\t=\n")).toThrow('via "self"');
    expect(() => readLegacyWeights("id\tvia\tweight\nm:1\town\t=y\n")).toThrow('weight "=y"');
    expect(() => readLegacyWeights("id\tvia\tweight\nm:1\town\n")).toThrow("three columns");
    expect(() => readLegacyWeights("id\tvia\tweight\nm:1\town\t=\tx\n")).toThrow("three columns");
    expect(() => readLegacyWeights("id\tvia\tweight\nm:1\town\t=\nm:1\town\t-\n")).toThrow(
      "listed twice",
    );
  });
});

describe("WP-ENG-03: L-12 in the lexicon lint", () => {
  const enc = new TextEncoder();
  const line = (r: Record<string, string>): string => COLUMNS.map((c) => r[c] ?? "").join("\t");
  const f: LexFile = {
    name: "u062F.tsv",
    bytes: enc.encode(
      `${COLUMNS.join("\t")}\n${line({ id: "m:1", key: "دنیا", sense: "0", syllables: "د+ن+یا", language: "unknown", kind: "base", prior: "0" })}\n`,
    ),
  };
  test("L-12: a difference is a warning, never an error", () => {
    const issues = lintLexicon([f], [], [{ id: "m:1", via: "own", weight: "=x" }]);
    expect(issues.map((i) => `${i.rule} ${i.level} ${i.file}:${i.line}`)).toEqual([
      "L-12 warning u062F.tsv:2",
    ]);
    // Without legacy weights the rule does not run.
    expect(lintLexicon([f], [])).toEqual([]);
  });
  test("L-12: the committed lexicon warns only where the migration notes a change", async () => {
    const root = join(import.meta.dir, "..", "..", "..", "data", "lexicon");
    const files: LexFile[] = [];
    for (const name of (await readdir(root)).filter((n) => /^u[0-9A-F]+\.tsv$/.test(n)))
      files.push({ name, bytes: new Uint8Array(await Bun.file(join(root, name)).arrayBuffer()) });
    const legacy = readLegacyWeights(
      await Bun.file(join(root, "migration", "legacy-weights.tsv")).text(),
    );
    // Every reading of the lexicon has a legacy weight (97,758 contexts).
    expect(legacy.length).toBe(97_758);
    const warned = lintLexicon(files, [], legacy)
      .filter((i) => i.rule === "L-12")
      .map((i) => `${i.id} ${i.message}`);
    expect(warned).toEqual([
      'm:36620 own: weighs "--=", legacy "--x"',
      "v:1774 parent: no longer a variation with a parent",
    ]);
  });
});
