// SPDX-License-Identifier: GPL-2.0-only
// Data lint for CI (WP-DAT-02, WP-DAT-03, WP-DAT-05, WP-ENG-03; FR-LEX-02):
// the lexicon (L-01–L-13), the metre catalogue (L-20–L-27, R-MTR-040) and the
// corpora (L-30–L-38). Exits non-zero on any error; L-12 only warns.
//
//   bun run --cwd packages/data lint:data                    check
//   bun run --cwd packages/data lint:data --warnings         also list the L-12 warnings
//   bun run --cwd packages/data lint:data --write-baseline   rewrite data/lexicon/lint-baseline.tsv
//
// The baseline lists legacy rows known to break L-04, L-08 or L-09 until a
// reviewed fix. Rewriting it is for a pull request that fixes rows (entries
// only go away) or that a reviewer agrees adds known legacy findings.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  errors as catalogueErrors,
  lintCatalogue,
  readFeet,
  readMetres,
} from "../src/catalogue/index.ts";
import {
  bareLine,
  checkGolden,
  checkRegression,
  lintCorpus,
  readTable,
} from "../src/corpus/index.ts";
import {
  committedGolden,
  goldenContext,
  regressionContext,
  regressionLines,
} from "./golden-context.ts";
import {
  baselineFile,
  type LexFile,
  lintLexicon,
  readBaseline,
  readLegacyWeights,
  SUPERSEDED_FILE,
} from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
// Strict, so that a mistyped option is an error and not a plain run.
const { values: options } = parseArgs({
  args: process.argv.slice(2),
  options: { warnings: { type: "boolean" }, "write-baseline": { type: "boolean" } },
  strict: true,
});
const LEX = join(ROOT, "data", "lexicon");
const CAT = join(ROOT, "data", "catalogue");
const CORPUS = join(ROOT, "data", "corpus");
const BASELINE = join(LEX, "lint-baseline.tsv");
const WEIGHTS = join(LEX, "migration", "legacy-weights.tsv");

const files: LexFile[] = [];
for (const name of (await readdir(LEX))
  .filter((f) => f.endsWith(".tsv") && f !== "lint-baseline.tsv" && f !== SUPERSEDED_FILE)
  .sort())
  files.push({ name, bytes: new Uint8Array(await Bun.file(join(LEX, name)).arrayBuffer()) });

if (options["write-baseline"]) {
  await Bun.write(BASELINE, baselineFile(lintLexicon(files)));
  console.log("wrote data/lexicon/lint-baseline.tsv");
}

const lex = lintLexicon(
  files,
  readBaseline(await Bun.file(BASELINE).text()),
  readLegacyWeights(await Bun.file(WEIGHTS).text()),
  // A missing table is an empty one, as readLexicon reads it (ADR-049).
  (await Bun.file(join(LEX, SUPERSEDED_FILE)).exists())
    ? await Bun.file(join(LEX, SUPERSEDED_FILE)).text()
    : undefined,
);
// Decoded strictly and with any byte-order mark kept, for the readers to reject.
const text = async (path: string): Promise<string> =>
  new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    await Bun.file(path).arrayBuffer(),
  );
const feetText = await text(join(CAT, "feet.tsv"));
const metresText = await text(join(CAT, "metres.tsv"));
const cat = lintCatalogue(readFeet(feetText), readMetres(metresText));
const differentialText = await text(join(CORPUS, "differential.tsv"));
const testGhalib = await text(join(CORPUS, "test", "ghalib.tsv"));
const testHashes = await text(join(CORPUS, "test", "hashes.txt"));
const ghalibText = await text(join(CORPUS, "ghalib.tsv"));
// The held-out lines are read here only to check the hash list and the
// split (L-33, L-34); nothing is learned or scored from them (§7).
const corpus = lintCorpus({
  sources: await text(join(CORPUS, "sources.tsv")),
  ghalib: ghalibText,
  differential: differentialText,
  spotCheck: await text(join(CORPUS, "spot-check.tsv")),
  broken: await text(join(CORPUS, "broken.tsv")),
  testGhalib,
  testHashes,
  corrections: await text(join(CORPUS, "corrections.tsv")),
});
for (const i of corpus) console.error(`data/corpus/${i.file} ${i.rule}: ${i.message}`);
// L-37: golden lines (#116, ADR-040), against the catalogue and the corpora only;
// the pilot and golden.tsv together, so an ID is not used in both.
const golden = await (async (): Promise<string[]> => {
  try {
    return checkGolden(await committedGolden(), await goldenContext());
  } catch (e) {
    return [(e as Error).message];
  }
})();
for (const m of golden) console.error(`data/corpus/golden L-37: ${m}`);
// L-38: the regression corpus (WP-QA-08, #199), against the catalogue, the corpora and the rules.
const regression = await (async (): Promise<string[]> => {
  try {
    return checkRegression(await regressionLines(), {
      ...(await regressionContext()),
      heldOutBare: new Set(
        readTable("ghalib", testGhalib, "test/ghalib.tsv").map((r) => bareLine(r.text)),
      ),
    });
  } catch (e) {
    return [(e as Error).message];
  }
})();
for (const m of regression) console.error(`data/corpus/regression.tsv L-38: ${m}`);
const lexErrors = lex.filter((i) => i.level === "error");
const catErrors = catalogueErrors(cat);
for (const i of lexErrors)
  console.error(`data/lexicon/${i.file}:${i.line} ${i.rule} ${i.id}: ${i.message}`);
for (const i of catErrors) console.error(`data/catalogue ${i.rule} ${i.id}: ${i.message}`);
const warnings = lex.filter((i) => i.level === "warning");
if (options.warnings)
  for (const i of warnings)
    console.log(`data/lexicon/${i.file}:${i.line} ${i.rule} ${i.id}: ${i.message}`);

const count = (rule: string): number =>
  lex.filter((i) => i.level === "baselined" && i.rule === rule).length;
console.log(
  `lexicon: ${files.length} files, ${lexErrors.length} errors, baselined L-04 ${count("L-04")}, L-08 ${count("L-08")}, L-09 ${count("L-09")}, L-12 warnings ${warnings.length} (--warnings lists them)`,
);
console.log(
  `catalogue: ${catErrors.length} errors, ${cat.filter((i) => i.level === "waived").length} waived findings`,
);
console.log(`corpus: ${corpus.length + golden.length + regression.length} errors`);
if (lexErrors.length + catErrors.length + corpus.length + golden.length + regression.length > 0)
  process.exit(1);
