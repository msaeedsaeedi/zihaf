// SPDX-License-Identifier: GPL-2.0-only
// Builds the lexicon artefact (WP-ENG-02, ADR-006; format in
// packages/engine/src/lexicon/format.ts). Each key gets its readings in
// legacy source order (R-LEX-001) with weights precomputed by the port of
// `assignCode` (R-WGT-010), and the R-LEX-060 extra reading. Readings legacy
// never returns, because an earlier source has the key, are kept and marked
// shadowed: the improved profile may read them.

import {
  HEADER_WORDS,
  layout,
  LEXICON_FORMAT,
  LEXICON_MAGIC,
  packId,
  packInfo,
  packWeight,
  type Source,
} from "@zihaf/engine";
import { brotliCompressSync, constants } from "node:zlib";
import type { LexRow } from "../legacy/migrate.ts";
import { weigh, weighInputs } from "./weights.ts";

export interface BuiltReading {
  readonly weight: string;
  readonly id: string;
  readonly source: Source;
  readonly language: string;
  readonly sense: number;
  readonly viaParent: boolean;
  readonly shadowed: boolean;
}

const idNumber = (id: string): number => Number(id.slice(2));
const byIdNumber = (a: LexRow, b: LexRow): number => idNumber(a.id) - idNumber(b.id);

function group(
  rows: readonly LexRow[],
  f: (r: LexRow) => string | undefined,
): Map<string, LexRow[]> {
  const m = new Map<string, LexRow[]>();
  for (const r of rows) {
    const k = f(r);
    if (k !== undefined) (m.get(k) ?? m.set(k, []).get(k))?.push(r);
  }
  for (const rs of m.values()) rs.sort(byIdNumber);
  return m;
}

/**
 * R-LEX-060 (Scansion.cs:1846–1870): a found word of three letters, not
 * counting ھ and ں, that ends in ا also reads `-=` (`==` if it starts with
 * آ), unless its first reading already is that or ends in `x` instead.
 */
export function alifFinal(key: string, first: string): string | undefined {
  const s = Array.from(key.replace(/[ھں]/gu, ""));
  if (s.length !== 3 || s[2] !== "ا") return undefined;
  const extra = s[0] === "آ" ? "==" : "-=";
  const flexible = `${extra.charAt(0)}x`;
  return first === extra || first === flexible ? undefined : extra;
}

/**
 * The readings of every key, in legacy order (R-LEX-001): (1) exception
 * codes; (2) base rows in ID order, then the variations of the first base
 * row read through it; (3) plurals; (4) variations by their own key. Only
 * the first non-empty source is visible to legacy. Rows added after the
 * migration (n:) come last, shadowed. Throws if a reading
 * cannot be weighed: legacy would fail the whole line on it.
 */
