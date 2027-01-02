// SPDX-License-Identifier: GPL-2.0-only
// The benchmark suite (WP-QA-02, §11 "Benchmark suite"). Each named variant
// is an engine configuration; an improvement is measured on and off by
// running it as two variants (§11 "Measuring improvements", ADR-028). Metre
// accuracy is scored on Ghalib's development lines that have Pritchett's
// label (ADR-033). What needs labels the repository does not have yet (golden
// lines, prose) is reported as not measured, never estimated.

import type { LineResult, PoemResult } from "@zihaf/engine";
import type { CorpusLine, Work } from "./behaviour.ts";
import {
  type MetrePatterns,
  fromLineResult,
  metreAccuracy,
  type MetreAccuracy,
  type MixedPairs,
  mixedPairs,
  type MetreTally,
  type Output,
  poemAccuracy,
  type PoemTally,
  type Truth,
} from "./eval/index.ts";
import { G2P_BUDGET } from "./g2p/train.ts";
import { LEXICON_BUDGET } from "./lexicon/build.ts";

/** The part of the engine the suite uses, with whatever overrides a variant sets. */
export interface BenchEngine<C, R extends BenchLine = LineResult> {
  scanLine(text: string, overrides?: C): R;
  poemOf(lines: readonly R[], overrides?: C): Pick<PoemResult, "dominant">;
}
/** The part of a line result the suite reads. */
export interface BenchLine {
  readonly level: string;
  readonly matches: readonly { readonly metreId: string; readonly cost: number }[];
  readonly work: Work;
}

export interface Variant<C> {
  readonly name: string;
  readonly overrides: C;
}

/**
 * Variants from `name={json}` arguments; none means the two profiles, the
 * baseline (ADR-028). A key that is not a setting is refused: the engine
 * ignores unknown keys, so a misspelt switch would silently measure the
 * baseline. A name cannot contain "=" (the first one ends it).
 */
export function parseVariants(
  args: readonly string[] | undefined,
  settings: readonly string[],
): Variant<Record<string, unknown>>[] {
  if (args === undefined || args.length === 0)
    return [
      { name: "parity", overrides: { profile: "parity" } },
      { name: "improved", overrides: { profile: "improved" } },
    ];
  const seen = new Set<string>();
  return args.map((s) => {
    const at = s.indexOf("=");
    if (at < 1) throw new Error(`--variant ${s}: expected name={json}`);
    const name = s.slice(0, at);
    if (seen.has(name)) throw new Error(`variant "${name}" is given twice`);
    seen.add(name);
    let overrides: unknown;
    try {
      overrides = JSON.parse(s.slice(at + 1));
    } catch {
      throw new Error(`variant "${name}": overrides are not JSON`);
    }
    if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides))
      throw new Error(`variant "${name}": overrides must be a JSON object`);
    for (const k of Object.keys(overrides))
      if (!settings.includes(k)) throw new Error(`variant "${name}": unknown setting "${k}"`);
    return { name, overrides: overrides as Record<string, unknown> };
  });
}

/** A line the legacy oracle scanned, with the metres it found (scan fixture). */
export interface OracleLine {
  readonly id: string;
  readonly text: string;
  /** Metre IDs legacy finds; null where legacy throws. */
  readonly metres: readonly string[] | null;
}

export interface Acceptance {
  readonly corpus: string;
  readonly lines: number;
  readonly fits: number;
}

