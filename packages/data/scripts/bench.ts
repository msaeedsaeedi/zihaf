// SPDX-License-Identifier: GPL-2.0-only
// The benchmark suite (WP-QA-02, src/bench.ts) on this working tree.
//
//   bun run zihaf-dev bench [--variant name=<json overrides>]... [--json out.json] [--report]
//
// Without --variant the variants are the two profiles, the baseline of
// ADR-028. A variant's overrides are engine configuration, e.g.
// --variant 'cap4={"profile":"improved","maxReadingsPerWord":4}'. --report
// writes docs/evidence/benchmark.md and benchmark-ghalib-misses.tsv (the
// labelled lines a variant gets wrong, for a person to check); otherwise the
// report goes to standard output.

import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createEngine, DEFAULT_CONFIG, type EngineConfig } from "@zihaf/engine";
import { developmentLines } from "../src/behaviour.ts";
import {
  benchJson,
  benchmark,
  benchReport,
  parseVariants,
  readOracleLines,
  type Variant,
} from "../src/bench.ts";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readLabelPages, readMetreLabels, readTable } from "../src/corpus/index.ts";
import { labelledTruth, missesTsv } from "../src/eval/index.ts";
import { trainG2p, trainingWords } from "../src/g2p/index.ts";
import { brotliSize, encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";
import { writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const { values: v } = parseArgs({
  args: process.argv.slice(2),
  options: {
    variant: { type: "string", multiple: true },
    json: { type: "string" },
    report: { type: "boolean" },
  },
  strict: true,
});

// Keys are checked here, values by the engine (resolveConfig) just below.
const variants = parseVariants(v.variant, Object.keys(DEFAULT_CONFIG)) as Variant<
  Partial<EngineConfig>
>[];

const readings = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
const lexicon = encodeLexicon(readings).bytes;
const g2p = trainG2p(trainingWords(readings)).bytes;
const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const feet = readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8"));
const artefact = catalogueArtefact(metres, feet);
const catalogue: unknown = JSON.parse(JSON.stringify(artefact));
const engine = createEngine({ lexicon, catalogue, g2p });
// A bad override fails here, before the long run (resolveConfig throws).
for (const x of variants) engine.scanLine("", x.overrides);

const idOf = new Map(artefact.metres.map((m) => [m.legacyIndex ?? -1, m.id]));
const oracle = readOracleLines(
  readFileSync(join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"), "utf8"),
  idOf,
);
const labels = readFileSync(join(ROOT, "data", "corpus", "pritchett-ghalib.tsv"), "utf8");
const truth = labelledTruth(
  readTable(
    "ghalib",
    readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
    "ghalib.tsv",
  ),
  readMetreLabels(labels),
);
const lines = developmentLines(ROOT);
const results = benchmark(engine, variants, {
  lines,
  oracle,
  timed: "differential",
  labelled: {
    truth,
    families: new Map(metres.map((m) => [m.id, m.family])),
    patterns: new Map(metres.map((m) => [m.id, m.pattern])),
  },
});

const bundle = await Bun.build({
  entrypoints: [join(ROOT, "packages", "engine", "src", "internal.ts")],
  minify: true,
  target: "browser",
});
const output = bundle.outputs[0];
if (!bundle.success || !output) throw new Error("engine bundle failed");
const sizes = {
  engineBrotli: brotliSize(new Uint8Array(await output.arrayBuffer())),
  lexiconBrotli: brotliSize(lexicon),
  g2pBrotli: brotliSize(g2p),
};

const git = (args: string[]): string =>
  Bun.spawnSync(["git", ...args], { cwd: ROOT })
    .stdout.toString()
    .trim();
const dirty = git(["status", "--porcelain"]) !== "";
const text = benchReport(results, {
  commit: `${git(["rev-parse", "--short=7", "HEAD"])}${dirty ? " with uncommitted changes" : ""}`,
  date: new Date().toISOString().slice(0, 10),
  runtime: `Bun ${Bun.version} on ${process.platform}-${process.arch}`,
  sizes,
});
const misses = missesTsv(
  results.flatMap((r) => (r.metre ? [{ name: r.name, accuracy: r.metre }] : [])),
  truth,
  {
    text: new Map(lines.map((l) => [l.id, l.text])),
    pages: readLabelPages(labels),
    metres: new Map(metres.map((m) => [m.id, m])),
  },
);
if (v.report)
  await writeAll(
    join(ROOT, "docs", "evidence"),
    new Map([
      ["benchmark.md", text],
      ["benchmark-ghalib-misses.tsv", misses],
    ]),
  );
else process.stdout.write(text);
if (v.json)
  await writeFile(v.json, benchJson({ commit: git(["rev-parse", "HEAD"]), dirty, sizes, results }));
