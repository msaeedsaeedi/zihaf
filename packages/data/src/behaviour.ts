// SPDX-License-Identifier: GPL-2.0-only
// The behaviour diff (WP-QA-01, §11 "Strategy"): every development corpus
// line through two builds of the engine, in both profiles, and the lines
// whose result changed. The held-out part (data/corpus/test/) is never read:
// only the scheduled evaluation run may score it (ADR-027, Ch. 17).

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lineId, readTable } from "./corpus/model.ts";

export const PROFILES = ["parity", "improved"] as const;
export type Profile = (typeof PROFILES)[number];

/** A line to scan, named by its corpus and its ID there. */
export interface CorpusLine {
  readonly corpus: string;
  readonly id: string;
  readonly text: string;
}

const VERDICTS: readonly string[] = ["", "broken", "scans", "unsure"];

/**
 * The broken set without the lines a person found to scan: accepting one is
 * right, so it must not count as over-acceptance (BM-ACC-07). The verdict is
 * the first word of `checked`; one that is not known is refused, since a
 * misspelt `scans` would be counted.
 */
export function brokenLines(text: string): CorpusLine[] {
  return readTable("broken", text, "broken.tsv", ["checked"]).flatMap((r) => {
    const verdict = r.checked.split(" ")[0] ?? "";
    if (!VERDICTS.includes(verdict))
      throw new Error(`broken.tsv: ${r.id}: unknown verdict ${verdict}`);
    return verdict === "scans" ? [] : [{ corpus: "broken", id: r.id, text: r.text }];
  });
}

/**
 * Every development corpus line, in file order (§7 "Corpora"), but the
 * broken lines a person found to scan.
 */
export function developmentLines(root: string): CorpusLine[] {
  const read = (f: string): string => readFileSync(join(root, "data", "corpus", f), "utf8");
  return [
    ...readTable("spotCheck", read("spot-check.tsv"), "spot-check.tsv", ["metre", "source"]).map(
      (r) => ({
        corpus: "spot-check",
        id: r.id,
        text: r.text,
      }),
    ),
    ...readTable("ghalib", read("ghalib.tsv"), "ghalib.tsv").map((r) => ({
      corpus: "ghalib",
      id: lineId(r),
      text: r.text,
    })),
    ...readTable("differential", read("differential.tsv"), "differential.tsv").map((r) => ({
      corpus: "differential",
      id: lineId(r),
      text: r.text,
    })),
    ...brokenLines(read("broken.tsv")),
  ];
}

/**
 * The part of a line result the diff compares: the level and each metre
 * with its variant and weights. Structural, so builds of the engine from
 * different commits can be compared.
 */
export interface ScanResult {
  readonly level: string;
  /** Kernel work for this line (§11, "Work counters instead of time"). */
  readonly work?: Work;
  readonly matches: readonly {
    readonly metreId: string;
    readonly variant: string;
    readonly weights: string | null;
  }[];
}

export interface Scanner {
  scanLine(text: string, overrides: { profile: Profile }): ScanResult;
}

/**
 * A result as one comparable string: the level, the metre ranked first (the
 * engine lists matches cheapest first, and the first is the one shown), then
 * every match sorted, as `metre[variant] weights`. Costs, words and
 * diagnostics are left out: a change there that leaves verdict, ranking,
 * metres and weights alone is not a changed result (glossary).
 */
export function outcome(r: ScanResult): string {
  const ms = r.matches
    .map((m) => `${m.metreId}${m.variant === "base" ? "" : `[${m.variant}]`} ${m.weights ?? "·"}`)
    .sort();
  const top = r.matches[0];
  return [r.level, ...(top ? [`top ${top.metreId}`] : []), ...ms].join("; ");
}

/** Outcomes per profile, aligned with `lines`. */
export type Snapshot = Readonly<Record<Profile, readonly string[]>>;

/** Work counters as the engine reports them per line (result schema, `work`). */
export interface Work {
  readonly states: number;
  readonly edges: number;
  readonly ops: number;
}
export const COUNTERS = ["states", "edges", "ops"] as const;

/** One pass over the lines: outcomes, summed work and wall time per profile. */
export interface Run {
  readonly outcomes: Snapshot;
  readonly work: Readonly<Record<Profile, Work>>;
  readonly ms: Readonly<Record<Profile, number>>;
}

export function run(engine: Scanner, lines: readonly CorpusLine[]): Run {
  const outcomes: Record<Profile, string[]> = { parity: [], improved: [] };
  const work: Record<Profile, Work> = {
    parity: { states: 0, edges: 0, ops: 0 },
    improved: { states: 0, edges: 0, ops: 0 },
  };
  const ms: Record<Profile, number> = { parity: 0, improved: 0 };
  for (const profile of PROFILES) {
    const t = performance.now();
    let w = work[profile];
    for (const l of lines) {
      const r = engine.scanLine(l.text, { profile });
      outcomes[profile].push(outcome(r));
      if (r.work)
        w = {
          states: w.states + r.work.states,
          edges: w.edges + r.work.edges,
          ops: w.ops + r.work.ops,
        };
    }
    work[profile] = w;
    ms[profile] = performance.now() - t;
  }
  return { outcomes, work, ms };
}