export interface VariantResult {
  readonly name: string;
  /** BM-ACC-07 and its counterpart on verse: lines given *fits*, per corpus. */
  readonly acceptance: readonly Acceptance[];
  /** BM-ACC-06: lines whose metres equal legacy's, of the lines legacy scans. */
  readonly oracle: { readonly lines: number; readonly agree: number };
  /** BM-WRK-01: work summed over every line scanned. */
  readonly work: Work;
  /** BM-SPD-02: median microseconds per line over the timed sample. */
  readonly medianUs: number;
  /** BM-ACC-01 on the labelled development lines, when the run was given labels. */
  readonly metre?: MetreAccuracy;
  /** BM-ACC-02 on the same poems, whole and in excerpts (R-POEM-010). */
  readonly poems?: readonly PoemTally[];
  /** Two lines from poems in different metres, which should get none. */
  readonly mixed?: MixedPairs;
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? 0 : s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

const sameSet = (a: readonly string[], b: readonly string[]): boolean => {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((m) => y.has(m));
};

/**
 * Runs every variant over the corpus lines and the oracle lines. `timed`
 * names the corpus whose lines are timed one by one (BM-SPD-02 uses the
 * differential sample); `now` is the clock, injected so tests can fix it.
 */
export function benchmark<C, R extends BenchLine>(
  engine: BenchEngine<C, R>,
  variants: readonly Variant<C>[],
  input: {
    readonly lines: readonly CorpusLine[];
    readonly oracle: readonly OracleLine[];
    readonly timed: string;
    /** Labelled lines, all of them among `lines`, and the catalogue's metre families and patterns. */
    readonly labelled?: {
      readonly truth: readonly Truth[];
      readonly families: ReadonlyMap<string, string>;
      readonly patterns: MetrePatterns;
    };
  },
  now: () => number = () => performance.now(),
): VariantResult[] {
  const { labelled } = input;
  const labelledIds = new Set(labelled?.truth.map((t) => t.id));
  const corpora = [...new Set(input.lines.map((l) => l.corpus))];
  return variants.map((v) => {
    const work = { states: 0, edges: 0, ops: 0 };
    const add = (w: Work): void => {
      work.states += w.states;
      work.edges += w.edges;
      work.ops += w.ops;
    };
    const fits = new Map<string, number>();
    const us: number[] = [];
    const outputs: Output[] = [];
    const scans = new Map<string, R>();
    for (const l of input.lines) {
      const t = now();
      const r = engine.scanLine(l.text, v.overrides);
      if (l.corpus === input.timed) us.push((now() - t) * 1000);
      add(r.work);
      if (labelledIds.has(l.id)) {
        outputs.push(fromLineResult(l.id, r, labelled?.patterns ?? new Map()));
        scans.set(l.id, r);
      }
      if (r.level === "fits") fits.set(l.corpus, (fits.get(l.corpus) ?? 0) + 1);
    }
    let agree = 0;
    let scanned = 0;
    for (const o of input.oracle) {
      const r = engine.scanLine(o.text, v.overrides);
      add(r.work);
      if (o.metres === null) continue;
      scanned++;
      if (
        sameSet(
          r.matches.map((m) => m.metreId),
          o.metres,
        )
      )
        agree++;
    }
    if (labelled && outputs.length !== labelled.truth.length)
      throw new Error(`${outputs.length} of ${labelled.truth.length} labelled lines scanned`);
    return {
      name: v.name,
      acceptance: corpora.map((corpus) => ({
        corpus,
        lines: input.lines.filter((l) => l.corpus === corpus).length,
        fits: fits.get(corpus) ?? 0,
      })),
      oracle: { lines: scanned, agree },
      work,
      medianUs: median(us),
      ...(labelled && {
        metre: metreAccuracy(labelled.truth, outputs, labelled.families),
        poems: poemAccuracy(
          labelled.truth,
          scans,
          (lines) => engine.poemOf(lines, v.overrides).dominant,
          labelled.families,
        ),
        mixed: mixedPairs(
          labelled.truth,
          scans,
          (lines) => engine.poemOf(lines, v.overrides).dominant,
          labelled.families,
        ),
      }),
    };
  });
}

/** Reads the oracle's scan fixture (scan-parity.ts) with legacy metre indices mapped to IDs. */
export function readOracleLines(jsonl: string, idOf: ReadonlyMap<number, string>): OracleLine[] {
  return jsonl
    .trim()
    .split("\n")
    .map((row) => {
      const c = JSON.parse(row) as {
        id: string;
        in: string;
        results?: { meters: number[] }[];
        error?: string;
      };
      if (c.error !== undefined) return { id: c.id, text: c.in, metres: null };
      const metres = new Set<string>();
      for (const r of c.results ?? [])
        for (const m of r.meters) {
          const id = idOf.get(m);
          if (id === undefined)
            throw new Error(`${c.id}: legacy metre ${m} is not in the catalogue`);
          metres.add(id);
        }
      return { id: c.id, text: c.in, metres: [...metres] };
    });
}

export interface Sizes {
  /** BM-SIZ-01: the engine bundle, minified, after brotli. */
  readonly engineBrotli: number;
  /** BM-SIZ-02: the lexicon artefact after brotli. */
  readonly lexiconBrotli: number;
  readonly g2pBrotli: number;
}

/** QR-06 budgets in bytes (brotli): engine 60 KB, lexicon 1.2 MB. */
export const SIZE_BUDGET = {
  engineBrotli: 60_000,
  lexiconBrotli: LEXICON_BUDGET,
  g2pBrotli: G2P_BUDGET,
} as const;

const share = (n: number, d: number): string => (d === 0 ? "–" : `${((100 * n) / d).toFixed(1)}%`);
const num = (n: number): string => n.toLocaleString("en");

/** The evidence page's section on labelled lines; nothing when no variant was scored. */
function metreSection(results: readonly VariantResult[], header: readonly string[]): string[] {
  const scored = results.flatMap((r) => (r.metre ? [{ name: r.name, metre: r.metre }] : []));
  const [one] = scored;
  if (one === undefined) return [];
  const { lines } = one.metre.all;
  const poems = one.metre.byMetre.reduce((n, m) => n + m.poems, 0);
  const row = (label: string, of: (t: MetreTally) => number): string =>
    `| ${label} | ${scored.map(({ metre: { all: a } }) => `${share(of(a), a.lines)} (${num(of(a))} of ${num(a.lines)})`).join(" | ")} |`;
  return [
    "## Metre accuracy on Ghalib's labelled development lines",
    "",
    `The ${num(lines)} lines of the ${num(poems)} development ghazals matched to one of Pritchett's, each with her metre for its ghazal as the label (\`data/corpus/pritchett-ghalib.tsv\`, ADR-033). **Development data, not a held-out result**: the engine was built and debugged on these lines, and cost learning reads them too (\`packages/data/scripts/learn-costs.ts\`). So far it reads them only to check the costs, which are learned without Ghalib; learning from their labels is #33. The held-out result is hypothesis H1's (\`docs/evidence/eval-protocol.md\`, #47), and QR-01's target is for the golden lines.`,
    "",
    "A metre is right if it is in the label's family (the `family` column of `data/catalogue/metres.tsv`), whatever its name. *Any match* counts a line if any metre the engine lists is right; *first match*, if the first listed is. *No match* includes lines the engine declines to check. Each line is scored alone: the poem's metre, below, is not used to choose among its matches. BM-ACC-01 shares a line's credit among the matches tied at the lowest cost. The parity profile gives every match cost 0, so there its whole list is one tie, and its first match is only legacy's search order.",
    "",
    ...header,
    row("right family, any match", (t) => t.any),
    row("right family, first match", (t) => t.first),
    `| BM-ACC-01, ties shared | ${scored.map(({ metre: m }) => `${share(m.top1, m.all.lines)} (${m.top1.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} of ${num(m.all.lines)})`).join(" | ")} |`,
    row("wrong metre", (t) => t.wrong),
    row("no match", (t) => t.none),
    "",
    "Every wrong or unmatched line is in `docs/evidence/benchmark-ghalib-misses.tsv`, with its text, her metre and page, and what each variant found. The label stands where a line does not fit it (ADR-033), so a miss can be the engine's, the lexicon's or a typing error in the text.",
    "",
    ...poemSection(results),
    ...scored.flatMap(({ name, metre }) => [
      `### ${name}, by labelled metre`,
      "",
      "| Labelled metre | Poems | Lines | First match | Any match | Wrong | No match |",
      "|---|--:|--:|--:|--:|--:|--:|",
      ...metre.byMetre.map(
        (m) =>
          `| \`${m.metre}\` | ${m.poems} | ${num(m.lines)} | ${num(m.first)} | ${num(m.any)} (${share(m.any, m.lines)}) | ${num(m.wrong)} | ${num(m.none)} |`,
      ),
      "",
    ]),
  ];
}

/** BM-ACC-02: the poem's metre, for the variants that choose one. */
function poemSection(results: readonly VariantResult[]): string[] {
  const chosen = results.filter((r) => r.poems?.some((t) => t.right + t.wrong > 0));
  if (chosen.length === 0) return [];
  return [
    "### The poem's metre (BM-ACC-02, R-POEM-010)",
    "",
    "The metre chosen for each ghazal as a whole, and for the same ghazals cut into runs of two to eight lines, as a shorter text would be; a last run that is too short is left out. *Right* is by family. *Close* counts the choices, right or wrong, that the engine marks as close. *None*: no family fits most of the lines. The parity profile chooses no metre (R-POEM-001).",
    "",
    "| Variant | Text | Count | Right | Right, when clear | Close | Wrong | None |",
    "|---|---|--:|--:|--:|--:|--:|--:|",
    ...chosen.flatMap((r) =>
      (r.poems ?? []).map((t) => {
        const clear = t.right + t.wrong - t.close;
        return `| ${r.name} | ${t.size === null ? "whole ghazal" : `${t.size} lines`} | ${num(t.poems)} | ${share(t.right, t.poems)} (${num(t.right)}) | ${share(t.clearRight, clear)} of ${num(clear)} | ${num(t.close)} | ${num(t.wrong)} | ${num(t.none)} |`;
      }),
    ),
    "",
    ...chosen.flatMap((r) =>
      r.mixed
        ? [
            `**Lines in different metres** (${r.name}). Of the ${num(r.mixed.pairs)} pairs made of the first lines of two ghazals in different families, ${num(r.mixed.given)} (${share(r.mixed.given, r.mixed.pairs)}) are given one metre. Some lines do scan in both metres, so 0 is not expected.`,
            "",
          ]
        : [],
    ),
  ];
}

/** The --json output. Maps (the missed lines) are written as objects; JSON alone writes them as {}. */
export function benchJson(value: {
  readonly commit: string;
  readonly results: readonly VariantResult[];
  readonly [key: string]: unknown;
}): string {
  const plain = (_: string, x: unknown): unknown => (x instanceof Map ? Object.fromEntries(x) : x);
  return `${JSON.stringify(value, plain, 1)}\n`;
}

/** The evidence page, docs/evidence/benchmark.md (generated by scripts/bench.ts). */
export function benchReport(
  results: readonly VariantResult[],
  o: {
    readonly commit: string;
    readonly date: string;
    readonly runtime: string;
    readonly sizes: Sizes;
  },
): string {
  const names = results.map((r) => r.name);
  const row = (label: string, cells: readonly string[]): string =>
    `| ${label} | ${cells.join(" | ")} |`;
  const header = [`| | ${names.join(" | ")} |`, `|---|${names.map(() => "--:").join("|")}|`];
  const corpora = results[0]?.acceptance.map((a) => a.corpus) ?? [];
  return [
    "# Benchmark",
    "",
    "Generated by `bun run zihaf-dev bench --report` (`packages/data/scripts/bench.ts`, WP-QA-02); do not edit by hand. Benchmark IDs are those of the architecture document, §11. The baseline and how improvements are measured are in ADR-028.",
    "",
    `Commit \`${o.commit}\`, ${o.date}, ${o.runtime}. Times are from one machine and vary between runs; counts and shares do not.`,
    "",
    "## Accuracy",
    "",
    "Lines given *fits*. Spot-check, Ghalib's development part and the differential set are verse, where *fits* is wanted. The broken set is corrupted verse the oracle rejects (`data/corpus/broken.tsv`), where *fits* is over-acceptance (BM-ACC-07). The maintainer checked a sample of 21 of its lines: 16 are broken, 1 is unsure, and 4 still scan and are left out here. The other 601 are unchecked and likely hold more lines that scan, so the share given *fits* overstates over-acceptance. The held-out part is not scanned (ADR-027).",
    "",
    ...header,
    ...corpora.map((c) =>
      row(
        c === "broken" ? "broken (BM-ACC-07, lower is better)" : c,
        results.map((r) => {
          const a = r.acceptance.find((x) => x.corpus === c);
          return a ? `${share(a.fits, a.lines)} (${num(a.fits)} of ${num(a.lines)})` : "–";
        }),
      ),
    ),
    row(
      "metres equal legacy's (BM-ACC-06)",
      results.map(
        (r) =>
          `${share(r.oracle.agree, r.oracle.lines)} (${num(r.oracle.agree)} of ${num(r.oracle.lines)})`,
      ),
    ),
    "",
    "Not measured yet, for want of labels: metre accuracy on golden lines (BM-ACC-01, #116), weight and full-line accuracy (BM-ACC-03/09/10), prose acceptance (QR-16's third set). BM-ACC-06 is scored on the oracle's scan fixture, lines legacy scans without throwing; the parity profile is built to agree with it, the improved profile is not.",
    "",
    ...metreSection(results, header),
    "## Work and speed",
    "",
    ...header,
    row(
      "states (BM-WRK-01)",
      results.map((r) => num(r.work.states)),
    ),
    row(
      "edges",
      results.map((r) => num(r.work.edges)),
    ),
    row(
      "bitset operations",
      results.map((r) => num(r.work.ops)),
    ),
    row(
      "median per differential line, µs (BM-SPD-02; QR-04 ≤200)",
      results.map((r) => r.medianUs.toFixed(0)),
    ),
    "",
    "Work counters here are summed over every corpus and oracle line scanned. CI sums the same counters over the development corpus lines at a pull request's base and head and fails above +10% unless acknowledged (`behaviour` workflow, ADR-015).",
    "",
    "## Size",
    "",
    "Engine: `packages/engine/src/internal.ts`, all of it, bundled by Bun for the browser, minified. Lexicon: the artefact as built. Both at brotli quality 11, window 2^24, the settings the site serves with.",
    "",
    "| | Bytes (brotli) | Budget (QR-06) |",
    "|---|--:|--:|",
    `| engine (BM-SIZ-01) | ${num(o.sizes.engineBrotli)} | ${num(SIZE_BUDGET.engineBrotli)} |`,
    `| lexicon (BM-SIZ-02) | ${num(o.sizes.lexiconBrotli)} | ${num(SIZE_BUDGET.lexiconBrotli)} |`,
    `| unknown-word model (ADR-009) | ${num(o.sizes.g2pBrotli)} | ${num(SIZE_BUDGET.g2pBrotli)} |`,
    "",
    "Fonts (BM-SIZ-03) and browser timings (BM-INT-01..03) come with the site.",
    "",
  ].join("\n");
}