export function keyReadings(rows: readonly LexRow[]): Map<string, BuiltReading[]> {
  // Only base rows are kept from parity below (R-LEX-001); lint L-02 says
  // the same, this guards a build run without the lint.
  const odd = rows.find((r) => r.id.startsWith("n:") && r.kind !== "base");
  if (odd !== undefined) throw new Error(`${odd.id}: an n: row must be a base row`);
  const inputs = weighInputs(rows);
  const weightOf = (id: string, via: "own" | "parent"): string => {
    const i = inputs(id, via);
    if (typeof i === "string") throw new Error(`${id} ${via}: ${i}`);
    const w = weigh(i);
    if (w.startsWith("!")) throw new Error(`${id} ${via}: legacy throws ${w.slice(1)}`);
    return w;
  };
  const exceptions = group(rows, (r) => (r.kind === "exception" ? r.key : undefined));
  const bases = group(rows, (r) => (r.kind === "base" ? r.key : undefined));
  const plurals = group(rows, (r) => (r.kind === "plural" ? r.key : undefined));
  const variations = group(rows, (r) => (r.kind === "variation" ? r.key : undefined));
  const children = group(rows, (r) =>
    r.kind === "variation" && r.parent !== "" ? r.parent : undefined,
  );

  const keys = [...new Set(rows.map((r) => r.key))].sort();
  const out = new Map<string, BuiltReading[]>();
  for (const key of keys) {
    const tiers: Omit<BuiltReading, "shadowed">[][] = [];
    tiers.push(
      (exceptions.get(key) ?? []).flatMap((r) =>
        r.codes.split("|").map((weight) => ({
          weight,
          id: r.id,
          source: "exception" as const,
          language: r.language,
          sense: r.sense,
          viaParent: false,
        })),
      ),
    );
    // Rows added after the migration (n:) are not in legacy's dictionary:
    // they are read last and always shadowed, so parity never sees them.
    const bs = (bases.get(key) ?? []).filter((r) => !r.id.startsWith("n:"));
    const added = (bases.get(key) ?? []).filter((r) => r.id.startsWith("n:"));
    tiers.push([
      ...bs.map((r) => ({
        weight: weightOf(r.id, "own"),
        id: r.id,
        source: "base" as const,
        language: r.language,
        sense: r.sense,
        viaParent: false,
      })),
      ...(children.get(bs[0]?.id ?? "") ?? []).map((r) => ({
        weight: weightOf(r.id, "parent"),
        id: r.id,
        source: "variation" as const,
        language: r.language,
        sense: r.sense,
        viaParent: true,
      })),
    ]);
    for (const [m, source] of [
      [plurals, "plural"],
      [variations, "variation"],
    ] as const)
      tiers.push(
        (m.get(key) ?? []).map((r) => ({
          weight: weightOf(r.id, "own"),
          id: r.id,
          source,
          language: r.language,
          sense: r.sense,
          viaParent: false,
        })),
      );
    const visible = tiers.findIndex((t) => t.length > 0);
    const readings = tiers.flatMap((t, i) => t.map((r) => ({ ...r, shadowed: i !== visible })));
    const extra = alifFinal(key, readings[0]?.weight ?? "");
    if (extra !== undefined && readings.length > 0)
      readings.push({
        weight: extra,
        id: "",
        source: "alif-final",
        language: "",
        sense: 0,
        viaParent: false,
        shadowed: false,
      });
    for (const r of added)
      readings.push({
        weight: weightOf(r.id, "own"),
        id: r.id,
        source: "base",
        language: r.language,
        sense: r.sense,
        viaParent: false,
        shadowed: true,
      });
    out.set(key, readings);
  }
  // A snapshot: the loop adds keys to `out`.
  for (const [key, rs] of Array.from(out)) {
    const variant = noonGhunna(key, rs);
    if (variant !== undefined && !out.has(variant.key)) out.set(variant.key, variant.readings);
  }
  return out;
}

/**
 * The keys legacy's dictionary has, in sorted order: single words (legacy
 * splits a line on spaces) with a reading from a legacy row. The ں variants
 * (R-WGT-050) and keys made only by n: rows are not in it. The lookup-parity
 * file (lexicon-parity.ts) holds the oracle's answer for exactly these keys.
 */
export function legacyKeys(readings: ReadonlyMap<string, readonly BuiltReading[]>): string[] {
  return [...readings]
    .filter(
      ([k, rs]) =>
        !k.includes(" ") && rs.some((r) => r.source !== "noon-ghunna" && !r.id.startsWith("n:")),
    )
    .map(([k]) => k)
    .sort();
}

/**
 * R-WGT-050, improved profile: ں never counts, so a word spelt with final ں
 * that is not in the lexicon reads as its ن entry without the final short
 * (خون =- gives خوں =). Only the readings legacy would see for the ن key
 * are carried. All are shadowed: legacy reaches a ں word only through its
 * lookup-time suffix derivation (R-LEX-020, Scansion.cs:1884–1920), for words
 * of more than three letters, and marks it modified, which can turn a final
 * long flexible (زمیں: oracle -x, here -=). That path stays with R-LEX-020.
 */
