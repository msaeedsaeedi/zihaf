// SPDX-License-Identifier: GPL-2.0-only
// WP-DAT-01: dump reader and lexicon migration, on a small synthetic dump
// shaped like the legacy one (the real dump is not committed).

import { describe, expect, test } from "bun:test";
import { parseValues, readTables } from "../src/legacy/dump.ts";
import { mapLanguage } from "../src/legacy/language.ts";
import { compareRows, fileFor, migrate, TABLES, tsvLine } from "../src/legacy/migrate.ts";

const DUMP = [
  "-- mysqldump",
  "INSERT INTO `inputdata` VALUES (1,'private line');",
  "INSERT INTO `mastertable` VALUES (1,'\u0622','\u0622  ','\u0622','\u06C1\u0646\u062F\u06CC','\\0','\\0'),(2,'\u0622 1','\u0622 ','\u0622','','\\0','\\0'),(3,'\u062F\u0644','\u062F\u0650\u0644  ','\u062F\u0650\u0644','\u0641\u0627\u0631\u0633\u06CC','\u0001','\u0001');",
  "INSERT INTO `mastertable` VALUES (4,'\u062F\u0644','\u062F\u0650\u0644  ','\u062F\u0650\u0644','\u0641\u0627\u0631\u0633\u06CC','\u0001','\u0001'),(5,'\u06A9\u062A\u0627\u0628','NF','NF',NULL,'\\0','\\0'),(6,'\u0639\u0644\u064A','\u0639\u064E\u0644\u06CC','\u0639\u064E + \u0644\u06CC','<strong class=\"selflink\">\u0639\u0631\u0628\u06CC</strong>','\\0','\\0');",
  "INSERT INTO `plurals` VALUES (4,'\u062F\u0644\u0648\u06BA','\u062F\u0650\u0644\u0648\u06BA','\u062F\u0650 + \u0644\u0648\u06BA '),(4,'\u062F\u0644\u0648\u06BA','\u062F\u0650\u0644\u0648\u06BA','\u062F\u0650 + \u0644\u0648\u06BA ');",
  "INSERT INTO `variations` VALUES (3,'\u062F\u06CC\u0644','\u062F\u06CC\u0644','\u062F\u06CC\u0644',NULL);",
  "INSERT INTO `exceptions` VALUES (71,'\u06C1\u06D2','x',NULL,NULL),(72,'\u0622\u067E','= -','= x',''),(73,'\u0628\u0644\u0627','=X',NULL,NULL);",
].join("\n");

describe("WP-DAT-01: dump reader", () => {
  test("reads only the requested tables, with MySQL escapes", () => {
    const t = readTables(DUMP, TABLES);
    expect(t.get("mastertable")).toHaveLength(6);
    expect([...t.keys()]).toEqual([...TABLES]);
    expect(t.get("mastertable")?.[0]?.[5]).toBe("\0");
  });
  test("parses quotes, doubled quotes, NULL and numbers", () => {
    const sql = "(1,'a\\'b','c''d',NULL,-2.5),(2,'\\\\','',0,'\\n');";
    expect(parseValues(sql, 0).rows).toEqual([
      [1, "a'b", "c'd", null, -2.5],
      [2, "\\", "", 0, "\n"],
    ]);
  });
  test("fails loudly on a malformed statement", () => {
    expect(() => parseValues("(1,'x)", 0)).toThrow();
  });
});

describe("WP-DAT-01: language mapping", () => {
  test("maps Urdu names and cleans markup, white space and lists", () => {
    expect(mapLanguage("\u0639\u0631\u0628\u06CC")).toEqual({ value: "arabic" });
    expect(mapLanguage("\u0639\u0631\u0628\u06CC ")).toEqual({
      value: "arabic",
      cleaned: "whitespace",
    });
    expect(mapLanguage("<strong>\u0641\u0627\u0631\u0633\u06CC</strong>")).toEqual({
      value: "persian",
      cleaned: "markup",
    });
    expect(mapLanguage("\u0639\u0631\u0628\u06CC \u060C \u0641\u0627\u0631\u0633\u06CC")).toEqual({
      value: "arabic,persian",
      cleaned: "list",
    });
    expect(mapLanguage("")).toEqual({ value: "unknown", cleaned: "missing" });
    expect(mapLanguage(null)).toEqual({ value: "unknown", cleaned: "missing" });
    expect(mapLanguage("xyz")).toEqual({ value: "unknown", cleaned: "unrecognised" });
  });
});

describe("WP-DAT-01: migration", () => {
  const { rows, report } = migrate(readTables(DUMP, TABLES));
  const byId = new Map(rows.map((r) => [r.id, r]));

  test("reconciles every table: read = written + dropped + held", () => {
    expect(report.counts).toEqual({
      mastertable: { read: 6, written: 4, dropped: 1, held: 1 },
      plurals: { read: 2, written: 1, dropped: 1, held: 0 },
      variations: { read: 1, written: 1, dropped: 0, held: 0 },
      exceptions: { read: 3, written: 2, dropped: 0, held: 1 },
    });
  });
  test("digit suffixes become homograph senses", () => {
    expect(byId.get("m:2")).toMatchObject({ key: "\u0622", sense: 1, language: "unknown" });
    expect(byId.get("m:1")).toMatchObject({ key: "\u0622", sense: 0, language: "hindi" });
  });
  test("keys are normalised; syllables split on '+' and space, joined by '+'", () => {
    expect(byId.get("m:6")).toMatchObject({
      key: "\u0639\u0644\u06CC",
      syllables: "\u0639\u064E+\u0644\u06CC",
      language: "arabic",
    });
    expect(report.changedKeys).toEqual([
      { id: "m:6", legacy: "\u0639\u0644\u064A", key: "\u0639\u0644\u06CC" },
    ]);
    expect(report.parityNotes.map((p) => p.id)).toEqual(["m:6"]);
  });
  test("an exact duplicate is dropped and its children move to the kept row", () => {
    expect(byId.has("m:4")).toBe(false);
    expect(byId.get("p:1")).toMatchObject({ kind: "plural", parent: "m:3", language: "" });
    expect(byId.get("v:1")).toMatchObject({ kind: "variation", parent: "m:3" });
  });
  test("NF placeholders and invalid exception codes are held, not written", () => {
    expect(report.held.map((h) => [h.id, h.reason])).toEqual([
      ["m:5", "NF placeholder"],
      ["e:73", 'invalid weight code "=X"'],
    ]);
  });
  test("exception codes lose their spaces, as in legacy, and keep their order", () => {
    expect(byId.get("e:72")?.codes).toBe("=-|=x");
    expect(byId.get("e:71")?.codes).toBe("x");
  });
  test("rows are sorted by key, sense, table and number; TSV has 13 columns", () => {
    const sorted = [...rows].sort(compareRows);
    expect(rows).toEqual(sorted);
    for (const r of rows) expect(tsvLine(r).split("\t")).toHaveLength(13);
    expect(fileFor("\u0622\u067E")).toBe("u0622.tsv");
  });
  test("a table that does not reconcile is an error", () => {
    const bad = new Map(readTables(DUMP, TABLES));
    bad.set("plurals", [[99, "x", "x", "x"]]);
    expect(() => migrate(bad)).toThrow(/parents differ/);
  });
});
