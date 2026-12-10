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
  type Section,
  type Source,
  unpackId,
  unpackInfo,
  unpackWeight,
} from "./format.ts";

export interface Reading {
  /** Weight string over `-`, `=`, `x`; empty where legacy gave none. */
  readonly weight: string;
  /** Lexicon row ID (`m:12`), or "" for a reading added by a rule. */
  readonly id: string;
  readonly source: Source;
  /** The row's languages; empty for plurals, variations and exceptions. */
  readonly languages: readonly string[];
  readonly sense: number;
  readonly viaParent: boolean;
  readonly shadowed: boolean;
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
  };
  const l = layout(counts);
  if (l.total !== buf.length) throw new Error(`lexicon: ${buf.length} bytes, expected ${l.total}`);
  const u32 = (s: Section): Uint32Array =>
    new Uint32Array(buf.buffer, buf.byteOffset + s.offset, s.bytes / 4);
  const u8 = (s: Section): Uint8Array =>
    new Uint8Array(buf.buffer, buf.byteOffset + s.offset, s.bytes);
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
  const meta = JSON.parse(metaText) as { languageSets?: unknown };
  if (!Array.isArray(meta.languageSets) || !meta.languageSets.every((s) => typeof s === "string"))
    throw new Error("lexicon: meta has no languageSets");
  const languageSets: readonly (readonly string[])[] = (meta.languageSets as string[]).map((s) =>
    s === "" ? [] : s.split(","),
  );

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
    for (const ch of key) {
      const sym = symbolOf(ch.codePointAt(0) ?? 0);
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
      out.push({
        weight: unpackWeight(records[3 * r] ?? 0),
        id: unpackId(records[3 * r + 1] ?? 0),
        source: info.source,
        languages: languageSets[info.languageSet] ?? [],
        sense: info.sense,
        viaParent: info.viaParent,
        shadowed: info.shadowed,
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
