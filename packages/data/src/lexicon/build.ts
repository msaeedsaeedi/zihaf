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
  packPieces,
  packWeight,
  PIECE_END,
  type Source,
} from "@zihaf/engine/internal";
import { brotliCompressSync, constants } from "node:zlib";
import type { LexRow } from "./model.ts";
import { nasalCorrection, noonGhunnaSyllables, weightSyllables } from "./syllables.ts";
import { weigh, weighInputs } from "./weights.ts";

export interface BuiltReading {
  readonly weight: string;
  readonly id: string;
  readonly source: Source;
  readonly language: string;
  readonly sense: number;
  readonly viaParent: boolean;
  readonly shadowed: boolean;
  /**
   * A published source contradicts the row (superseded.tsv) or its weight
   * (R-WGT-050, a misread نْ), ADR-049: the parity profile reads it as
   * legacy does, the improved profile leaves it out.
   */
  readonly parityOnly: boolean;
  /** One text per weight (R-WGT-090), or null. */
  readonly syllables: readonly string[] | null;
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
 *
 * Keys with a space are left out: a line is split into words on spaces, in
 * both profiles, so no lookup can reach them, and they were half the
 * artefact (#146). Their rows stay in data/lexicon/.
 */
export function keyReadings(rows: readonly LexRow[]): Map<string, BuiltReading[]> {
  // Only base and plural n: rows are kept from parity below (R-LEX-001,
  // ADR-049); lint L-02 says the same, this guards a build run without the lint.
  const odd = rows.find((r) => r.id.startsWith("n:") && r.kind !== "base" && r.kind !== "plural");
  if (odd !== undefined) throw new Error(`${odd.id}: an n: row must be a base or plural row`);
  const inputs = weighInputs(rows);
  // A plural or a variant takes its base's language (L-06): R-CRW-012 and R-LEX-025 read it.
  const languages = new Map(rows.map((r) => [r.id, r.language]));
  const languageOf = (r: LexRow): string =>
    r.kind === "plural" || r.kind === "variation" ? (languages.get(r.parent) ?? "") : r.language;
  const weightOf = (id: string, via: "own" | "parent"): string => {
    const i = inputs(id, via);
    if (typeof i === "string") throw new Error(`${id} ${via}: ${i}`);
    const w = weigh(i);
    if (w.startsWith("!")) throw new Error(`${id} ${via}: legacy throws ${w.slice(1)}`);
    return w;
  };
  const weighed = (
    key: string,
    r: LexRow,
    via: "own" | "parent",
  ): { weight: string; syllables: string[] | null } => {
    const legacy = weightOf(r.id, via);
    // R-WGT-020, for a sourced row: a final ہ sounded with the consonant
    // before it (مینہ, مِنھ) is no vowel, so its long is not flexible.
    const aspirate = r.id.startsWith("n:") && key.endsWith("ہ") && /ھ\p{M}*$/u.test(r.syllables);
    const weight = aspirate ? legacy.replace(/x$/, "=") : legacy;
    return { weight, syllables: weightSyllables(key, r.syllables, weight) };
  };
  const exceptions = group(rows, (r) => (r.kind === "exception" ? r.key : undefined));
  const bases = group(rows, (r) => (r.kind === "base" ? r.key : undefined));
  const plurals = group(rows, (r) =>
    r.kind === "plural" && !r.id.startsWith("n:") ? r.key : undefined,
  );
  // A plural from a source (n:), read last with the other n: rows (ADR-049).
  const addedPlurals = group(rows, (r) =>
    r.kind === "plural" && r.id.startsWith("n:") ? r.key : undefined,
  );
  const variations = group(rows, (r) => (r.kind === "variation" ? r.key : undefined));
  const children = group(rows, (r) =>
    r.kind === "variation" && r.parent !== "" ? r.parent : undefined,
  );

  const byId = new Map(rows.map((r) => [r.id, r]));
  // R-WGT-050: a 2015 reading whose نْ legacy misreads stays for parity
  // alone, with the corrected one after it, hidden from parity. A row the
  // table lists is not brought back. A parent read through a variation's row
  // (بساند by بساندھ) has that spelling's split, so its letters are unknown.
  const renasalised = (key: string, r: BuiltReading): BuiltReading[] => {
    const row = byId.get(r.id);
    const right =
      r.parityOnly || row === undefined
        ? undefined
        : nasalCorrection(row.key, row.syllables, r.weight);
    if (right === undefined) return [r];
    const syllables = row?.key === key ? right.syllables : null;
    return [
      { ...r, parityOnly: true },
      { ...r, weight: right.weight, syllables, shadowed: true },
    ];
  };

  // The exceptions of a plural's singular, where the plural only changes its
  // last letter to ے. The limits are R-LEX-025's: a ہ after ا, و or ی is
  // sounded, and a Persian or Arabic noun in ا does not change.
  const exceptionsOf = (id: string): LexRow[] => {
    const plural = byId.get(id);
    const singular = byId.get(plural?.parent ?? "");
    if (plural === undefined || singular === undefined) return [];
    const { key, language } = singular;
    const changes = key.endsWith("ا")
      ? language !== "persian" && language !== "arabic"
      : /[^اوی]ہ$/u.test(key);
    if (!changes || `${key.slice(0, -1)}ے` !== plural.key) return [];
    return (exceptions.get(key) ?? []).filter((e) => e.parityOnly !== true);
  };

  const keys = [...new Set(rows.map((r) => r.key))].filter((k) => !k.includes(" ")).sort();
  const out = new Map<string, BuiltReading[]>();
  for (const key of keys) {
    const tiers: Omit<BuiltReading, "shadowed">[][] = [];
    const parityOnly = (r: LexRow): boolean => r.parityOnly === true;
    tiers.push(
      (exceptions.get(key) ?? []).flatMap((r) =>
        r.codes.split("|").map((weight) => ({
          weight,
          id: r.id,
          source: "exception" as const,
          language: languageOf(r),
          sense: r.sense,
          viaParent: false,
          parityOnly: parityOnly(r),
          syllables: null,
        })),
      ),
    );
    // Rows added after the migration (n:) are not in legacy's dictionary:
    // they are read last and always shadowed, so parity never sees them.
    const bs = (bases.get(key) ?? []).filter((r) => !r.id.startsWith("n:"));
    const added = (bases.get(key) ?? []).filter((r) => r.id.startsWith("n:"));
    tiers.push([
      ...bs.map((r) => ({
        ...weighed(key, r, "own"),
        id: r.id,
        source: "base" as const,
        language: languageOf(r),
        sense: r.sense,
        viaParent: false,
        parityOnly: parityOnly(r),
      })),
      ...(children.get(bs[0]?.id ?? "") ?? []).map((r) => ({
        ...weighed(key, r, "parent"),
        id: r.id,
        source: "variation" as const,
        language: languageOf(r),
        sense: r.sense,
        viaParent: true,
        parityOnly: parityOnly(r),
      })),
    ]);
    for (const [m, source] of [
      [plurals, "plural"],
      [variations, "variation"],
    ] as const)
      tiers.push(
        (m.get(key) ?? []).map((r) => ({
          ...weighed(key, r, "own"),
          id: r.id,
          source,
          language: languageOf(r),
          sense: r.sense,
          viaParent: false,
          parityOnly: parityOnly(r),
        })),
      );
    const visible = tiers.findIndex((t) => t.length > 0);
    const readings = tiers.flatMap((t, i) =>
      t.flatMap((r) => renasalised(key, { ...r, shadowed: i !== visible })),
    );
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
        // Made from the first reading: gone with it in the improved profile.
        parityOnly: readings[0]?.parityOnly ?? false,
        syllables: null,
      });
    for (const r of [...added, ...(addedPlurals.get(key) ?? [])])
      readings.push({
        ...weighed(key, r, "own"),
        id: r.id,
        source: r.kind === "plural" ? "plural" : "base",
        language: languageOf(r),
        sense: r.sense,
        viaParent: false,
        shadowed: true,
        parityOnly: false,
      });
    // R-LEX-060 for the improved profile, where its first reading was left
    // out (ADR-049): made again from the first reading it keeps.
    const kept = readings.find((r) => !r.parityOnly && r.source !== "alif-final");
    const again =
      readings[0]?.parityOnly === true && kept ? alifFinal(key, kept.weight) : undefined;
    if (again !== undefined)
      readings.push({
        weight: again,
        id: "",
        source: "alif-final",
        language: "",
        sense: 0,
        viaParent: false,
        shadowed: true,
        parityOnly: false,
        syllables: null,
      });
    readings.push(...singularWeights(key, readings, exceptionsOf));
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
 * (خون =- gives خوں =). The readings legacy would see for the ن key are
 * carried, and the sourced rows (n:) with them (رمضاں --= beside ==, #268).
 * All are shadowed: legacy reaches a ں word only through its lookup-time
 * suffix derivation (R-LEX-020, Scansion.cs:1884–1920), for words of more
 * than three letters, and marks it modified, which can turn a final long
 * flexible (زمیں: oracle -x, here -=). That path stays with R-LEX-020.
 */
function noonGhunna(
  key: string,
  readings: readonly BuiltReading[],
): { key: string; readings: BuiltReading[] } | undefined {
  if (!key.endsWith("ن") || key.includes(" ")) return undefined;
  const from = readings.filter(
    (r) => (!r.shadowed || r.id.startsWith("n:")) && r.source !== "alif-final",
  );
  if (from.length === 0) return undefined;
  return {
    key: `${key.slice(0, -1)}ں`,
    readings: from.map((r) => {
      const weight = r.weight.endsWith("-") ? r.weight.slice(0, -1) : r.weight;
      return {
        ...r,
        weight,
        source: "noon-ghunna" as const,
        viaParent: false,
        shadowed: true,
        syllables: noonGhunnaSyllables(r.syllables, weight),
      };
    }),
  };
}

/** Every weight without `x` that a weight stands for. */
const fixedWeights = (weight: string): string[] =>
  Array.from(weight).reduce<string[]>(
    (all, w) => all.flatMap((a) => (w === "x" ? [`${a}-`, `${a}=`] : [a + w])),
    [""],
  );

/**
 * R-LEX-025, improved profile: a plural in ے with a row of its own has the
 * weights the exceptions give its singular in ا or silent ہ too (نشے `=x`, as
 * نشہ), where its rows do not have them. As for a form without a row, the
 * weight must end flexible: a ہ that does not is sounded (کلہ `-=`, kulah).
 */
function singularWeights(
  key: string,
  readings: readonly BuiltReading[],
  exceptionsOf: (id: string) => readonly LexRow[],
): BuiltReading[] {
  if (!key.endsWith("ے")) return [];
  const has = new Set(readings.filter((r) => !r.parityOnly).flatMap((r) => fixedWeights(r.weight)));
  const out: BuiltReading[] = [];
  for (const r of readings) {
    if (r.source !== "plural" || r.parityOnly) continue;
    for (const e of exceptionsOf(r.id))
      for (const weight of e.codes.split("|")) {
        const fixed = fixedWeights(weight);
        if (!weight.endsWith("x") || fixed.every((w) => has.has(w))) continue;
        for (const w of fixed) has.add(w);
        // The row's own split is of its own weight.
        out.push({ ...r, weight, shadowed: true, syllables: null });
      }
  }
  return out;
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
  // Pieces by use, the commonest first: small numbers compress best.
  const packed = new Map<BuiltReading, readonly string[]>();
  const uses = new Map<string, number>();
  for (const k of keys)
    for (const x of readings.get(k) ?? []) {
      if (x.syllables === null) continue;
      if (x.syllables.length !== x.weight.length)
        throw new Error(`${k}: ${x.syllables.length} syllables for "${x.weight}"`);
      const ps = packPieces(k, x.syllables);
      packed.set(x, ps);
      for (const p of ps) uses.set(p, (uses.get(p) ?? 0) + 1);
    }
  const pieces = [...uses]
    .sort(([a, m], [b, n]) => n - m || (a < b ? -1 : a > b ? 1 : 0))
    .map(([p]) => p);
  if (pieces.length > 0xffff) throw new Error(`${pieces.length} pieces do not fit in 16 bits`);
  const pieceIndex = new Map(pieces.map((p, i) => [p, i]));
  const pieceText = pieces.map((p) => p + PIECE_END).join("");
  const counts = {
    nAlphabet: a.alphabet.length,
    nNodes: a.nodes.length,
    nEdges,
    nKeys: keys.length,
    nRecords,
    metaBytes: metaBytes.length,
    pieceUnits: pieceText.length,
    nSyllables: [...packed.values()].reduce((n, ps) => n + ps.length, 0),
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
    counts.pieceUnits,
    counts.nSyllables,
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
  const u16 = (s: { offset: number; bytes: number }): Uint16Array =>
    new Uint16Array(buf, s.offset, s.bytes / 2);
  u16(l.pieceText).set(Array.from(pieceText, (c) => c.charCodeAt(0)));
  const syllables = u16(l.syllables);
  let cell = 0;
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
        parityOnly: x.parityOnly,
        sense: x.sense,
        split: packed.has(x),
      });
      for (const p of packed.get(x) ?? []) syllables[cell++] = pieceIndex.get(p) ?? 0;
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
