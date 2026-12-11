// SPDX-License-Identifier: GPL-2.0-only
// The behaviour diff (WP-QA-01, §11 "Strategy"): every development corpus
// line through two builds of the engine, in both profiles, and the lines
// whose result changed. The held-out part (data/corpus/test/) is never read:
// only the scheduled evaluation run may score it (ADR-027, Ch. 17).

import { readFileSync } from "node:fs";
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

/** Every development corpus line, in file order (§7 "Corpora"). */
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
    ...readTable("broken", read("broken.tsv"), "broken.tsv", ["checked"]).map((r) => ({
      corpus: "broken",
      id: r.id,
      text: r.text,
    })),
  ];
}

/**
 * The part of a line result the diff compares: the level and each metre
 * with its variant and weights. Structural, so builds of the engine from
 * different commits can be compared.
 */
export interface ScanResult {
  readonly level: string;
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

export function snapshot(engine: Scanner, lines: readonly CorpusLine[]): Snapshot {
  const of = (profile: Profile): string[] =>
    lines.map((l) => outcome(engine.scanLine(l.text, { profile })));
  return { parity: of("parity"), improved: of("improved") };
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
  },
): string {
  const head = [
    REPORT_MARK,
    "## Behaviour diff",
    "",
    `${o.lines.toLocaleString("en")} development corpus lines × 2 profiles, ${o.base} → ${o.head}. The held-out part is not scanned.`,
    "",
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
  createEngine(a: { lexicon: Uint8Array; catalogue: unknown }): Scanner;
}
interface LexiconModule {
  readLexicon(dir: string): Promise<unknown>;
  keyReadings(rows: unknown): unknown;
  encodeLexicon(readings: unknown): { bytes: Uint8Array };
}
interface CatalogueModule {
  readMetres(text: string): unknown;
  catalogueArtefact(metres: unknown): unknown;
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
  const lexicon = lex.encodeLexicon(
    lex.keyReadings(await lex.readLexicon(join(root, "data", "lexicon"))),
  ).bytes;
  const metres = cat.readMetres(
    readFileSync(join(root, "data", "catalogue", "metres.tsv"), "utf8"),
  );
  // Through JSON, as the artefact file is read.
  const catalogue: unknown = JSON.parse(JSON.stringify(cat.catalogueArtefact(metres)));
  return engine.createEngine({ lexicon, catalogue });
}
