// SPDX-License-Identifier: GPL-2.0-only
// The scoring script of the evaluation protocol (docs/evidence/eval-protocol.md
// §10; WP-RES-01). It reads only the files it is given.
//
//   bun packages/data/scripts/score.ts plan PLAN.json [--json]
//       score every hypothesis of the plan, apply Holm, print a Markdown table
//       (or JSON); file paths in the plan are relative to the plan's folder
//   bun packages/data/scripts/score.ts metric METRIC TRUTH OUTPUT [--format score|zihaf-scan|zihaf-islah]
//       one metric for one output file: rate, counts and lines without an answer
//
// Metrics: acc01, acc01exact, acc09, acc10, acc07, acc07notSure, acc05word,
// acc05top3 (§4; BM-ACC-02 is acc01 on poem-level files).

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { readMetres } from "../src/catalogue/index.ts";
import {
  type Format,
  formatRate,
  METRICS,
  type Metric,
  outputsOf,
  type Plan,
  reportMarkdown,
  runPlan,
  scoreMetric,
  summary,
} from "../src/eval/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const families = new Map(
  readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")).map((m) => [
    m.id,
    m.family,
  ]),
);

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = rest.indexOf(name);
  return i < 0 ? undefined : rest[i + 1];
};
const usage = (): never => {
  console.error(
    "usage: score.ts plan PLAN.json [--json] | score.ts metric METRIC TRUTH OUTPUT [--format F]",
  );
  process.exit(2);
};

if (cmd === "plan") {
  const file = rest[0] ?? usage();
  const dir = dirname(resolve(file));
  const plan = JSON.parse(readFileSync(file, "utf8")) as Plan;
  const results = runPlan(plan, (f) => readFileSync(resolve(dir, f), "utf8"), families);
  console.log(rest.includes("--json") ? JSON.stringify(results, null, 2) : reportMarkdown(results));
} else if (cmd === "metric") {
  const [metric, truth, output] = rest;
  if (metric === undefined || truth === undefined || output === undefined) usage();
  if (!(METRICS as readonly string[]).includes(metric ?? "")) {
    console.error(`unknown metric ${metric}; one of ${METRICS.join(", ")}`);
    process.exit(2);
  }
  const outputs = outputsOf(
    readFileSync(output ?? "", "utf8"),
    (flag("--format") ?? "score") as Format,
  );
  const s = summary(
    scoreMetric(metric as Metric, readFileSync(truth ?? "", "utf8"), outputs, families),
  );
  console.log(`${metric}: ${formatRate(s)}; no answer on ${s.noAnswer}`);
} else usage();
