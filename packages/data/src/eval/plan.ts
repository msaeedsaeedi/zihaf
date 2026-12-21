// SPDX-License-Identifier: GPL-2.0-only
// The confirmatory run of eval-protocol.md: each hypothesis compares a
// system with a baseline on one metric and test set; Holm's procedure over
// the family decides which are supported, and H3 also needs its verse
// condition (§1, §6). The plan names the files; WP-RES-03 writes it.

import { compare, type Comparison, nonInferior, rateCI } from "./compare.ts";
import {
  checkMetres,
  acc01,
  acc05top3,
  acc05word,
  acc07,
  acc09,
  acc10,
  fromIslahResult,
  fromLineResult,
  type MetrePatterns,
  type LineScore,
  type Output,
  readOutputs,
  readTruth,
  summary,
} from "./score.ts";
import { holm } from "./stats.ts";

export const METRICS = [
  "acc01",
  "acc01exact",
  "acc09",
  "acc10",
  "acc07",
  "acc07notSure",
  "acc05word",
  "acc05top3",
] as const;
export type Metric = (typeof METRICS)[number];
export type Format = "score" | "zihaf-scan" | "zihaf-islah";

export interface Source {
  readonly file: string;
  readonly format?: Format;
}

export interface Hypothesis {
  readonly id: string;
  readonly metric: Metric;
  readonly truth: string;
  readonly system: Source;
  readonly baseline: Source;
  readonly better: "higher" | "lower";
  /** H3: acceptance of real verse must not be lower than the baseline's by the margin or more. */
  readonly verse?: {
    readonly truth: string;
    readonly system: Source;
    readonly baseline: Source;
    readonly margin: number;
  };
}

export interface Plan {
  readonly alpha: number;
  readonly resamples: number;
  readonly seed: string;
  readonly hypotheses: readonly Hypothesis[];
}

/** Outputs from a file in one of the formats; Zihaf's are JSON lines `{"id", "result"}`. */
export function outputsOf(text: string, format: Format, patterns: MetrePatterns): Output[] {
  if (format === "score") return readOutputs(text);
  if (format !== "zihaf-scan" && format !== "zihaf-islah")
    throw new Error(`unknown format ${String(format)}; one of score, zihaf-scan, zihaf-islah`);
  const conv = format === "zihaf-scan" ? fromLineResult : fromIslahResult;
  return text
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l, i) => {
      const v = JSON.parse(l) as { id?: unknown; result?: unknown };
      if (typeof v.id !== "string" || v.result === undefined)
        throw new Error(`${format} line ${i + 1}: needs id and result`);
      return conv(v.id, v.result, patterns);
    });
}

/** Scores one output set on one metric. */
export function scoreMetric(
  metric: Metric,
  truthText: string,
  outputs: readonly Output[],
  families: ReadonlyMap<string, string>,
): LineScore[] {
  const t = readTruth(truthText);
  checkMetres(t, outputs, families);
  switch (metric) {
    case "acc01":
      return acc01(t, outputs, families);
    case "acc01exact":
      return acc01(t, outputs, families, { exact: true });
    case "acc09":
      return acc09(t, outputs);
    case "acc10":
      return acc10(t, outputs);
    case "acc07":
      return acc07(t, outputs);
    case "acc07notSure":
      return acc07(t, outputs, { notSure: true });
    case "acc05word":
      return acc05word(t, outputs);
    case "acc05top3":
      return acc05top3(t, outputs, families);
  }
}

export interface HypothesisResult {
  readonly id: string;
  readonly metric: Metric;
  readonly system: ReturnType<typeof summary>;
  readonly systemCI: [number, number];
  readonly baseline: ReturnType<typeof summary>;
  readonly baselineCI: [number, number];
  readonly comparison: Comparison;
  readonly adjustedP: number;
  readonly holmRejects: boolean;
  readonly verse: {
    readonly upper: number;
    readonly holds: boolean;
    readonly margin: number;
  } | null;
  readonly supported: boolean;
}

