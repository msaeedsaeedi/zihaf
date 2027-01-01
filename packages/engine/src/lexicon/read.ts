// SPDX-License-Identifier: GPL-2.0-only
// Reads the lexicon artefact in place (WP-ENG-02, ADR-006): typed-array views
// over the buffer, no per-entry objects at start-up. Lookup is one walk down
// the automaton; readings are decoded only for the key asked for.

import {
  type Counts,
  HEADER_WORDS,
  layout,
  LEXICON_FORMAT,
  LEXICON_MAGIC,
  MAX_WEIGHT,
  PIECE_END,
  type Section,
  SOURCES,
  SPLIT_FLAG,
  type Source,
  unpackId,
  unpackInfo,
  unpackPieces,
  unpackWeight,
} from "./format.ts";

export interface Reading {
  /** Weight string over `-`, `=`, `x`; empty where legacy gave none. */
  readonly weight: string;
  /** Lexicon row ID (`m:12`), or "" for a reading added by a rule. */
  readonly id: string;
  readonly source: Source;
  /** The row's languages, a plural's or a variant's being its base's; empty for exceptions. */
  readonly languages: readonly string[];
  readonly sense: number;
  readonly viaParent: boolean;
  readonly shadowed: boolean;
  /**
   * A published source contradicts the row (ADR-049): the parity profile
   * reads it as legacy does; `improvedLexicon` leaves it out.
   */
  readonly parityOnly: boolean;
  /** The letters under each weight (R-WGT-090); null where the lexicon does not settle them. */
  readonly syllables: readonly string[] | null;
}

export interface Lexicon {
  readonly keys: number;
  readonly records: number;
  /** Index of the key in sorted order, or -1. */
  find(key: string): number;
  /**
   * Readings of a key in legacy source order (R-LEX-001), shadowed ones
   * included. A key whose readings are all shadowed (a ں variant, R-WGT-050,
   * or a word with only n: rows) is not in legacy's dictionary: the parity
   * profile must treat it as not found and take legacy's other paths
   * (R-LEX-020, heuristics; issue #86).
   */
  readings(key: string): Reading[];
  /** Keys in sorted order (for tests and tools; allocates). */
  keyList(): string[];
}

