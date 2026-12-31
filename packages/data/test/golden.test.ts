// SPDX-License-Identifier: GPL-2.0-only
// The checks of a golden line copied from a book (#116, ADR-036, ADR-040).
// The good row is worked by hand from Bahr-ul-Fasahat p. 249 (Rind); each
// test breaks one thing in it.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFeet, readMetres } from "../src/catalogue/index.ts";
import {
  checkGolden,
  GOLDEN_HEADER,
  lineHash,
  lineKey,
  readGolden,
  readTable,
  ruleIdsOf,
} from "../src/corpus/index.ts";

const CAT = join(import.meta.dir, "..", "..", "..", "data", "catalogue");
const context = {
  feet: readFeet(readFileSync(join(CAT, "feet.tsv"), "utf8")),
  metres: readMetres(readFileSync(join(CAT, "metres.tsv"), "utf8")),
  corpus: new Map([["mir:1:2", { poet: "mir", text: "یہ بات اور ہے" }]]),
  heldOut: new Set([lineHash("یہ لائن الگ ہے")]),
  ghalib: new Set([lineKey("یہ غزل کی لائن ہے")]),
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
  checked: "maintainer, 21 Dec 2026",
};
type Sheet = typeof GOOD;
const file = (...rows: readonly Partial<Sheet>[]): string =>
  `${[
    GOLDEN_HEADER.join("\t"),
    ...rows.map((r) => GOLDEN_HEADER.map((h) => ({ ...GOOD, ...r })[h]).join("\t")),
  ].join("\n")}\n`;
const check = (...rows: readonly Partial<Sheet>[]): string[] =>
  checkGolden(readGolden(file(...rows), "golden.tsv"), context);