export function runPlan(
  plan: Plan,
  load: (file: string) => string,
  families: ReadonlyMap<string, string>,
  patterns: MetrePatterns,
): HypothesisResult[] {
  const scored = (truth: string, src: Source, metric: Metric): LineScore[] =>
    scoreMetric(
      metric,
      load(truth),
      outputsOf(load(src.file), src.format ?? "score", patterns),
      families,
    );
  const parts = plan.hypotheses.map((h) => {
    const s = scored(h.truth, h.system, h.metric);
    const b = scored(h.truth, h.baseline, h.metric);
    const comparison = compare(s, b, {
      better: h.better,
      resamples: plan.resamples,
      seed: plan.seed,
    });
    const verse =
      h.verse === undefined
        ? null
        : nonInferior(
            scored(h.verse.truth, h.verse.system, "acc07"),
            scored(h.verse.truth, h.verse.baseline, "acc07"),
            {
              margin: h.verse.margin,
              resamples: plan.resamples,
              seed: plan.seed,
            },
          );
    return { h, s, b, comparison, verse };
  });
  const decided = holm(
    parts.map((p) => p.comparison.p),
    plan.alpha,
  );
  return parts.map((p, i) => {
    const rejects = decided.reject[i] ?? false;
    return {
      id: p.h.id,
      metric: p.h.metric,
      system: summary(p.s),
      systemCI: rateCI(p.s, { resamples: plan.resamples, seed: plan.seed }),
      baseline: summary(p.b),
      baselineCI: rateCI(p.b, { resamples: plan.resamples, seed: plan.seed }),
      comparison: p.comparison,
      adjustedP: decided.adjusted[i] ?? 1,
      holmRejects: rejects,
      verse: p.verse,
      supported: rejects && (p.verse === null || p.verse.holds),
    };
  });
}

/** A rate to one decimal place with the counts behind it and, if given, its interval (§6, "Precision"). */
export function formatRate(s: ReturnType<typeof summary>, ci?: readonly [number, number]): string {
  const c = Number.isInteger(s.correct) ? String(s.correct) : s.correct.toFixed(1);
  const iv = ci === undefined ? "" : ` [${pts(ci[0])}, ${pts(ci[1])}]`;
  return `${(100 * s.rate).toFixed(1)}% (${c} of ${s.n})${iv}`;
}

const pts = (x: number): string => `${(100 * x).toFixed(1)}`;

/**
 * A value in points, with as many decimals as it takes not to print the
 * margin itself for a value on either side of it, so the verdict and the
 * number never seem to disagree (§6: nothing is rounded across a threshold).
 */
export function ptsAgainst(x: number, margin: number): string {
  for (let d = 1; d < 8; d++) {
    const s = (100 * x).toFixed(d);
    if (x === margin || Number(s) !== 100 * margin) return s;
  }
  return String(100 * x);
}

/** The results as a Markdown table. */
export function reportMarkdown(results: readonly HypothesisResult[]): string {
  const head =
    "| Hypothesis | Metric | System | Baseline | Difference (points, 95% CI) | p | Holm p | Verse condition | Supported |\n|---|---|---|---|---|---|---|---|---|";
  const rows = results.map(
    (r) =>
      `| ${r.id} | ${r.metric} | ${formatRate(r.system, r.systemCI)} | ${formatRate(r.baseline, r.baselineCI)} | ${pts(r.comparison.delta)} [${pts(r.comparison.ci[0])}, ${pts(r.comparison.ci[1])}] | ${r.comparison.p.toFixed(4)} | ${r.adjustedP.toFixed(4)} | ${r.verse === null ? "–" : `${r.verse.holds ? "holds" : "fails"} (upper ${ptsAgainst(r.verse.upper, r.verse.margin)})`} | ${r.supported ? "yes" : "no"} |`,
  );
  return `${[head, ...rows].join("\n")}\n`;
}
