// SPDX-License-Identifier: GPL-2.0-only
// The review sheet and its import into the golden table (#116, ADR-040).
// The good row is the one golden.test.ts works by hand from Bahr-ul-Fasahat
// p. 249 (Rind); each test breaks the sheet in one way.

import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { readFeet, readMetres } from "../src/catalogue/index.ts";
import {
  checkGolden,
  importReview,
  lineKey,
  readGolden,
  readReview,
  readTable,
  REVIEW_HEADER,
  ruleIdsOf,
  writeGolden,
} from "../src/corpus/index.ts";

const CAT = join(import.meta.dir, "..", "..", "..", "data", "catalogue");
const context = {
  feet: readFeet(readFileSync(join(CAT, "feet.tsv"), "utf8")),
  metres: readMetres(readFileSync(join(CAT, "metres.tsv"), "utf8")),
  corpus: new Map<string, { poet: string; text: string }>(),
  heldOut: new Set<string>(),
  ghalib: new Set<string>(),
};

const GOOD = {
  id: "g:1a",
  poet: "Rind",
  text: "موافقت میں عناصر کی گر نفاق نہ ہوتا",
  text_source: "book",
  metre: "mujtass-musamman-makhbun",
  split: "موافقت=مفاعلن | م عناصر=فعلاتن | ک گر نفا=مفاعلن | ق نہوتا=فعلاتن",
  weights: "-=-= - -== - = -=- - ==",
  rules: "",
  book: "bahr-ul-fasahat-1927",
  page: "249",
  note: "",
  image: "https://archive.org/download/bahrulfasaahat/page/n249_w2400.jpg",
  copies: "",
  verdict: "ok",
};
type Row = typeof GOOD;
const sheet = (...rows: readonly Partial<Row>[]): string =>
  `${[
    REVIEW_HEADER.join("\t"),
    ...rows.map((r) => REVIEW_HEADER.map((h) => ({ ...GOOD, ...r })[h]).join("\t")),
  ].join("\n")}\n`;
const WHO = "maintainer, 27 Dec 2026";
const imported = (...rows: readonly Partial<Row>[]) =>
  importReview(readReview(sheet(...rows), "sheet.tsv"), WHO);

describe("golden review sheet (#116, ADR-040)", () => {
  test("a row marked ok becomes a golden line, checked by the name given", () => {
    const { image: _image, copies: _copies, verdict: _verdict, ...golden } = GOOD;
    expect(imported({})).toStrictEqual([{ ...golden, checked: WHO }]);
  });

  test("a row marked drop is left out; a row the maintainer corrected keeps the correction", () => {
    const rows = imported({ id: "g:1a", verdict: "drop" }, { id: "g:1b", note: "corrected" });
    expect(rows.map((r) => [r.id, r.note])).toEqual([["g:1b", "corrected"]]);
  });

  test("a sheet with any row unmarked, or marked otherwise, is refused whole", () => {
    expect(() => imported({ id: "g:1a" }, { id: "g:1b", verdict: "" })).toThrow(
      "1 rows have no verdict ok or drop: g:1b",
    );
    expect(() => imported({ verdict: "OK" })).toThrow("no verdict");
    expect(() => imported({ verdict: "yes" })).toThrow("no verdict");
  });

  test("a sheet with no row marked ok imports nothing and says so", () => {
    expect(() => imported({ verdict: "drop" })).toThrow("nothing to import");
  });

  test("an ok row with an empty required cell is refused, so the lint never meets it", () => {
    expect(() => imported({ book: "" })).toThrow("empty book");
    expect(() => imported({ poet: "" })).toThrow("empty poet");
    expect(() => imported({ page: "" })).toThrow("empty page");
  });

  test("nobody named as the checker: refused", () => {
    expect(() => importReview(readReview(sheet({}), "s"), " ")).toThrow("who checked");
  });

  test("a wrong header or a row with a cell too many is refused", () => {
    expect(() => readReview("id\tpoet\n", "s")).toThrow("header");
    expect(() => readReview(`${sheet({}).trimEnd()}\textra\n`, "s")).toThrow("columns");
  });

  test("written lines read back as golden lines, cell for cell", () => {
    const rows = imported({ id: "g:1a" }, { id: "g:1b", rules: "R-WGT-050" });
    expect(readGolden(writeGolden(rows), "golden.tsv")).toEqual(rows);
  });

  test("an ok does not get past the golden checks: Ghalib, wrong weights", () => {
    expect(checkGolden(imported({ poet: "غالب" }), context)).toEqual([
      "g:1a: Ghalib is not taken from a book",
    ]);
    expect(checkGolden(imported({ weights: "-=-= - -== = = -=- - ==" }), context)).toHaveLength(1);
  });

  test("the import script reads a relative sheet path from the repository root and writes nothing for an unmarked sheet", () => {
    const table = join(CAT, "..", "corpus", "golden.tsv");
    const before = readFileSync(table, "utf8");
    const dir = mkdtempSync(join(tmpdir(), "golden-review-"));
    try {
      writeFileSync(join(dir, "sheet.tsv"), sheet({ verdict: "" }));
      const run = Bun.spawnSync(
        [
          "bun",
          "scripts/import-golden.ts",
          relative(join(CAT, "..", ".."), join(dir, "sheet.tsv")),
          "--checked",
          WHO,
        ],
        { cwd: join(import.meta.dir, ".."), stderr: "pipe", stdout: "pipe" },
      );
      expect(run.exitCode).not.toBe(0);
      // It found the sheet (no ENOENT) and refused it for its missing verdict.
      expect(run.stderr.toString()).toContain("have no verdict ok or drop");
      expect(readFileSync(table, "utf8")).toBe(before);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("the golden tables and any open sheet agree with the catalogue and the corpora together", () => {
    const corpus = join(CAT, "..", "corpus");
    const sheets = readdirSync(join(corpus, "review")).filter((f) => /^golden-v0.*\.tsv$/u.test(f));
    const read = (f: string): string => readFileSync(join(corpus, f), "utf8");
    // As if every row were marked ok: each copy must already pass L-37, and the
    // sheets together with the tables, so that no ID is used twice.
    const rows = sheets.flatMap((f) =>
      readReview(read(join("review", f)), f).map((r) => ({ ...r, verdict: "ok" })),
    );
    expect(
      rows.every((r) => r.image.startsWith("https://archive.org/download/bahrulfasaahat/")),
    ).toBe(true);
    const tables = ["golden-pilot.tsv", "golden.tsv"].map((f) => readGolden(read(f), f));
    expect(tables.map((t) => t.length)).toEqual([20, 46]);
    expect(
      checkGolden([...tables.flat(), ...(rows.length > 0 ? importReview(rows, "sheet") : [])], {
        ...context,
        corpus: new Map(
          readTable("differential", read("differential.tsv"), "differential.tsv").map((r) => [
            `${r.poem}:${r.n}`,
            { poet: r.poet, text: r.text },
          ]),
        ),
        ruleIds: ruleIdsOf(
          readFileSync(join(CAT, "..", "..", "docs", "prosody", "rules.md"), "utf8"),
        ),
        // The held-out list is the data lint's to read (L-37, §7), not a test's.
        ghalib: new Set(
          readTable("ghalib", read("ghalib.tsv"), "ghalib.tsv").map((r) => lineKey(r.text)),
        ),
      }),
    ).toEqual([]);
  });
});
