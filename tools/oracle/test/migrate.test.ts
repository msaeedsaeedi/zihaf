// SPDX-License-Identifier: GPL-2.0-only
// WP-DAT-01: dump reader and lexicon migration, on a small synthetic dump
// shaped like the legacy one (the real dump is not committed).

import { describe, expect, test } from "bun:test";
import { parseValues, readTables, type Row } from "../src/dump.ts";
import { mapLanguage } from "../src/language.ts";
import { migrate, TABLES } from "../src/migrate.ts";
import { compareRows, fileFor, tsvLine } from "@zihaf/data/lexicon";

const DUMP = [
  "-- mysqldump",
  "INSERT INTO `inputdata` VALUES (1,'private line');",
  "INSERT INTO `mastertable` VALUES (1,'\u0622','\u0622  ','\u0622','\u06C1\u0646\u062F\u06CC','\\0','\\0'),(2,'\u0622 1','\u0622 ','\u0622','','\\0','\\0'),(3,'\u062F\u0644','\u062F\u0650\u0644  ','\u062F\u0650\u0644','\u0641\u0627\u0631\u0633\u06CC','\u0001','\u0001');",
  "INSERT INTO `mastertable` VALUES (4,'\u062F\u0644','\u062F\u0650\u0644  ','\u062F\u0650\u0644','\u0641\u0627\u0631\u0633\u06CC','\u0001','\u0001'),(5,'\u06A9\u062A\u0627\u0628','NF','NF',NULL,'\\0','\\0'),(6,'\u0639\u0644\u064A','\u0639\u064E\u0644\u06CC','\u0639\u064E + \u0644\u06CC','<strong class=\"selflink\">\u0639\u0631\u0628\u06CC</strong>','\\0','\\0'),(7,'\u0628\u062F?\u06CC\u0627','\u0628\u0650\u062F\u0651\u06CC\u0627','\u0628\u0650\u062F + \u062F\u06CC\u0627','','\\0','\\0'),(8,'\u0628\u0631\u06CC 4 1','\u0628\u0631\u06CC','\u0628\u0631\u06CC','','\\0','\\0');",
  "INSERT INTO `plurals` VALUES (3,'\u062F\u0644\u0648\u06BA','\u062F\u0650\u0644\u0648\u06BA','\u062F\u0650 + \u0644\u0648\u06BA '),(4,'\u062F\u0644\u0648\u06BA','\u062F\u0650\u0644\u0648\u06BA','\u062F\u0650 + \u0644\u0648\u06BA ');",
  "INSERT INTO `variations` VALUES (4,'\u062F\u06CC\u0644','\u062F\u06CC\u0644','\u062F\u06CC\u0644',NULL);",
  "INSERT INTO `exceptions` VALUES (71,'\u06C1\u06D2','x',NULL,NULL),(72,'\u0622\u067E','= -','= x',''),(73,'\u0628\u0644\u0627','=X',NULL,NULL),(74,'\u0646\u06AF\u0627\u06C1 ','=-',NULL,NULL),(75,'\u062C\u0648\u0651','==',NULL,NULL),(76,'\u0622\u067E','=-','=x',NULL);",
].join("\n");