describe("golden lines (#116)", () => {
  test("a good row has no finding", () => {
    expect(check({})).toEqual([]);
  });

  test("a wrong header, a missing cell and an empty required cell are refused", () => {
    expect(() => readGolden("id\tpoet\n", "golden.tsv")).toThrow("header");
    expect(() => readGolden(`${file({}).trimEnd()}\textra\n`, "golden.tsv")).toThrow("columns");
    expect(() => readGolden(file({ page: "" }), "golden.tsv")).toThrow("empty page");
    // A line counts only once it is checked (ADR-040).
    expect(() => readGolden(file({ checked: "" }), "golden.tsv")).toThrow("empty checked");
  });

  test("an ID used twice", () => {
    expect(check({}, {})).toEqual(["g:1a: listed twice"]);
  });

  test("word weights that do not add up to the printed feet", () => {
    expect(check({ weights: "-=-= - -== = = -=- - ==" })).toEqual([
      "g:1a: the weights -=-=--====-=--== are not those of the feet -=-=--==-=-=--==",
    ]);
  });

  test("a word without a weight, or a weight without a word", () => {
    expect(check({ weights: "-=-= - -== - = -=- -==" })).toEqual(["g:1a: 8 words, 7 weights"]);
    expect(check({ weights: "-=-= - -== - = -=- - = =" })).toEqual(["g:1a: 8 words, 9 weights"]);
  });

  test("rules must be in the rule specification, each once", () => {
    const spec = "#### R-WGT-050 Noon ghunna adds no weight\n\n#### R-CRW-010 Izafat\n";
    const ruleIds = ruleIdsOf(spec);
    expect([...ruleIds]).toEqual(["R-WGT-050", "R-CRW-010"]);
    const withSpec = (rules: string): string[] =>
      checkGolden(readGolden(file({ rules }), "golden.tsv"), { ...context, ruleIds });
    expect(withSpec("R-WGT-050;R-CRW-010")).toEqual([]);
    expect(withSpec("R-ZZZ-999")).toEqual([
      "g:1a: rule R-ZZZ-999 is not in the rule specification",
    ]);
    expect(withSpec("R-WGT-050;R-WGT-050")).toEqual(["g:1a: a rule is listed twice"]);
  });

  test("rules are rule IDs joined by ;, or none", () => {
    expect(check({ rules: "R-WGT-050;R-CRW-010" })).toEqual([]);
    expect(check({ rules: "R-WGT-050; R-CRW-010" })).toEqual([
      "g:1a: rule  R-CRW-010 is not a rule ID",
    ]);
    expect(check({ rules: "noon ghunna" })).toEqual(["g:1a: rule noon ghunna is not a rule ID"]);
  });

  test("a weight that is not written in = and -", () => {
    expect(check({ weights: "-=-= - -== - = -x- - ==" })).toContain("g:1a: weight -x-");
  });

  test("an open word is allowed only with a note, and the rest still has to fit", () => {
    const weights = "-=-= - -== - = ? - ==";
    expect(check({ weights })).toEqual(["g:1a: an open word needs a note"]);
    expect(check({ weights, note: "the split is torn" })).toEqual([]);
    expect(check({ weights: "-=-= = -== - = ? - ==", note: "torn" })).toHaveLength(1);
  });

  test("a piece without a foot, and a foot nobody knows", () => {
    expect(check({ split: GOOD.split.replace("=مفاعلن", "") })).toContain(
      "g:1a: no foot for موافقت",
    );
    expect(check({ split: GOOD.split.replace("مفاعلن", "مفاعلنن") })).toContain(
      "g:1a: unknown foot مفاعلنن",
    );
  });

  test("feet that are not those of the metre", () => {
    expect(check({ metre: "mujtass-musamman-makhbun-mahzuf" })).toEqual([
      "g:1a: the feet are not those of mujtass-musamman-makhbun-mahzuf",
    ]);
    expect(check({ metre: "mujtass" })).toEqual(["g:1a: mujtass is not in the catalogue"]);
  });

  test("an extra final short is the metre's, and at its caesura too", () => {
    const munsareh = {
      text: "دل میں ہم اپنے نیاز رکھتے ہیں سو طرح راز",
      metre: "munsareh-musamman-matvi-maksuf",
      split: "دل م ہمپ=مفتعلن | نے نیاز=فاعلات | رکت ہ سو=مفتعلن | طرح راز=فاعلات",
      weights: "= - - == -=- =- - = =- =-",
    };
    expect(check(munsareh)).toEqual([]);
    // The same short after the third foot, where there is no caesura.
    expect(
      check({
        ...munsareh,
        split: "دل م ہمپ=مفتعلن | نے نیا=فاعلن | رکت ہ سور=مفتعلان | طرح راز=فاعلات",
        weights: "= - - == -= =- - =- =- =-",
      }),
    ).toEqual(["g:1a: the feet are not those of munsareh-musamman-matvi-maksuf"]);
  });

  test("فاعلان, فاعلیان and فاع are فاعلن, فاعلاتن and فع with the extra short, only at the end", () => {
    // Made-up words: only the printed feet and the weights are under test here.
    const row = (metre: string, split: string, weights: string) =>
      check({ text: "یک دو تین", metre, split, weights });
    expect(row("ramal-musaddas-mahzuf", "ی=فاعلاتن | د=فاعلاتن | ت=فاعلان", "=-== =-== =-=-")).toEqual(
      [],
    );
    expect(
      row("ramal-musaddas-salim", "ی=فاعلاتن | د=فاعلاتن | ت=فاعلیان", "=-== =-== =-==-"),
    ).toEqual([]);
    expect(
      check({
        text: "یک دو تین چار",
        metre: "rubai-hazaj-musamman-akhrab-makfuf-abtar",
        split: "ی=مفعول | د=مفاعیل | ت=مفاعیلن | چ=فاع",
        weights: "==- -==- -=== =-",
      }),
    ).toEqual([]);
    // فعلان is فعلن with its short, with the ع still (==-) or moving (--=-).
    expect(
      check({
        text: "یک دو تین چار",
        metre: "mujtass-musamman-makhbun-mahzuf",
        split: "ی=مفاعلن | د=فعلاتن | ت=مفاعلن | چ=فعلان",
        weights: "-=-= --== -=-= --=-",
      }),
    ).toEqual([]);
    // Not where the metre's last foot is فعلن with a still ع (==), nor before the last foot.
    expect(
      check({
        text: "یک دو تین",
        metre: "khafif-musaddas-makhbun-mahzuf-maqtu-2",
        split: "ی=فعلاتن | د=مفاعلن | ت=فعلان",
        weights: "--== -=-= --=-",
      }),
    ).toEqual(["g:1a: the weights --==-=-=--=- are not those of the feet --==-=-===-"]);
    expect(
      check({
        text: "یک دو تین چار",
        metre: "mujtass-musamman-makhbun-mahzuf",
        split: "ی=مفاعلن | د=فعلان | ت=مفاعلن | چ=فعلن",
        weights: "-=-= --=- -=-= --=",
      }),
    ).toContain("g:1a: the feet are not those of mujtass-musamman-makhbun-mahzuf");
    // Not at the first foot, where the metre allows no extra short.
    expect(
      row("ramal-musaddas-salim", "ی=فاعلیان | د=فاعلاتن | ت=فاعلاتن", "=-==- =-== =-=="),
    ).toEqual(["g:1a: the feet are not those of ramal-musaddas-salim"]);
  });

  test("فعلان is a foot with its extra short, only where the metre allows that short", () => {
    const line = {
      text: "یہی دل ہے کہ ہوا تھا نہ کبھی بھی غمناک",
      metre: "ramal-musamman-makhbun-mahzuf-maqtu-2",
      split: "یِ ہ دل ہے=فعلاتن | ک ہوا تا=فعلاتن | ن کبی بی=فعلاتن | غمناک=فعلان",
      weights: "-- = = - -= = - -= = ==-",
    };
    expect(check(line)).toEqual([]);
    // Where the metre has مفعول (==-) as a foot, فعلان is not that foot.
    expect(
      check({
        text: "آدم کا جسم جب کہ عناصر سے مل بنا",
        metre: "muzare-musamman-akhrab-makfuf-mahzuf",
        split: "اادم ک=فعلان | جسم جبک=فاع لات | عناصر س=مفاعیل | مل بنا=فاع لن",
        weights: "== - =- = - -== - = -=",
      }),
    ).toEqual(["g:1a: the feet are not those of muzare-musamman-akhrab-makfuf-mahzuf"]);
  });

  test("a text that claims a corpus line and is not it", () => {
    expect(check({ text_source: "mir:1:2" })).toEqual([
      "g:1a: the text is not that of mir:1:2",
      "g:1a: mir:1:2 is by mir",
    ]);
    expect(check({ text_source: "mir:9:9" })).toEqual(["g:1a: no corpus line mir:9:9"]);
  });

  test("the committed pilot lines pass, against the catalogue and the corpora", () => {
    const corpus = join(CAT, "..", "corpus");
    const read = (f: string): string => readFileSync(join(corpus, f), "utf8");
    const rows = readGolden(read("golden-pilot.tsv"), "golden-pilot.tsv");
    expect(rows).toHaveLength(20);
    expect(rows.every((r) => r.checked !== "")).toBe(true);
    const differential = new Map(
      readTable("differential", read("differential.tsv"), "differential.tsv").map((r) => [
        `${r.poem}:${r.n}`,
        { poet: r.poet, text: r.text },
      ]),
    );
    expect(
      checkGolden(rows, {
        ...context,
        corpus: differential,
        // The held-out list is the data lint's to read (L-37, §7), not a test's.
        heldOut: new Set(),
        ghalib: new Set(
          readTable("ghalib", read("ghalib.tsv"), "ghalib.tsv").map((r) => lineKey(r.text)),
        ),
      }),
    ).toEqual([]);
  });

  test("a held-out line and any line of Ghalib are refused", () => {
    expect(check({ text: "یہ لائن الگ ہے" })).toContain("g:1a: is a held-out line");
    for (const poet of ["Ghalib", "Galib", "Ghaalib", "Mirza Asadullah Khan", "غالب", "اسد"])
      expect(check({ poet })).toEqual(["g:1a: Ghalib is not taken from a book"]);
    // His line under another name is caught by its text.
    expect(check({ poet: "Unknown", text: "یہ غزل کی لائن ہے" })).toContain(
      "g:1a: Ghalib is not taken from a book",
    );
  });
});