export function snapshot(engine: Scanner, lines: readonly CorpusLine[]): Snapshot {
  return run(engine, lines).outcomes;
}

/** CI fails when a work counter's total grows by more than this share (§11). */
export const WORK_TOLERANCE = 0.1;

export interface WorkRow {
  readonly profile: Profile;
  readonly counter: (typeof COUNTERS)[number];
  readonly base: number;
  readonly head: number;
  /** head / base − 1; 0 when both are 0, Infinity when only base is 0. */
  readonly change: number;
  readonly over: boolean;
}

export function compareWork(
  base: Readonly<Record<Profile, Work>>,
  head: Readonly<Record<Profile, Work>>,
): WorkRow[] {
  return PROFILES.flatMap((profile) =>
    COUNTERS.map((counter): WorkRow => {
      const b = base[profile][counter];
      const h = head[profile][counter];
      const change = b === 0 ? (h === 0 ? 0 : Number.POSITIVE_INFINITY) : h / b - 1;
      // Compared on the integer increase: h / b − 1 is 0.10000000000000009 for
      // 110 / 100, which would flag exactly +10%.
      return { profile, counter, base: b, head: h, change, over: h - b > b * WORK_TOLERANCE };
    }),
  );
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length === 0 ? 0 : s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

/** Medians of wall times from runs taken in turn (base, head, base, head, …). */
export function medianMs(runs: readonly Run[]): Record<Profile, number> {
  return {
    parity: median(runs.map((r) => r.ms.parity)),
    improved: median(runs.map((r) => r.ms.improved)),
  };
}

export interface Change {
  readonly corpus: string;
  readonly id: string;
  readonly text: string;
  readonly profile: Profile;
  readonly before: string;
  readonly after: string;
}

export function diffSnapshots(
  lines: readonly CorpusLine[],
  base: Snapshot,
  head: Snapshot,
): Change[] {
  for (const p of PROFILES)
    if (base[p].length !== lines.length || head[p].length !== lines.length)
      throw new Error(`behaviour diff: snapshots do not cover the ${lines.length} lines`);
  const out: Change[] = [];
  for (const profile of PROFILES)
    lines.forEach((l, i) => {
      const before = base[profile][i] ?? "";
      const after = head[profile][i] ?? "";
      if (before !== after) out.push({ ...l, profile, before, after });
    });
  return out;
}

const levelOf = (o: string): string => o.split("; ")[0] ?? "";

/** Changes counted by profile and level move, e.g. `parity: fits → noFit`. */
export function tally(changes: readonly Change[]): [string, number][] {
  const n = new Map<string, number>();
  for (const c of changes) {
    const k = `${c.profile}: ${levelOf(c.before)} → ${levelOf(c.after)}`;
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0));
}

/** Marks the comment so CI updates it instead of adding another. */
export const REPORT_MARK = "<!-- zihaf-behaviour-diff -->";

/** A GitHub comment holds at most 65,536 characters; the report keeps a margin. */
export const REPORT_MAX = 60_000;

/** Longest table cell; longer ones are cut (the artifact has them whole). */
const CELL_MAX = 300;

const cell = (s: string): string => {
  const t = s.replace(/\|/g, "\\|").replace(/\s+/g, " ");
  return t.length > CELL_MAX ? `${t.slice(0, CELL_MAX - 1)}…` : t;
};

const pct = (x: number): string =>
  x === Number.POSITIVE_INFINITY ? "new" : `${x > 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;

function workSection(rows: readonly WorkRow[]): string[] {
  const over = rows.filter((r) => r.over);
  return [
    `**Work counters** (BM-WRK-01; CI fails above +${WORK_TOLERANCE * 100}% unless acknowledged with the \`work-increase\` label, §11):`,
    "",
    "| Profile | Counter | Base | Head | Change |",
    "|---|---|--:|--:|--:|",
    ...rows.map(
      (r) =>
        `| ${r.profile} | ${r.counter} | ${r.base.toLocaleString("en")} | ${r.head.toLocaleString("en")} | ${pct(r.change)}${r.over ? " ⚠" : ""} |`,
    ),
    "",
    ...(over.length > 0
      ? [`**Work grew by more than ${WORK_TOLERANCE * 100}%** on ${over.length} counter(s).`, ""]
      : []),
  ];
}

function timeSection(t: {
  readonly base: Readonly<Record<Profile, number>>;
  readonly head: Readonly<Record<Profile, number>>;
  readonly runs: number;
}): string[] {
  const s = (ms: number): string => `${(ms / 1000).toFixed(2)} s`;
  return [
    `**Wall time** for all lines, median of ${t.runs} runs each, base and head in turn on one runner; published, not gated (ADR-015):`,
    "",
    "| Profile | Base | Head | Change |",
    "|---|--:|--:|--:|",
    ...PROFILES.map(
      (p) =>
        `| ${p} | ${s(t.base[p])} | ${s(t.head[p])} | ${t.base[p] === 0 ? "–" : pct(t.head[p] / t.base[p] - 1)} |`,
    ),
    "",
  ];
}