/** Opens a lexicon artefact. Copies the bytes only if they are not 4-byte aligned. */
export function openLexicon(bytes: Uint8Array): Lexicon {
  const buf =
    bytes.byteOffset % 4 === 0 ? bytes : new Uint8Array(bytes.slice().buffer, 0, bytes.length);
  if (buf.length < HEADER_WORDS * 4) throw new Error("lexicon: truncated header");
  const h = new Uint32Array(buf.buffer, buf.byteOffset, HEADER_WORDS);
  if (h[0] !== LEXICON_MAGIC) throw new Error("lexicon: not a lexicon artefact");
  if (h[1] !== LEXICON_FORMAT)
    throw new Error(`lexicon: format ${h[1]}, expected ${LEXICON_FORMAT}`);
  const counts: Counts = {
    nAlphabet: h[2] ?? 0,
    nNodes: h[3] ?? 0,
    nEdges: h[4] ?? 0,
    nKeys: h[5] ?? 0,
    nRecords: h[6] ?? 0,
    metaBytes: h[7] ?? 0,
    pieceUnits: h[8] ?? 0,
    nSyllables: h[9] ?? 0,
  };
  const l = layout(counts);
  if (l.total !== buf.length) throw new Error(`lexicon: ${buf.length} bytes, expected ${l.total}`);
  const u32 = (s: Section): Uint32Array =>
    new Uint32Array(buf.buffer, buf.byteOffset + s.offset, s.bytes / 4);
  const u8 = (s: Section): Uint8Array =>
    new Uint8Array(buf.buffer, buf.byteOffset + s.offset, s.bytes);
  const u16 = (s: Section): Uint16Array =>
    new Uint16Array(buf.buffer, buf.byteOffset + s.offset, s.bytes / 2);
  const alphabet = u32(l.alphabet);
  const nodeFirst = u32(l.nodeFirst);
  const nodeFinal = u8(l.nodeFinal);
  const edgeSymbol = u8(l.edgeSymbol);
  const edgeTarget = u32(l.edgeTarget);
  const edgeSkip = u32(l.edgeSkip);
  const keyFirst = u32(l.keyFirst);
  const records = u32(l.records);
  // The meta block is ASCII (format.ts), so it decodes without TextDecoder.
  let metaText = "";
  for (const b of u8(l.meta)) {
    if (b > 0x7f) throw new Error("lexicon: meta is not ASCII");
    metaText += String.fromCharCode(b);
  }
  let meta: { languageSets?: unknown };
  try {
    meta = JSON.parse(metaText) as { languageSets?: unknown };
  } catch {
    throw new Error("lexicon: meta is not JSON");
  }
  if (!Array.isArray(meta.languageSets) || !meta.languageSets.every((s) => typeof s === "string"))
    throw new Error("lexicon: meta has no languageSets");
  const languageSets: readonly (readonly string[])[] = (meta.languageSets as string[]).map((s) =>
    s === "" ? [] : s.split(","),
  );

  let pieceText = "";
  for (const c of u16(l.pieceText)) pieceText += String.fromCharCode(c);
  const pieces = pieceText.split(PIECE_END);
  if (pieces.pop() !== "") throw new Error("lexicon: corrupt artefact (piece text)");
  const syllables = u16(l.syllables);

  const syllableFirst = checkStructure(counts, {
    alphabet,
    nodeFirst,
    nodeFinal,
    edgeSymbol,
    edgeTarget,
    edgeSkip,
    keyFirst,
    records,
    languageSets: languageSets.length,
    syllables,
    pieces: pieces.length,
  });

  const symbolOf = (cp: number): number => {
    let lo = 0;
    let hi = alphabet.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const v = alphabet[mid] ?? 0;
      if (v === cp) return mid;
      if (v < cp) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  };

  const find = (key: string): number => {
    let node = 0;
    let rank = 0;
    // Every symbol is one UTF-16 unit (checkStructure).
    for (let i = 0; i < key.length; i++) {
      const sym = symbolOf(key.charCodeAt(i));
      if (sym < 0) return -1;
      let lo = nodeFirst[node] ?? 0;
      let hi = (nodeFirst[node + 1] ?? 0) - 1;
      let edge = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const s = edgeSymbol[mid] ?? 0;
        if (s === sym) {
          edge = mid;
          break;
        }
        if (s < sym) lo = mid + 1;
        else hi = mid - 1;
      }
      if (edge < 0) return -1;
      rank += edgeSkip[edge] ?? 0;
      node = edgeTarget[edge] ?? 0;
    }
    return nodeFinal[node] === 1 ? rank : -1;
  };

  const readings = (key: string): Reading[] => {
    const k = find(key);
    if (k < 0) return [];
    const out: Reading[] = [];
    for (let r = keyFirst[k] ?? 0; r < (keyFirst[k + 1] ?? 0); r++) {
      const info = unpackInfo(records[3 * r + 2] ?? 0);
      const first = syllableFirst[r] ?? 0;
      let split: readonly string[] | null | undefined;
      out.push({
        weight: unpackWeight(records[3 * r] ?? 0),
        id: unpackId(records[3 * r + 1] ?? 0),
        source: info.source,
        languages: languageSets[info.languageSet] ?? [],
        sense: info.sense,
        viaParent: info.viaParent,
        shadowed: info.shadowed,
        parityOnly: info.parityOnly,
        // Decoded when first read: most rows a lookup touches never reach a
        // result, and one that does is asked more than once (#202).
        get syllables() {
          if (split !== undefined) return split;
          if (!info.split) return (split = null);
          const of: string[] = [];
          for (let i = first; i < (syllableFirst[r + 1] ?? 0); i++)
            of.push(pieces[syllables[i] ?? 0] ?? "");
          return (split = unpackPieces(key, of));
        },
      });
    }
    return out;
  };

  const keyList = (): string[] => {
    const out: string[] = [];
    const walk = (node: number, prefix: string): void => {
      if (nodeFinal[node] === 1) out.push(prefix);
      for (let e = nodeFirst[node] ?? 0; e < (nodeFirst[node + 1] ?? 0); e++)
        walk(edgeTarget[e] ?? 0, prefix + String.fromCodePoint(alphabet[edgeSymbol[e] ?? 0] ?? 0));
    };
    walk(0, "");
    return out;
  };

  return { keys: counts.nKeys, records: counts.nRecords, find, readings, keyList };
}

interface Arrays {
  readonly alphabet: Uint32Array;
  readonly nodeFirst: Uint32Array;
  readonly nodeFinal: Uint8Array;
  readonly edgeSymbol: Uint8Array;
  readonly edgeTarget: Uint32Array;
  readonly edgeSkip: Uint32Array;
  readonly keyFirst: Uint32Array;
  readonly records: Uint32Array;
  readonly languageSets: number;
  readonly syllables: Uint16Array;
  readonly pieces: number;
}

/**
 * Checks every invariant the reader relies on, once, when the artefact is
 * opened (INT-01: the engine fails on a corrupt artefact at creation, not
 * while scanning). The builder (packages/data/src/lexicon/build.ts) numbers
 * nodes in post-order after the root, so a non-root node's targets come
 * before it: the graph has no cycle. An edge's skip is the number of keys
 * that sort before its subtree: the node's own key, then earlier siblings'.
 * A piece's letters are not checked against its keys: a wrong one gives wrong
 * letters to show, never a fault, and the site checks the file's SHA-256.
 * Returns where each record's syllables start, and the end of the last.
 */
