// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-06 (#30): Hindi and zamzama metres in the improved profile
// (R-MTR-020, ADR-031). Mir lines pass; prose and broken lines fail, except
// those named here, which fit a short Hindi or zamzama metre. The counts are
// pinned so that a change to the rule or the matcher shows here.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, type LineResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const catalogue: unknown = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
);
const engine: Engine = createEngine(
  { lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue },
  { profile: "improved" },
);
const isHindi = (id: string): boolean => /^(?:hindi|zamzama)-/u.test(id);
const hindiOf = (r: LineResult): string[] =>
  r.matches.filter((m) => isHindi(m.metreId)).map((m) => m.metreId);

interface TestLine {
  readonly id: string;
  readonly cat: string;
  readonly text: string;
}
const r4: TestLine[] = JSON.parse(
  readFileSync(join(ROOT, "docs", "evidence", "r4-testset.json"), "utf8"),
);
const line = (id: string): string => {
  const l = r4.find((x) => x.id === id);
  if (!l) throw new Error(`r4: no ${id}`);
  return l.text;
};

describe("WP-ENG-06 R-MTR-020: Mir lines pass", () => {
  test("Mir's پتا پتا بوٹا بوٹا (r4 T04) fits Hindi metre with one split long", () => {
    const r = engine.scanLine(line("T04"));
    expect(r.level).toBe("fits");
    expect(
      r.matches.filter((m) => isHindi(m.metreId)).map((m) => [m.metreId, m.cost, m.weights]),
    ).toEqual([["hindi-mutaqarib-musamman-muzaaf", 1, "=x=x=x=x=--=x=xx"]]);
  });

  test("of Mir's lines that legacy puts in a Hindi or zamzama metre, most fit one", () => {
    // The oracle fixture: 3,561 lines of Mir with legacy's metres (indices
    // from 141 are its Hindi and zamzama machines). Legacy is no gold
    // standard, so this pins a count rather than asking for all.
    const mir = readFileSync(
      join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"),
      "utf8",
    )
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l) as { id: string; in: string; results?: { meters: number[] }[] })
      .filter((r) => r.id.startsWith("mir:"))
      .filter((r) => (r.results ?? []).some((x) => x.meters.some((m) => m >= 141)));
    let checked = 0;
    let fit = 0;
    for (const m of mir) {
      const r = engine.scanLine(m.in);
      if (r.level === "notChecked") continue;
      checked++;
      if (hindiOf(r).length > 0) fit++;
    }
    // R-LEX-025 reads 11 lines more, of which 10 fit; R-LEX-026 32 more, of which 25 fit.
    // Read before R-LEX-020, it moves two lines out of these metres and one in.
    // پہنچانا's sourced rows (n:157, n:158) bring one more in, mir:7116:11.
    // آہنگ without e:538's == (#305) takes mir:7125:2 out; it keeps its ramal.
    // انھوں without v:321's =x (#239) takes mir:6579:45 out; it keeps its khafif.
    // رہیں and گریں with their short first syllable, beside the nouns رہین and گرین
    // (#343), bring four in: mir:6531:23, mir:6542:28, mir:6542:52, mir:6624:104.
    expect([mir.length, checked, fit]).toEqual([467, 429, 397]);
  });
});

describe("WP-ENG-06 R-MTR-020: prose and broken lines fail", () => {
  test("r4's prose and broken lines fit no Hindi or zamzama metre, but four", () => {
    const fitting = r4
      .filter((l) => l.cat.startsWith("broken") || l.cat === "prose" || l.cat === "mixed-script")
      .filter((l) => hindiOf(engine.scanLine(l.text)).length > 0)
      .map((l) => `${l.id} ${hindiOf(engine.scanLine(l.text)).join(",")}`);
    // Short metres of four to six feet, which a short sentence can fill; the
    // hedge for a line that fits only such a metre is WP-ENG-09's "not sure"
    // (#33).
    // B07 is checked since کیے is read (R-LEX-025).
    expect(fitting).toEqual([
      "B07 hindi-mutaqarib-musaddas-muzaaf,zamzama-mutadarik-musaddas-muzaaf",
      "B10 zamzama-mutadarik-musaddas-muzaaf",
      // R-CRW-020: the و of لالہ و گل may stand apart and be long.
      "B15 hindi-mutaqarib-musaddas-muzaaf",
      "P03 hindi-mutaqarib-murabba-mahzuf",
    ]);
  });

  test("of the broken set, few lines fit only a Hindi or zamzama metre", () => {
    // data/corpus/broken.tsv: Ghalib lines with a word dropped, added or
    // replaced, which legacy rejects.
    const broken = readFileSync(join(ROOT, "data", "corpus", "broken.tsv"), "utf8")
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => l.split("\t")[1] ?? "");
    let checked = 0;
    let fits = 0;
    let onlyHindi = 0;
    for (const t of broken) {
      const r = engine.scanLine(t);
      if (r.level === "notChecked") continue;
      checked++;
      if (r.level === "fits") fits++;
      const h = hindiOf(r).length;
      if (h > 0 && h === r.matches.length) onlyHindi++;
    }
    // Three more fit since a form has the origin of its base (R-CRW-012).
    // One more since a row does not hide a verb form (R-LEX-001): بوسہ نہیں، نہ دیجیے ہی سہی,
    // a false fit, in a zamzama metre only; مانگے ہے پھر … ہوس now fits others beside its two.
    // One more since بود is also buwad (n:167): لیکن یہی کہ گیا اور بود تھا, a false fit too.
    // One fewer since typed marks choose (R-LEX-010): مدّت ہوئی کہ آشتئ چشم و گوش سمندر ہے is not
    // read with mudat; two more fit no other metre: رحم کر اپنی تمنّا پر …, مے نے کِیا حلقہ …
    // One more since مانگ is =- only (#305): مانگے ہے پھر … ہوس loses its two other fits.
    // One fewer since کِیا is did, -x (#333): مے نے کِیا حلقہ … now fits a rare metre too.
    // Three more fit since a fixed end does not hide a flexible one (#343): آیا in broken:54
    // and broken:917, کرتا in broken:879.
    expect([broken.length, checked, fits, onlyHindi]).toEqual([622, 581, 177, 33]);
  });
});
