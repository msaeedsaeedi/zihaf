// SPDX-License-Identifier: GPL-2.0-only
// The review sheet and its import into the golden table (#116, ADR-040).
// The good row is the one golden.test.ts works by hand from Bahr-ul-Fasahat
// p. 249 (Rind); each test breaks the sheet in one way.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFeet, readMetres } from "../src/catalogue/index.ts";
import {
  checkGolden,
  importReview,
  readGolden,
  readReview,
  REVIEW_HEADER,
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
});