function checkStructure(c: Counts, a: Arrays): Uint32Array {
  const bad = (what: string): never => {
    throw new Error(`lexicon: corrupt artefact (${what})`);
  };
  // Keys are in the BMP (the builder refuses others), in code point order.
  for (let i = 0; i < c.nAlphabet; i++) {
    const cp = a.alphabet[i] ?? 0;
    if (cp > 0xffff) bad("alphabet symbol");
    if (i > 0 && cp <= (a.alphabet[i - 1] ?? 0)) bad("alphabet order");
  }
  if (c.nNodes < 1 || a.nodeFirst[0] !== 0 || a.nodeFirst[c.nNodes] !== c.nEdges)
    bad("node offsets");
  const keysUnder = new Float64Array(c.nNodes);
  // Children first: every non-root node in index order, then the root.
  const order = [...Array.from({ length: c.nNodes - 1 }, (_, i) => i + 1), 0];
  for (const n of order) {
    const first = a.nodeFirst[n] ?? 0;
    const end = a.nodeFirst[n + 1] ?? 0;
    if (end < first || end > c.nEdges) bad(`node ${n} offsets`);
    const final = a.nodeFinal[n] ?? 0;
    if (final > 1) bad(`node ${n} final flag`);
    let rank = final;
    for (let e = first; e < end; e++) {
      const sym = a.edgeSymbol[e] ?? 0;
      if (sym >= c.nAlphabet || (e > first && sym <= (a.edgeSymbol[e - 1] ?? 0)))
        bad(`edge ${e} symbol`);
      const t = a.edgeTarget[e] ?? 0;
      if (t < 1 || t >= c.nNodes || (n > 0 && t >= n)) bad(`edge ${e} target`);
      if (a.edgeSkip[e] !== rank) bad(`edge ${e} skip`);
      rank += keysUnder[t] ?? 0;
    }
    keysUnder[n] = rank;
  }
  if (keysUnder[0] !== c.nKeys) bad("key count");
  if (a.keyFirst[0] !== 0 || a.keyFirst[c.nKeys] !== c.nRecords) bad("key offsets");
  for (let k = 0; k < c.nKeys; k++)
    if ((a.keyFirst[k + 1] ?? 0) < (a.keyFirst[k] ?? 0)) bad(`key ${k} offsets`);
  const syllableFirst = new Uint32Array(c.nRecords + 1);
  let at = 0;
  for (let r = 0; r < c.nRecords; r++) {
    const w = a.records[3 * r] ?? 0;
    const len = w & 15;
    // Bits past the weight are 0; a 14-symbol weight fills all 32 (a shift
    // by 32 is a shift by 0 in JavaScript).
    const used = 4 + 2 * len;
    if (len > MAX_WEIGHT || (used < 32 && w >>> used !== 0)) bad(`record ${r} weight`);
    for (let i = 0; i < len; i++) if (((w >>> (4 + 2 * i)) & 3) === 3) bad(`record ${r} weight`);
    const id = a.records[3 * r + 1] ?? 0;
    const origin = id >>> 29;
    if (origin === 7 ? (id & (2 ** 29 - 1)) !== 0 : origin >= 5 || (id & (2 ** 29 - 1)) === 0)
      bad(`record ${r} id`);
    const info = a.records[3 * r + 2] ?? 0;
    if (((info >>> 16) & 7) >= SOURCES.length || info >>> 27 !== 0) bad(`record ${r} info`);
    if ((info & 0xffff) >= a.languageSets) bad(`record ${r} language set`);
    if ((info & SPLIT_FLAG) !== 0) {
      if (len === 0) bad(`record ${r} syllables`);
      at += len;
    }
    syllableFirst[r + 1] = at;
  }
  if (at !== c.nSyllables) bad("syllable count");
  for (let i = 0; i < c.nSyllables; i++)
    if ((a.syllables[i] ?? 0) >= a.pieces) bad(`syllable ${i} piece`);
  return syllableFirst;
}

const views = new WeakMap<Lexicon, Lexicon>();
const isView = new WeakSet<Lexicon>();

/**
 * The lexicon as the improved profile reads it (ADR-049, R-LEX-001): without
 * the readings of rows a published source contradicts. A key keeps its place
 * in `find`; with no reading left it reads as a word with no rows, which the
 * lookups treat as not found. One view per lexicon, and a view is its own.
 */
export function improvedLexicon(lex: Lexicon): Lexicon {
  if (isView.has(lex)) return lex;
  const known = views.get(lex);
  if (known !== undefined) return known;
  const view: Lexicon = {
    keys: lex.keys,
    records: lex.records,
    find: (key) => lex.find(key),
    readings: (key) => {
      const rs = lex.readings(key);
      return rs.some((r) => r.parityOnly) ? rs.filter((r) => !r.parityOnly) : rs;
    },
    keyList: () => lex.keyList(),
  };
  views.set(lex, view);
  isView.add(view);
  return view;
}