function noonGhunna(
  key: string,
  readings: readonly BuiltReading[],
): { key: string; readings: BuiltReading[] } | undefined {
  if (!key.endsWith("ن") || key.includes(" ")) return undefined;
  const from = readings.filter((r) => !r.shadowed && r.source !== "alif-final");
  if (from.length === 0) return undefined;
  return {
    key: `${key.slice(0, -1)}ں`,
    readings: from.map((r) => ({
      ...r,
      weight: r.weight.endsWith("-") ? r.weight.slice(0, -1) : r.weight,
      source: "noon-ghunna" as const,
      viaParent: false,
      shadowed: true,
    })),
  };
}

interface Node {
  final: boolean;
  symbols: number[];
  targets: Node[];
  /** Index once registered; -1 before. */
  index: number;
}

export interface Automaton {
  readonly alphabet: readonly number[];
  readonly nodes: readonly Node[];
}

/**
 * The automaton accepting exactly `keys` (sorted, distinct). With `minimise`,
 * equal subtrees are shared (Daciuk et al. 2000, incremental construction
 * from sorted input); without it, a plain trie, for the size comparison.
 */
export function automaton(keys: readonly string[], minimise: boolean): Automaton {
  const alphabet = [
    ...new Set(keys.flatMap((k) => Array.from(k, (c) => c.codePointAt(0) ?? 0))),
  ].sort((a, b) => a - b);
  if (alphabet.some((c) => c > 0xffff))
    throw new Error("keys outside the BMP do not sort by code point");
  if (alphabet.length > 256) throw new Error(`${alphabet.length} symbols do not fit in a byte`);
  const symbol = new Map(alphabet.map((c, i) => [c, i]));
  const nodes: Node[] = [];
  const register = new Map<string, Node>();
  const fresh = (): Node => ({ final: false, symbols: [], targets: [], index: -1 });
  const signature = (n: Node): string =>
    `${n.final ? 1 : 0}${n.symbols.map((s, i) => `,${s}:${n.targets[i]?.index}`).join("")}`;
  const replaceOrRegister = (n: Node): void => {
    const last = n.targets.length - 1;
    const child = n.targets[last];
    if (child === undefined) return;
    if (child.index < 0 && child.targets.length > 0) replaceOrRegister(child);
    if (child.index >= 0) return;
    const sig = signature(child);
    const same = minimise ? register.get(sig) : undefined;
    if (same !== undefined) n.targets[last] = same;
    else {
      child.index = nodes.length;
      nodes.push(child);
      if (minimise) register.set(sig, child);
    }
  };
  const root = fresh();
  let previous = "";
  for (const key of keys) {
    if (key <= previous && previous !== "") throw new Error(`keys not sorted at "${key}"`);
    previous = key;
    const syms = Array.from(key, (c) => symbol.get(c.codePointAt(0) ?? 0) ?? -1);
    let n = root;
    let i = 0;
    for (; i < syms.length; i++) {
      const last = n.symbols.length - 1;
      if (last < 0 || n.symbols[last] !== syms[i]) break;
      const next = n.targets[last];
      if (next === undefined) break;
      n = next;
    }
    if (n.targets.length > 0) replaceOrRegister(n);
    for (; i < syms.length; i++) {
      const next = fresh();
      n.symbols.push(syms[i] ?? 0);
      n.targets.push(next);
      n = next;
    }
    n.final = true;
  }
  replaceOrRegister(root);
  // Root first: the reader starts at node 0.
  root.index = 0;
  for (const n of nodes) n.index += 1;
  return { alphabet, nodes: [root, ...nodes] };
}

export interface BuildResult {
  readonly bytes: Uint8Array;
  readonly keys: number;
  readonly records: number;
  readonly nodes: number;
  readonly edges: number;
}

