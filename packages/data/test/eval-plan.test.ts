// SPDX-License-Identifier: GPL-2.0-only
// The confirmatory run (eval-protocol.md §1, §6): hypotheses scored from
// files, Holm over the family, H3's verse condition, the report, and the
// command-line script end to end.

import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Format,
  formatRate,
  outputsOf,
  type Plan,
  ptsAgainst,
  reportMarkdown,
  runPlan,
} from "../src/eval/index.ts";

const families = new Map([
  ["r1", "r"],
  ["h1", "h"],
]);
const poems = Array.from({ length: 20 }, (_, i) => `p${i}`);
const files: Record<string, string> = {
  "labels.jsonl": poems
    .map((p) => JSON.stringify({ id: `${p}:1`, unit: p, metre: "r1" }))
    .join("\n"),
  "verse.jsonl": poems.map((p) => JSON.stringify({ id: `${p}:1`, unit: p })).join("\n"),
  "right.tsv": `id\tmetres\taccepted\n${poems.map((p) => `${p}:1\tr1\tfits`).join("\n")}\n`,
  "wrong.tsv": `id\tmetres\taccepted\n${poems.map((p) => `${p}:1\th1\tno`).join("\n")}\n`,
};
const load = (f: string): string => {
  const t = files[f];
  if (t === undefined) throw new Error(`no file ${f}`);
  return t;
};
const plan: Plan = {
  alpha: 0.05,
  resamples: 999,
  seed: "zihaf-eval-1-boot",
  hypotheses: [
    // Right on every poem against wrong on every poem: δ* = 1 = δ always, so p = 1/1000.
    {
      id: "H1",
      metric: "acc01",
      truth: "labels.jsonl",
      system: { file: "right.tsv" },
      baseline: { file: "wrong.tsv" },
      better: "higher",
    },
    // The same system on both sides: δ = 0, p = 1.
    {
      id: "H2",
      metric: "acc01",
      truth: "labels.jsonl",
      system: { file: "right.tsv" },
      baseline: { file: "right.tsv" },
      better: "higher",
    },
    // Accepts fewer lines (wrong.tsv accepts none), but also refuses all the verse the baseline accepts.
    {
      id: "H3",
      metric: "acc07",
      truth: "verse.jsonl",
      system: { file: "wrong.tsv" },
      baseline: { file: "right.tsv" },
      better: "lower",
      verse: {
        truth: "verse.jsonl",
        system: { file: "wrong.tsv" },
        baseline: { file: "right.tsv" },
        margin: 0.01,
      },
    },
  ],
};

describe("runPlan", () => {
  const r = runPlan(plan, load, families, new Map());
  test("p values and Holm: H1 and H3 rejected, H2 not", () => {
    expect(r.map((x) => x.comparison.p)).toEqual([1 / 1000, 1, 1 / 1000]);
    expect(r.map((x) => x.holmRejects)).toEqual([true, false, true]);
    // Holm-adjusted: 3 × 0.001 for the smallest, then max with 2 × 0.001, then 1.
    expect(r.map((x) => +x.adjustedP.toFixed(10))).toEqual([0.003, 1, 0.003]);
  });
  test("H3 fails its verse condition, so it is not supported although Holm rejects it", () => {
    expect(r[2]?.verse).toEqual({ upper: 1, holds: false, margin: 0.01 });
    expect(r.map((x) => x.supported)).toEqual([true, false, false]);
  });
  test("the report states rates with counts, to one decimal", () => {
    const md = reportMarkdown(r);
    expect(md).toContain(
      "| H1 | acc01 | 100.0% (20 of 20) [100.0, 100.0] | 0.0% (0 of 20) [0.0, 0.0] | 100.0 [100.0, 100.0] | 0.0010 | 0.0030 | – | yes |",
    );
    expect(md).toContain(
      "| H3 | acc07 | 0.0% (0 of 20) [0.0, 0.0] | 100.0% (20 of 20) [100.0, 100.0] |",
    );
    expect(md).toContain("fails (upper 100.0) | no |");
  });
  test("a value near the margin gets the decimals it needs not to print the margin", () => {
    expect(ptsAgainst(0.0102, 0.01)).toBe("1.02");
    expect(ptsAgainst(0.0096, 0.01)).toBe("0.96");
    expect(ptsAgainst(0.00999, 0.01)).toBe("0.999");
    expect(ptsAgainst(0.01, 0.01)).toBe("1.0");
    expect(ptsAgainst(0.5, 0.01)).toBe("50.0");
  });
  test("an unknown output format is an error", () => {
    expect(() => outputsOf('{"id":"a","result":{}}', "zihaf-scn" as Format, new Map())).toThrow(
      "zihaf-scn",
    );
  });
  test("partial credit is shown to one decimal", () => {
    expect(formatRate({ correct: 1.5, n: 4, rate: 0.375, noAnswer: 0 })).toBe("37.5% (1.5 of 4)");
  });
});

describe("score.ts", () => {
  const dir = mkdtempSync(join(tmpdir(), "zihaf-score-"));
  const script = join(import.meta.dir, "..", "scripts", "score.ts");
  const catalogueTruth = join(dir, "t.jsonl");
  // Two real catalogue metres of one family and one of another (data/catalogue/metres.tsv).
  writeFileSync(
    catalogueTruth,
    [
      { id: "a", unit: "p", metre: "hazaj-musamman-salim" },
      { id: "b", unit: "p", metre: "hazaj-musamman-salim" },
      { id: "c", unit: "q", metre: "ramal-musamman-mahzuf" },
    ]
      .map((x) => JSON.stringify(x))
      .join("\n"),
  );
  writeFileSync(
    join(dir, "o.tsv"),
    "id\tmetres\na\thazaj-musamman-salim\nb\tramal-musamman-mahzuf\n",
  );
  test("metric: rate, counts and lines without an answer", () => {
    const p = Bun.spawnSync(["bun", script, "metric", "acc01", catalogueTruth, join(dir, "o.tsv")]);
    expect(p.exitCode).toBe(0);
    // Poem p: a right, b wrong (rate 1/2); poem q: c without an answer (0). The four
    // resamples pp, pq, qp, qq give 1/2, 1/3, 1/3, 0, so the 95% interval is [0, 1/2].
    expect(p.stdout.toString().trim()).toBe("acc01: 33.3% (1 of 3) [0.0, 50.0]; no answer on 1");
  });
  test("an unknown metric is refused", () => {
    const p = Bun.spawnSync(["bun", script, "metric", "acc99", catalogueTruth, join(dir, "o.tsv")]);
    expect(p.exitCode).toBe(2);
  });
});