describe("WP-DAT-01: dump reader", () => {
  test("reads only the requested tables, with MySQL escapes", () => {
    const t = readTables(DUMP, TABLES);
    expect(t.get("mastertable")).toHaveLength(8);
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
  test("an INSERT form it does not parse is an error for a wanted table, ignored for others", () => {
    expect(() =>
      readTables("INSERT IGNORE INTO `plurals` VALUES (1,'a','b','c');", TABLES),
    ).toThrow(/unsupported statement for plurals/);
    expect(() =>
      readTables("INSERT INTO `exceptions` (`id`,`Word`) VALUES (1,'a');", TABLES),
    ).toThrow(/unsupported statement for exceptions/);
    expect(readTables("INSERT IGNORE INTO `iplog` VALUES (1);", TABLES).get("plurals")).toEqual([]);
    // Unquoted, lower case, without INTO, or qualified by a database name:
    // still the wanted table, so still an error.
    for (const stmt of [
      "INSERT INTO plurals VALUES (1,'a','b','c');",
      "insert into `plurals` values (1,'a','b','c');",
      "INSERT `plurals` VALUES (1,'a','b','c');",
      "INSERT INTO `aruuz`.`plurals` VALUES (1,'a','b','c');",
      "INSERT INTO plurals(`id`) VALUES (1);",
    ])
      expect(() => readTables(stmt, TABLES)).toThrow(
        /unsupported statement for plurals at offset 0/,
      );
    // A table whose name only contains a wanted name is not wanted.
    expect(readTables("INSERT INTO plurals_old VALUES (1);", TABLES).get("plurals")).toEqual([]);
    // The plain form of an unwanted table is skipped, not parsed.
    expect(readTables("INSERT INTO `iplog` VALUES (oops", TABLES).get("plurals")).toEqual([]);
  });
  test("REPLACE statements are read too, so an unparsed one fails", () => {
    expect(() =>
      readTables("REPLACE INTO `plurals` (`a`) VALUES (1,'a','b','c');", TABLES),
    ).toThrow(/unsupported statement for plurals/);
  });
  test("the \\Z escape, and a newline between rows", () => {
    expect(parseValues("(1,'a\\Zb'),\n(2,'c');", 0).rows).toEqual([
      [1, "a\x1ab"],
      [2, "c"],
    ]);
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
    // Nothing left after cleaning is missing, never an empty value.
    for (const raw of ["<b></b>", ",", " ، + ", "<br/>,"])
      expect(mapLanguage(raw)).toEqual({ value: "unknown", cleaned: "missing" });
    // Object.prototype names are not languages.
    for (const raw of ["constructor", "toString", "__proto__", "hasOwnProperty"])
      expect(mapLanguage(raw)).toEqual({ value: "unknown", cleaned: "unrecognised" });
    expect(mapLanguage("\u0639\u0631\u0628\u06CC + \u0641\u0627\u0631\u0633\u06CC")).toEqual({
      value: "arabic,persian",
      cleaned: "list",
    });
    // One unknown name makes the whole list unknown; nothing is guessed.
    expect(mapLanguage("\u0639\u0631\u0628\u06CC\u060C xyz")).toEqual({
      value: "unknown",
      cleaned: "unrecognised",
    });
  });
});

describe("WP-DAT-01: migration", () => {
  const { rows, report } = migrate(readTables(DUMP, TABLES));
  const byId = new Map(rows.map((r) => [r.id, r]));

  test("reconciles every table: read = written + dropped + held", () => {
    expect(report.counts).toEqual({
      mastertable: { read: 8, written: 4, dropped: 1, held: 3 },
      plurals: { read: 2, written: 1, dropped: 1, held: 0 },
      variations: { read: 1, written: 1, dropped: 0, held: 0 },
      exceptions: { read: 6, written: 2, dropped: 1, held: 3 },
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
    expect(report.parityNotes.map((p) => p.id)).toEqual(["m:6", "v:1", "e:73", "m:5"]);
  });
  test("an exact duplicate is dropped; its children move to the kept row and are deduplicated there", () => {
    expect(byId.has("m:4")).toBe(false);
    expect(byId.get("p:1")).toMatchObject({ kind: "plural", parent: "m:3", language: "" });
    expect(byId.get("v:1")).toMatchObject({ kind: "variation", parent: "m:3" });
  });
  test("NF placeholders, corrupt words, rows legacy never found and invalid codes are held", () => {
    expect(report.held.map((h) => [h.id, h.reason])).toEqual([
      ["m:5", "NF placeholder"],
      ["m:7", "character lost in the legacy dump (?)"],
      ["m:8", "digit inside the word"],
      ["e:73", 'invalid weight code "=X"'],
      ["e:74", "legacy never found it: stored word has surrounding space"],
      ["e:75", "legacy never found it: stored word has diacritics"],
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
  test("a child whose parent is not flagged is an error", () => {
    const bad = new Map(readTables(DUMP, TABLES));
    bad.set("plurals", [[99, "x", "x", "x"]]);
    expect(() => migrate(bad)).toThrow(/parents differ/);
  });
  test("a child of a held entry is kept without a parent, and the note names it", () => {
    const t = new Map(readTables(DUMP, TABLES));
    t.set("plurals", [[5, "\u06A9\u062A\u0627\u0628\u06CC\u06BA", "x", "x"]]);
    const flagged = (t.get("mastertable") ?? []).map((r) =>
      r[0] === 5 ? [...r.slice(0, 6), "\u0001"] : r,
    );
    t.set(
      "mastertable",
      flagged.map((r) => (r[0] === 3 || r[0] === 4 ? [...r.slice(0, 6), "\0"] : r)),
    );
    const p = migrate(t).rows.find((r) => r.id === "p:1");
    expect(p).toMatchObject({ parent: "", note: "parent m:5 is held for review" });
  });
  test("L-05: senses are renumbered from 0 when a homograph is held", () => {
    const t = new Map(readTables(DUMP, TABLES));
    t.set("mastertable", [
      [10, "\u062F\u06CC\u067E", "NF", "NF", null, "\0", "\0"],
      [
        11,
        "\u062F\u06CC\u067E 1",
        "\u062F\u0650\u06CC\u067E",
        "\u062F\u0650\u06CC\u067E",
        "",
        "\0",
        "\0",
      ],
      [12, "\u062F\u0644 1", "\u062F\u0650\u0644", "\u062F\u0650\u0644", "", "\0", "\0"],
      [13, "\u062F\u0644 2", "\u062F\u0650\u0644", "\u062F\u0650 + \u0644", "", "\0", "\0"],
    ]);
    t.set("plurals", []);
    t.set("variations", []);
    const { rows, report } = migrate(t);
    expect(rows.filter((r) => r.kind === "base").map((r) => [r.id, r.sense])).toEqual([
      ["m:12", 0],
      ["m:13", 1],
      ["m:11", 0],
    ]);
    expect(report.steps["sense renumbered after a held or dropped homograph"]).toBe(3);
  });
  /** The synthetic dump with some tables replaced. */
  const withTables = (over: Record<string, readonly Row[]>): Map<string, readonly Row[]> => {
    const t = new Map<string, readonly Row[]>(readTables(DUMP, TABLES));
    for (const [k, v] of Object.entries(over)) t.set(k, v);
    return t;
  };
  const base = (
    id: number,
    word: string,
    taqti = "\u062F\u0650\u0644",
    lang: string | null = "",
  ): Row => [id, word, taqti, taqti, lang, "\0", "\0"];

  test("NF in the syllables alone also holds the row", () => {
    const { report } = migrate(
      withTables({
        mastertable: [[20, "\u062F\u0644", "\u062F\u0650\u0644", "NF", "", "\0", "\0"]],
        plurals: [],
        variations: [],
      }),
    );
    expect(report.held.map((h) => [h.id, h.reason])).toContainEqual(["m:20", "NF placeholder"]);
  });
  test("a digit with no space before it becomes a sense, with a parity note", () => {
    const { rows, report } = migrate(
      withTables({ mastertable: [base(20, "\u062F\u06442")], plurals: [], variations: [] }),
    );
    expect(rows.find((r) => r.id === "m:20")).toMatchObject({ key: "\u062F\u0644", sense: 0 });
    expect(report.parityNotes).toContainEqual({
      id: "m:20",
      note: 'legacy spelling "\u062F\u06442" has no space before the digit; legacy never finds it',
    });
  });
  test("a variation keeps its own language only in the note", () => {
    const { rows } = migrate(readTables(DUMP, TABLES));
    expect(rows.find((r) => r.id === "v:1")?.note).toBe("");
    const t = withTables({
      variations: [
        [
          4,
          "\u062F\u06CC\u0644",
          "\u062F\u06CC\u0644",
          "\u062F\u06CC\u0644",
          "\u0639\u0631\u0628\u06CC",
        ],
      ],
    });
    expect(migrate(t).rows.find((r) => r.id === "v:1")).toMatchObject({
      language: "",
      note: 'own language "\u0639\u0631\u0628\u06CC"',
    });
  });
  test("muarrab is normalised like the key", () => {
    const { rows } = migrate(
      withTables({
        mastertable: [
          [
            20,
            "\u0639\u0644\u06CC",
            "\u0639\u064E\u0644\u064A",
            "\u0639\u064E+\u0644\u06CC",
            "",
            "\0",
            "\0",
          ],
        ],
        plurals: [],
        variations: [],
      }),
    );
    expect(rows.find((r) => r.id === "m:20")?.muarrab).toBe("\u0639\u064E\u0644\u06CC");
  });
  test("language values cleaned of white space or split from a list get parity notes", () => {
    const { report } = migrate(
      withTables({
        mastertable: [
          base(20, "\u062F\u0644", "\u062F\u0650\u0644", "\u0639\u0631\u0628\u06CC "),
          base(
            21,
            "\u06A9\u0644",
            "\u06A9\u0644",
            "\u0639\u0631\u0628\u06CC\u060C \u0641\u0627\u0631\u0633\u06CC",
          ),
          base(22, "\u0645\u0644", "\u0645\u0644", "\u0639\u0631\u0628\u06CC"),
        ],
        plurals: [],
        variations: [],
      }),
    );
    expect(report.parityNotes.filter((p) => p.id.startsWith("m:2"))).toEqual([
      {
        id: "m:20",
        note: 'legacy language "\u0639\u0631\u0628\u06CC " did not match R-WGT-020; now arabic',
      },
      {
        id: "m:21",
        note: 'legacy language "\u0639\u0631\u0628\u06CC\u060C \u0641\u0627\u0631\u0633\u06CC" did not match R-WGT-020; now arabic,persian',
      },
    ]);
  });
  test("a no-break space splits syllables, with a parity note", () => {
    const { rows, report } = migrate(
      withTables({
        mastertable: [base(20, "\u062F\u0644", "\u062F\u0650\u00A0\u0644")],
        plurals: [],
        variations: [],
      }),
    );
    expect(rows.find((r) => r.id === "m:20")?.syllables).toBe("\u062F\u0650+\u0644");
    expect(report.parityNotes).toContainEqual({
      id: "m:20",
      note: "a no-break space in the syllables is a separator here; legacy kept it inside a syllable",
    });
  });
  test("exceptions with the same word and different codes are both kept", () => {
    const { rows } = migrate(
      withTables({
        exceptions: [
          [80, "\u062F\u0645", "=", null, null],
          [81, "\u062F\u0645", "==", null, null],
          [82, "\u062F\u0645", "= ", null, null], // the same as e:80 once cleaned
        ],
      }),
    );
    expect(rows.filter((r) => r.kind === "exception").map((r) => [r.id, r.codes])).toEqual([
      ["e:80", "="],
      ["e:81", "=="],
    ]);
  });
  test("an exception with no first code is held, with a parity note", () => {
    const { report } = migrate(withTables({ exceptions: [[80, "\u062F\u0645", "", "=", null]] }));
    expect(
      report.held.filter((h) => h.table === "exceptions").map((h) => [h.id, h.reason]),
    ).toEqual([["e:80", "no first weight code"]]);
    expect(report.parityNotes).toContainEqual({
      id: "e:80",
      note: "held: no first weight code, which legacy read as it was",
    });
  });
  test("a base row dropped as a duplicate after cleaning hands its children to the kept row", () => {
    const { rows, report } = migrate(
      withTables({
        mastertable: [
          [20, "\u062F\u0644", "\u062F\u0650\u0644", "\u062F\u0650\u0644", "", "\0", "\u0001"],
          [21, "\u062F\u0644", "\u062F\u0650\u0644 ", "\u062F\u0650\u0644", "", "\u0001", "\u0001"],
        ],
        plurals: [
          [
            20,
            "\u062F\u0644\u0648\u06BA",
            "\u062F\u0650\u0644\u0648\u06BA",
            "\u062F\u0650+\u0644\u0648\u06BA",
          ],
          [
            21,
            "\u062F\u0644\u0648\u06BA",
            "\u062F\u0650\u0644\u0648\u06BA",
            "\u062F\u0650+\u0644\u0648\u06BA",
          ],
          [
            21,
            "\u062F\u0644\u06CC\u06BA",
            "\u062F\u0650\u0644\u06CC\u06BA",
            "\u062F\u0650+\u0644\u06CC\u06BA",
          ],
        ],
        variations: [[21, "\u062F\u06CC\u0644", "\u062F\u06CC\u0644", "\u062F\u06CC\u0644", null]],
        exceptions: [],
      }),
    );
    expect(rows.map((r) => [r.id, r.parent])).toEqual([
      ["m:20", ""],
      ["p:1", "m:20"],
      ["p:3", "m:20"],
      ["v:1", "m:20"],
    ]);
    expect(report.parityNotes).toContainEqual({
      id: "v:1",
      note: "parent m:21 was a duplicate of m:20 after cleaning; legacy never returned this variation through the entry",
    });
    expect(report.counts.plurals).toEqual({ read: 3, written: 2, dropped: 1, held: 0 });
    expect(report.counts.mastertable).toEqual({ read: 2, written: 1, dropped: 1, held: 0 });
  });
  test("L-05: renumbering follows sense order, not dump order", () => {
    const { rows } = migrate(
      withTables({
        mastertable: [
          base(20, "\u062F\u0644 2"),
          base(21, "\u062F\u0644 1"),
          [22, "\u062F\u0644", "NF", "NF", null, "\0", "\0"],
        ],
        plurals: [],
        variations: [],
        exceptions: [],
      }),
    );
    expect(rows.map((r) => [r.id, r.sense])).toEqual([
      ["m:21", 0],
      ["m:20", 1],
    ]);
  });
  test("L-05: a repeated sense is renumbered upwards too", () => {
    const { rows } = migrate(
      withTables({
        mastertable: [
          base(20, "\u062F\u0644 1", "\u062F\u0650\u0644"),
          base(21, "\u062F\u0644 1", "\u062F\u064F\u0644"),
          base(22, "\u062F\u0644 1", "\u062F\u064E\u0644"),
        ],
        plurals: [],
        variations: [],
        exceptions: [],
      }),
    );
    expect(rows.map((r) => [r.id, r.sense])).toEqual([
      ["m:20", 0],
      ["m:21", 1],
      ["m:22", 2],
    ]);
  });
  test("a tab, newline or CR inside a value fails the TSV writer", () => {
    const r = migrate(readTables(DUMP, TABLES)).rows[0];
    if (!r) throw new Error("no rows");
    for (const bad of ["a\tb", "a\nb", "a\rb"])
      expect(() => tsvLine({ ...r, note: bad })).toThrow(/tab or newline in/);
  });
});
