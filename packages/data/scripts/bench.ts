// SPDX-License-Identifier: GPL-2.0-only
// The benchmark suite (WP-QA-02, src/bench.ts) on this working tree.
//
//   bun packages/data/scripts/bench.ts [--variant name=<json overrides>]... [--json out.json] [--report]
//
// Without --variant the variants are the two profiles, the baseline of
// ADR-028. A variant's overrides are engine configuration, e.g.
// --variant 'cap4={"profile":"improved","maxReadingsPerWord":4}'. --report
// writes docs/evidence/benchmark.md; otherwise the report goes to standard
// output.

import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createEngine, type EngineConfig } from "@zihaf/engine";
import { developmentLines } from "../src/behaviour.ts";
import { benchmark, benchReport, readOracleLines, type Variant } from "../src/bench.ts";
import { catalogueArtefact, readMetres } from "../src/catalogue/index.ts";
import { brotliSize, encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";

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

const variants: Variant<Partial<EngineConfig>>[] =
  v.variant === undefined || v.variant.length === 0
    ? [
        { name: "parity", overrides: { profile: "parity" } },
        { name: "improved", overrides: { profile: "improved" } },
      ]
    : v.variant.map((s) => {
        const at = s.indexOf("=");
        if (at < 1) throw new Error(`--variant ${s}: expected name={json}`);
        const overrides: unknown = JSON.parse(s.slice(at + 1));
        if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides))
          throw new Error(`--variant ${s}: overrides must be a JSON object`);
        return { name: s.slice(0, at), overrides: overrides as Partial<EngineConfig> };
      });

const lexicon = encodeLexicon(keyReadings(await readLexicon(join(ROOT, "data", "lexicon")))).bytes;
const artefact = catalogueArtefact(
  readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
);
const catalogue: unknown = JSON.parse(JSON.stringify(artefact));
const engine = createEngine({ lexicon, catalogue });
// A bad override fails here, before the long run (resolveConfig throws).
for (const x of variants) engine.scanLine("", x.overrides);

const idOf = new Map(artefact.metres.map((m) => [m.legacyIndex, m.id]));
const oracle = readOracleLines(
  readFileSync(join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"), "utf8"),
  idOf,
);
const results = benchmark(engine, variants, {
  lines: developmentLines(ROOT),
  oracle,
  timed: "differential",
});

const bundle = await Bun.build({
  entrypoints: [join(ROOT, "packages", "engine", "src", "index.ts")],
  minify: true,
  target: "browser",
});
const output = bundle.outputs[0];
if (!bundle.success || !output) throw new Error("engine bundle failed");
const sizes = {
  engineBrotli: brotliSize(new Uint8Array(await output.arrayBuffer())),
  lexiconBrotli: brotliSize(lexicon),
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
if (v.report) await writeFile(join(ROOT, "docs", "evidence", "benchmark.md"), text);
else process.stdout.write(text);
if (v.json)
  await writeFile(
    v.json,
    `${JSON.stringify({ commit: git(["rev-parse", "HEAD"]), dirty, sizes, results }, null, 1)}\n`,
  );
