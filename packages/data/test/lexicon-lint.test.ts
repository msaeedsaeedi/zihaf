// SPDX-License-Identifier: GPL-2.0-only
// WP-DAT-02: lexicon lint L-01–L-11 and the baseline. Every rule is shown
// failing on a small synthetic file; the committed lexicon must pass with
// exactly the baselined legacy findings.

import { describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { COLUMNS } from "../src/lexicon/model.ts";
import {
  baselineFile,
  type BaselineEntry,
  type LexFile,
  type LexIssue,
  lintLexicon,
  readBaseline,
  spells,
} from "../src/lexicon/index.ts";

type Cells = Partial<Record<(typeof COLUMNS)[number], string>>;
const enc = new TextEncoder();
const HEADER = COLUMNS.join("\t");
const BOM_TEST = String.fromCharCode(0xfeff);

/** A valid base row for دل; override any column. */
const row = (c: Cells = {}): string => {
  const base: Record<(typeof COLUMNS)[number], string> = {
    id: "m:1",
    key: "دل",
    sense: "0",
    muarrab: "دِل",
    syllables: "دِل",
    language: "persian",
    kind: "base",
    parent: "",
    codes: "",
    freq: "",
    prior: "0",
    rime: "",
    note: "",
  };
  return COLUMNS.map((k) => c[k] ?? base[k]).join("\t");
};
const file = (lines: string[], name = "u062F.tsv"): LexFile => ({
  name,
  bytes: enc.encode(`${[HEADER, ...lines].join("\n")}\n`),
});
const run = (files: LexFile[], baseline: BaselineEntry[] = []): LexIssue[] =>
  lintLexicon(files, baseline);
const errs = (files: LexFile[], baseline?: BaselineEntry[]): string[] =>
  run(files, baseline)
    .filter((i) => i.level === "error")
    .map((i) => `${i.rule} ${i.id}`);
const one = (...rows: Cells[]): string[] => errs([file(rows.map((r) => row(r)))]);

describe("WP-DAT-02: a valid file passes", () => {
  test("base, plural, variation and exception rows", () => {
    const f = file([
      row(),
      row({ id: "m:2", sense: "1", syllables: "دِل", language: "arabic,persian" }),
      row({
        id: "p:1",
        key: "دلوں",
        syllables: "دِ+لوں",
        language: "",
        kind: "plural",
        parent: "m:1",
      }),
      row({
        id: "v:1",
        key: "دیل",
        syllables: "دیل",
        language: "",
        kind: "variation",
        parent: "m:1",
      }),
      row({ id: "e:1", key: "دے", syllables: "", language: "", kind: "exception", codes: "=|x" }),
    ]);
    expect(run([f])).toEqual([]);
  });
});

describe("WP-DAT-02: L-01 file format", () => {
  const good = `${HEADER}\n${row()}\n`;
  const messages = (text: string): string[] =>
    run([{ name: "u062F.tsv", bytes: enc.encode(text) }])
      .filter((i) => i.rule === "L-01")
      .map((i) => i.message);
  test("each format fault has its own finding", () => {
    expect(messages(good)).toEqual([]);
    expect(messages(`${BOM_TEST}${good}`)).toEqual(["byte-order mark"]);
    expect(messages(`${good}${row({ id: "m:2", sense: "1" })}\r\n`)).toEqual(["CR line ending"]);
    expect(messages(`${HEADER}\n${row({ note: "a\rb" })}\n`)).toEqual(["CR line ending"]);
    expect(messages(good.replace("muarrab", "muarab"))).toEqual(["header differs"]);
    expect(messages(good.slice(0, -1))).toEqual(["no final newline"]);
    expect(messages(`${HEADER}\n${row()}\textra\n`)).toEqual(["14 columns, expected 13"]);
  });
  test("bytes that are not UTF-8", () => {
    expect(errs([{ name: "u062F.tsv", bytes: new Uint8Array([0xff, 0xfe, 0x0a]) }])).toEqual([
      "L-01 ",
    ]);
  });
});

describe("WP-DAT-02: L-02 IDs", () => {
  test("malformed, and duplicated across files", () => {
    for (const id of ["x:1", "m:0", "m:01", "m:", "m1", "n:-3"])
      expect(one({ id })).toContain(`L-02 ${id}`);
    const dup = errs([file([row()]), file([row({ key: "ال", syllables: "اَل" })], "u0627.tsv")]);
    expect(dup).toContain("L-02 m:1");
  });
  // R-LEX-001: n: rows are read only by the improved profile, which the
  // build guarantees for base rows only; an n: exception would be visible
  // to parity and shadow legacy's rows.
  test("an ID's prefix matches the row's kind; n: rows are base or plural rows", () => {
    expect(one({ id: "n:1" })).toEqual([]);
    // ADR-049: a plural from a source, with its parent; the build reads it last, shadowed.
    expect(
      one(
        {},
        { id: "n:2", key: "دلوں", syllables: "دِ+لوں", language: "", kind: "plural", parent: "m:1" },
      ),
    ).toEqual([]);
    expect(
      one(
        {},
        {
          id: "n:2",
          key: "دلے",
          syllables: "دِ+لے",
          language: "",
          kind: "variation",
          parent: "m:1",
        },
      ),
    ).toContain("L-02 n:2");
    expect(
      one(
        {},
        { id: "n:2", key: "دلوں", syllables: "دِ+لوں", language: "", kind: "plural", parent: "" },
      ),
    ).toContain("L-08 n:2");
    expect(
      one({ id: "n:1", kind: "exception", syllables: "", muarrab: "", codes: "==" }),
    ).toContain("L-02 n:1");
    expect(one({ id: "e:1" })).toContain("L-02 e:1");
    expect(one({ id: "p:1", kind: "base" })).toContain("L-02 p:1");
  });
});

describe("WP-DAT-02: L-03 normalised keys", () => {
  test("a key with a diacritic, Arabic letter forms, doubled space or edge space", () => {
    for (const key of ["دِل", "دي", "دك", "دل  دار", " دل", ""])
      expect(one({ key })).toContain("L-03 m:1");
    expect(one({ key: "دل دار", syllables: "دِل+دار" })).toEqual([]);
  });
});

describe("WP-DAT-02: L-04 syllables spell the key", () => {
  test("legacy pronunciation conventions are accepted", () => {
    const ok: [string, string][] = [
      ["آئس", "آ+اِس"], // ئ written as ا
      ["آؤ", "آ+او"], // ؤ as او
      ["دل دار", "دِل+دار"],
      ["حرکت ناملائم", "حَر+کَتے+نا+مُ+لا+اِم"], // izafat ے
      ["تشدد", "تَشَد+دُد"], // tashdid doubles
      ["گچھا", "گُچھ+چھا"], // a doubled aspirate
      ["الرحمن", "اَر+رَح+مان"], // the article assimilated
      ["فی الحال", "فِل+حال"], // the article as ل
      ["نورالسموات", "نُو+رُس+سَما+وات"], // mid-word, before its noun
      ["نفس تحت الذات", "نَف+سے+تَح+تُز+ذات"], // assimilated, as sounded (ذ → ز)
      ["خواب", "خاب"], // silent و
      ["انبار", "اَم+بار"], // ن → م before ب
      ["ذکر", "زِکْر"], // ذ by its sound
      ["قاضی", "قا+زی"], // ض by its sound
      ["انہوں", "اُ+نھوں"], // نہ and مہ for نھ and مھ
      ["کمہار", "کُمھار"],
    ];
    for (const [k, s] of ok) expect(spells(k, s)).toBe(true);
  });
  test("a wrong consonant, a missing or extra consonant, a language in the column", () => {
    const bad: [string, string][] = [
      ["کما", "گَما"],
      ["ذہن", "ذھِن"], // no aspirate: only نہ and مہ
      ["پشپ", "پُشْت"],
      ["عدم ثبوت", "عَدَم+ثُبُوب"],
      ["آتشی گولے", "آ+تَشی+گو"],
      ["ترن", "سنسکرت"],
      ["پان", "13"],
      ["دل", "دِلم"],
      ["خیال", "خی"], // ال ends the word: not the article
      ["گالف", "گاف"], // the article is never silent
      ["فی الحال", "فی+حال"],
      ["الکتاب", "اب+کتاب"], // only ل or the next letter
      ["ال کتاب", "اک+کتاب"], // the next letter must be in the same word
    ];
    for (const [k, s] of bad) expect(spells(k, s)).toBe(false);
    expect(one({ syllables: "دِر" })).toContain("L-04 m:1");
  });
  test("a base row needs syllables; an exception has none", () => {
    expect(one({ syllables: "" })).toContain("L-04 m:1");
    expect(
      one({ id: "e:1", kind: "exception", language: "", codes: "=", syllables: "دِل" }),
    ).toContain("L-04 e:1");
  });
});

describe("WP-DAT-02: L-05 senses", () => {
  test("duplicate base sense, a gap, a non-base row with a sense, a non-number", () => {
    expect(one({}, { id: "m:2" })).toContain("L-05 m:2");
    expect(one({ sense: "1" })).toContain("L-05 m:1");
    expect(
      one({}, { id: "p:1", key: "دل", sense: "1", language: "", kind: "plural", parent: "m:1" }),
    ).toContain("L-05 p:1");
    expect(one({}, { id: "p:1", language: "", kind: "plural", parent: "m:1" })).toEqual([]);
  });
  test("exact messages; a non-integer sense is L-06, not L-05", () => {
    const msgs = (...rows: Cells[]): string[] =>
      run([file(rows.map((r) => row(r)))])
        .filter((i) => i.level === "error")
        .map((i) => `${i.rule} ${i.id}: ${i.message}`);
    expect(
      msgs({}, { id: "p:1", key: "دل", sense: "1", language: "", kind: "plural", parent: "m:1" }),
    ).toEqual(["L-05 p:1: a plural must have sense 0"]);
    expect(msgs({ sense: "a" })).toEqual(['L-06 m:1: sense "a"']);
    expect(msgs({ sense: "-1" })).toEqual(['L-06 m:1: sense "-1"']);
  });
});

describe("WP-DAT-02: L-06 enumerations and numbers", () => {
  test("language, kind, freq, prior, rime", () => {
    const cases: Cells[] = [
      { language: "klingon" },
      { language: "" },
      { language: "persian,persian" },
      { language: "persian,unknown" },
      { language: "Persian" },
      { kind: "noun" },
      { freq: "1.5" },
      { prior: "" },
      { prior: "-1" },
      { rime: "ل" },
    ];
    for (const c of cases) expect(one(c)).toContain("L-06 m:1");
    expect(one({}, { id: "p:1", language: "persian", kind: "plural", parent: "m:1" })).toContain(
      "L-06 p:1",
    );
    expect(one({ language: "unknown", freq: "12" })).toEqual([]);
  });
});

describe("WP-DAT-02: L-07 codes", () => {
  test("codes exactly for exceptions, over - = x, at most three", () => {
    expect(one({ codes: "=" })).toContain("L-07 m:1");
    const ex = (codes: string): string[] =>
      one({ id: "e:1", kind: "exception", language: "", syllables: "", codes });
    expect(ex("")).toContain("L-07 e:1");
    expect(ex("=X")).toContain("L-07 e:1");
    expect(ex("= -")).toContain("L-07 e:1");
    expect(ex("=|=|=|=")).toContain("L-07 e:1");
    expect(ex("=||=")).toContain("L-07 e:1");
    expect(ex("=-|x|==")).toEqual([]);
  });
});

describe("WP-DAT-02: L-08 parents", () => {
  test("missing, dangling, not a base, or set on a base", () => {
    const child = (parent: string): Cells => ({ id: "p:1", language: "", kind: "plural", parent });
    expect(one({}, child(""))).toContain("L-08 p:1");
    expect(one({}, child("m:9"))).toContain("L-08 p:1");
    expect(
      one({}, child("v:1"), { id: "v:1", language: "", kind: "variation", parent: "m:1" }),
    ).toContain("L-08 p:1");
    expect(one({ parent: "m:2" }, { id: "m:2", sense: "1" })).toContain("L-08 m:1");
  });
});

describe("WP-DAT-02: L-09 syllables a weight rule can classify", () => {
  test("a syllable of marks only, or of more than five letters", () => {
    expect(one({ key: "اجداد", syllables: "اج+َ+داد" })).toContain("L-09 m:1");
    expect(one({ key: "اسکریننگ", syllables: "اِس+کِریننْگ" })).toContain("L-09 m:1");
    expect(one({ key: "روشن بابوں", syllables: "رَو+شَن+با+بو+ں" })).toContain("L-09 m:1");
  });
  test("ھ and ں do not count; words of one or two letters skip the split (R-LEX-050)", () => {
    expect(one({ key: "بھائیوں", syllables: "بھا+اِیوں" })).not.toContain("L-09 m:1");
    expect(one({ key: "دل", syllables: "َ" })).not.toContain("L-09 m:1");
  });
});

describe("WP-DAT-02: L-10 placeholders", () => {
  test("NF, TODO, NULL or a question mark in a shipped column; the note may say anything", () => {
    for (const c of [
      { muarrab: "NF" },
      { muarrab: "TODO" },
      { muarrab: "د?ل" },
      { freq: "NULL" },
      { muarrab: "null" },
    ])
      expect(one(c)).toContain("L-10 m:1");
    expect(one({ note: "TODO: check? NF" })).toEqual([]);
  });
});

describe("WP-DAT-02: L-11 files and order", () => {
  test("the wrong file, a bad file name, rows out of order", () => {
    expect(errs([file([row()], "u0627.tsv")])).toContain("L-11 m:1");
    expect(errs([file([row()], "dal.tsv")])).toContain("L-11 ");
    const disorder = file([row({ id: "m:2", key: "دن", syllables: "دِن" }), row()]);
    expect(errs([disorder])).toContain("L-11 m:1");
    const tables = file([row({ id: "p:1", language: "", kind: "plural", parent: "m:1" }), row()]);
    expect(errs([tables])).toContain("L-11 m:1");
    // Two rows with the same sort key are out of order too (and L-02, L-05).
    expect(errs([file([row(), row()])])).toEqual(["L-02 m:1", "L-05 m:1", "L-11 m:1"]);
  });
});

describe("WP-DAT-02: baseline", () => {
  const bad = file([row({ syllables: "دِر" })]);
  test("a baselined finding is listed, not an error", () => {
    const issues = run([bad], [{ id: "m:1", rule: "L-04" }]);
    expect(issues.map((i) => [i.rule, i.level])).toEqual([["L-04", "baselined"]]);
  });
  test("an entry that no longer fires, or names a rule that cannot be baselined, is an error", () => {
    expect(errs([file([row()])], [{ id: "m:1", rule: "L-04" }])).toEqual(["baseline m:1"]);
    const notBaselinable = errs([file([row({ key: "دِل" })])], [{ id: "m:1", rule: "L-03" }]);
    expect(notBaselinable).toContain("L-03 m:1");
    expect(notBaselinable).toContain("baseline m:1");
    expect(errs([bad], [{ id: "m:2", rule: "L-04" }])).toEqual(["L-04 m:1", "baseline m:2"]);
  });
  test("the file lists baselinable errors only, and reads back", () => {
    const issues = run([file([row({ syllables: "دِر", muarrab: "NF" })])]);
    const text = baselineFile(issues);
    expect(text).toBe("id\trule\nm:1\tL-04\n");
    expect(readBaseline(text)).toEqual([{ id: "m:1", rule: "L-04" }]);
    expect(() => readBaseline("id\n")).toThrow(/header/);
    expect(() => readBaseline("id\trule\nm:1\tL-04\tx\n")).toThrow(/two columns/);
    expect(() => readBaseline("id\trule\nm:1\tL-04\nm:2\tL-04\nm:1\tL-04\n")).toThrow(
      "lint-baseline.tsv:4: L-04 m:1 listed twice",
    );
    // The same row under two rules is two entries, not a repeat.
    expect(readBaseline("id\trule\nm:1\tL-04\nm:1\tL-09\n")).toHaveLength(2);
  });
});

describe("WP-DAT-02: committed lexicon", () => {
  const dir = join(import.meta.dir, "..", "..", "..", "data", "lexicon");
  test("passes, with exactly the baselined legacy findings", async () => {
    const names = (await readdir(dir)).filter((f) => /^u[0-9A-F]+\.tsv$/.test(f)).sort();
    const files: LexFile[] = [];
    for (const name of names)
      files.push({ name, bytes: new Uint8Array(await Bun.file(join(dir, name)).arrayBuffer()) });
    const issues = lintLexicon(
      files,
      readBaseline(await Bun.file(join(dir, "lint-baseline.tsv")).text()),
    );
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    const count = (rule: string): number => issues.filter((i) => i.rule === rule).length;
    // Pinned: a pull request that grows the baseline has to change these.
    expect([count("L-04"), count("L-08"), count("L-09")]).toEqual([1115, 10, 87]);
  });
});
