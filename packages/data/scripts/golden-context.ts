// SPDX-License-Identifier: GPL-2.0-only
// What the golden checks (L-37, #116) compare a row with: the catalogue, the
// corpora, the held-out hash list and Ghalib's text. Shared by the data lint
// and the import of the review sheet, so both refuse the same rows. Also what
// the regression checks (L-38, #199) compare a line with.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { readFeet, readMetres } from "../src/catalogue/index.ts";
import {
  type GoldenContext,
  type GoldenLine,
  lineId,
  lineKey,
  readGhazals,
  readGolden,
  ruleIdsOf,
  readTable,
  REGRESSION_OPTIONAL,
  type RegressionContext,
  type Row,
} from "../src/corpus/index.ts";

export const ROOT = join(import.meta.dir, "..", "..", "..");
export const CORPUS = join(ROOT, "data", "corpus");
/** The golden tables, the pilot first; `golden.tsv` exists once the first sheet is imported. */
export const GOLDEN_FILES = ["golden-pilot.tsv", "golden.tsv"] as const;

// Decoded strictly and with any byte-order mark kept, for the readers to reject.
export const text = async (path: string): Promise<string> =>
  new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    await Bun.file(path).arrayBuffer(),
  );

export async function goldenContext(): Promise<GoldenContext> {
  const cat = join(ROOT, "data", "catalogue");
  return {
    feet: readFeet(await text(join(cat, "feet.tsv"))),
    metres: readMetres(await text(join(cat, "metres.tsv"))),
    corpus: new Map(
      readTable(
        "differential",
        await text(join(CORPUS, "differential.tsv")),
        "differential.tsv",
      ).map((r) => [`${r.poem}:${r.n}`, { poet: r.poet, text: r.text }]),
    ),
    heldOut: new Set((await text(join(CORPUS, "test", "hashes.txt"))).split("\n")),
    ruleIds: ruleIdsOf(await text(join(ROOT, "docs", "prosody", "rules.md"))),
    ghalib: new Set(
      readTable("ghalib", await text(join(CORPUS, "ghalib.tsv")), "ghalib.tsv").map((r) =>
        lineKey(r.text),
      ),
    ),
  };
}

/** Every line of the regression corpus. */
export const regressionLines = async (): Promise<Row<"regression">[]> =>
  readTable(
    "regression",
    await text(join(CORPUS, "regression.tsv")),
    "regression.tsv",
    REGRESSION_OPTIONAL,
  );

export async function regressionContext(): Promise<RegressionContext> {
  const golden = await goldenContext();
  const corpus = new Map(golden.corpus);
  for (const r of readTable("ghalib", await text(join(CORPUS, "ghalib.tsv")), "ghalib.tsv"))
    corpus.set(lineId(r), { poet: "ghalib", text: r.text });
  return {
    corpus,
    heldOut: golden.heldOut,
    metres: new Set(golden.metres.map((m) => m.id)),
    ruleIds: ruleIdsOf(await text(join(ROOT, "docs", "prosody", "rules.md"))),
    pritchett: readGhazals(await text(join(CORPUS, "pritchett-ghalib.tsv"))),
  };
}

/** Every committed golden line, from each table that exists. */
export async function committedGolden(): Promise<GoldenLine[]> {
  const rows: GoldenLine[] = [];
  for (const f of GOLDEN_FILES)
    if (existsSync(join(CORPUS, f))) rows.push(...readGolden(await text(join(CORPUS, f)), f));
  return rows;
}