/** Encodes readings by key into the artefact. */
export function encodeLexicon(
  readings: ReadonlyMap<string, readonly BuiltReading[]>,
  minimise = true,
): BuildResult {
  const keys = [...readings.keys()].sort();
  const a = automaton(keys, minimise);
  // Keys below each node, for ranking (edgeSkip).
  const below = Array.from({ length: a.nodes.length }, () => -1);
  const count = (n: Node): number => {
    const c = below[n.index] ?? -1;
    if (c >= 0) return c;
    let sum = n.final ? 1 : 0;
    for (const t of n.targets) sum += count(t);
    below[n.index] = sum;
    return sum;
  };
  const root = a.nodes[0];
  if (root === undefined || count(root) !== keys.length)
    throw new Error("automaton miscounts keys");

  const languageSets = [
    ...new Set([...readings.values()].flatMap((rs) => rs.map((r) => r.language))),
  ].sort();
  const setIndex = new Map(languageSets.map((s, i) => [s, i]));
  const metaText = JSON.stringify({ languageSets });
  if (!/^[\x20-\x7e]*$/.test(metaText)) throw new Error("language names must be ASCII");
  const metaBytes = new TextEncoder().encode(metaText);
  const nEdges = a.nodes.reduce((s, n) => s + n.symbols.length, 0);
  const nRecords = [...readings.values()].reduce((s, rs) => s + rs.length, 0);
  const counts = {
    nAlphabet: a.alphabet.length,
    nNodes: a.nodes.length,
    nEdges,
    nKeys: keys.length,
    nRecords,
    metaBytes: metaBytes.length,
  };
  const l = layout(counts);
  const buf = new ArrayBuffer(l.total);
  const u32 = (s: { offset: number; bytes: number }): Uint32Array =>
    new Uint32Array(buf, s.offset, s.bytes / 4);
  const u8 = (s: { offset: number; bytes: number }): Uint8Array =>
    new Uint8Array(buf, s.offset, s.bytes);
  new Uint32Array(buf, 0, HEADER_WORDS).set([
    LEXICON_MAGIC,
    LEXICON_FORMAT,
    counts.nAlphabet,
    counts.nNodes,
    counts.nEdges,
    counts.nKeys,
    counts.nRecords,
    counts.metaBytes,
  ]);
  u32(l.alphabet).set(a.alphabet);
  const nodeFirst = u32(l.nodeFirst);
  const nodeFinal = u8(l.nodeFinal);
  const edgeSymbol = u8(l.edgeSymbol);
  const edgeTarget = u32(l.edgeTarget);
  const edgeSkip = u32(l.edgeSkip);
  let e = 0;
  for (const n of a.nodes) {
    nodeFirst[n.index] = e;
    nodeFinal[n.index] = n.final ? 1 : 0;
    let skip = n.final ? 1 : 0;
    n.symbols.forEach((s, i) => {
      const t = n.targets[i];
      if (t === undefined) throw new Error("edge without target");
      edgeSymbol[e] = s;
      edgeTarget[e] = t.index;
      edgeSkip[e] = skip;
      skip += count(t);
      e++;
    });
  }
  nodeFirst[a.nodes.length] = e;
  const keyFirst = u32(l.keyFirst);
  const records = u32(l.records);
  let r = 0;
  keys.forEach((k, i) => {
    keyFirst[i] = r;
    for (const x of readings.get(k) ?? []) {
      records[3 * r] = packWeight(x.weight);
      records[3 * r + 1] = packId(x.id);
      records[3 * r + 2] = packInfo({
        languageSet: setIndex.get(x.language) ?? 0,
        source: x.source,
        viaParent: x.viaParent,
        shadowed: x.shadowed,
        sense: x.sense,
      });
      r++;
    }
  });
  keyFirst[keys.length] = r;
  u8(l.meta).set(metaBytes);
  return {
    bytes: new Uint8Array(buf),
    keys: keys.length,
    records: nRecords,
    nodes: a.nodes.length,
    edges: nEdges,
  };
}

/** QR-06: the lexicon artefact after brotli, in bytes. */
export const LEXICON_BUDGET = 1_200_000;

/** Size after brotli at the settings the site is served with (quality 11, window 2^24). */
export const brotliSize = (b: Uint8Array): number =>
  brotliCompressSync(b, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_LGWIN]: 24,
      [constants.BROTLI_PARAM_SIZE_HINT]: b.length,
    },
  }).length;