/**
 * The report CI posts: counts, then changed lines, at most `limit` of them
 * and only while the report stays within REPORT_MAX characters; the rest are
 * counted.
 */
export function report(
  changes: readonly Change[],
  o: {
    readonly base: string;
    readonly head: string;
    readonly lines: number;
    readonly limit: number;
    /** Work counters, base against head (BM-WRK-01). */
    readonly work?: readonly WorkRow[];
    /** Median wall time per profile and the number of interleaved runs each. */
    readonly time?: {
      readonly base: Readonly<Record<Profile, number>>;
      readonly head: Readonly<Record<Profile, number>>;
      readonly runs: number;
    };
  },
): string {
  const head = [
    REPORT_MARK,
    "## Behaviour diff",
    "",
    `${o.lines.toLocaleString("en")} development corpus lines × 2 profiles, ${o.base} → ${o.head}. The held-out part is not scanned.`,
    "",
    ...(o.work ? workSection(o.work) : []),
    ...(o.time ? timeSection(o.time) : []),
  ];
  if (changes.length === 0) return [...head, "No result changed.", ""].join("\n");
  const top = [
    ...head,
    `**${changes.length.toLocaleString("en")} results changed.** A reviewer acknowledges them with the \`behaviour-change\` label (§11).`,
    "",
    "| Change | Lines |",
    "|---|--:|",
    ...tally(changes).map(([k, v]) => `| ${k} | ${v.toLocaleString("en")} |`),
    "",
    "| Profile | Line | Text | Before | After |",
    "|---|---|---|---|---|",
  ].join("\n");
  // Room for the closing line, whose count has at most 7 digits.
  let size = top.length + 80;
  const rows: string[] = [];
  for (const c of changes.slice(0, o.limit)) {
    const row = `| ${c.profile} | ${c.corpus} \`${c.id}\` | ${cell(c.text)} | ${cell(c.before)} | ${cell(c.after)} |`;
    if (size + row.length + 1 > REPORT_MAX) break;
    rows.push(row);
    size += row.length + 1;
  }
  const rest = changes.length - rows.length;
  return [
    top,
    ...rows,
    ...(rest > 0
      ? ["", `${rest.toLocaleString("en")} more in the job's \`behaviour\` artifact.`]
      : []),
    "",
  ].join("\n");
}

interface EngineModule {
  createEngine(a: { lexicon: Uint8Array; catalogue: unknown; g2p?: Uint8Array }): Scanner;
}
interface LexiconModule {
  readLexicon(dir: string): Promise<unknown>;
  keyReadings(rows: unknown): unknown;
  encodeLexicon(readings: unknown): { bytes: Uint8Array };
}
interface G2pModule {
  trainingWords(readings: unknown): unknown;
  trainG2p(words: unknown): { bytes: Uint8Array };
}
interface CatalogueModule {
  readMetres(text: string): unknown;
  /** Absent before R-MTR-060; such a checkout's artefact takes metres only. */
  readFeet?(text: string): unknown;
  catalogueArtefact(metres: unknown, feet?: unknown): unknown;
}

/**
 * The engine of the checkout at `root`, with artefacts built in memory from
 * that checkout's data/ by its own build code. Loaded by path, so two
 * commits' engines can run side by side; each needs the engine API of
 * WP-ENG-12 (`createEngine`), so a commit older than it cannot be a base.
 */
export async function engineAt(root: string): Promise<Scanner> {
  const load = async <T>(rel: string, name: string): Promise<T> => {
    const m = (await import(join(root, rel))) as Record<string, unknown>;
    if (typeof m[name] !== "function")
      throw new Error(`behaviour diff: ${rel} at ${root} has no ${name} (older than WP-ENG-12?)`);
    return m as T;
  };
  const engine = await load<EngineModule>("packages/engine/src/index.ts", "createEngine");
  const lex = await load<LexiconModule>("packages/data/src/lexicon/index.ts", "encodeLexicon");
  const cat = await load<CatalogueModule>(
    "packages/data/src/catalogue/index.ts",
    "catalogueArtefact",
  );
  const readings = lex.keyReadings(await lex.readLexicon(join(root, "data", "lexicon")));
  const lexicon = lex.encodeLexicon(readings).bytes;
  // A checkout from before WP-ENG-10 has no unknown-word model.
  const g2pPath = "packages/data/src/g2p/index.ts";
  let g2p: Uint8Array | undefined;
  if (existsSync(join(root, g2pPath))) {
    const m = await load<G2pModule>(g2pPath, "trainG2p");
    g2p = m.trainG2p(m.trainingWords(readings)).bytes;
  }
  const metres = cat.readMetres(
    readFileSync(join(root, "data", "catalogue", "metres.tsv"), "utf8"),
  );
  // Through JSON, as the artefact file is read.
  const feet = cat.readFeet?.(readFileSync(join(root, "data", "catalogue", "feet.tsv"), "utf8"));
  const catalogue: unknown = JSON.parse(JSON.stringify(cat.catalogueArtefact(metres, feet)));
  return engine.createEngine({ lexicon, catalogue, ...(g2p ? { g2p } : {}) });
}
