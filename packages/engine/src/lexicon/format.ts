// SPDX-License-Identifier: GPL-2.0-only
// The lexicon artefact (WP-ENG-02, ADR-006, §7 "Artefacts"): a minimal
// acyclic automaton (DAWG) over lookup keys with fixed-size reading records,
// read in place through typed-array views. The writer is
// packages/data/src/lexicon/build.ts; this file is the format both share.
//
// Layout, little-endian, every section starting on a 4-byte boundary:
//
//   header      u32[HEADER_WORDS]   magic, format, then the counts below
//   alphabet    u32[nAlphabet]      code points, ascending; symbol = index
//   nodeFirst   u32[nNodes + 1]     edges of node n: nodeFirst[n] … nodeFirst[n+1]
//   nodeFinal   u8[nNodes]          1 if a key ends at the node
//   edgeSymbol  u8[nEdges]          ascending within a node
//   edgeTarget  u32[nEdges]
//   edgeSkip    u32[nEdges]         keys below the node that sort before this edge
//   keyFirst    u32[nKeys + 1]      records of key k: keyFirst[k] … keyFirst[k+1]
//   records     u32[3 * nRecords]   see packRecord
//   meta        u8[metaBytes]       ASCII JSON: { languageSets: string[] }
//   pieceText   u16[pieceUnits]     the distinct pieces, each ended by PIECE_END
//   syllables   u16[nSyllables]     piece of each weight, record by record
//
// A key's index is its rank in sorted order, counted on the way down the
// automaton (edgeSkip), so suffixes can be shared and records still be
// found per key.
//
// Syllables (R-WGT-090) are the letters under each weight of a reading, for
// the records with the flag in their info word. A piece writes them against
// the key: KEY_LETTER stands for the key's next letter, so کِ and دِ are one
// piece and the section adds marks and cuts, not the word again.

export const LEXICON_MAGIC = 0x58454c5a; // "ZLEX"
export const LEXICON_FORMAT = 4;
export const HEADER_WORDS = 10;

export interface Counts {
  readonly nAlphabet: number;
  readonly nNodes: number;
  readonly nEdges: number;
  readonly nKeys: number;
  readonly nRecords: number;
  readonly metaBytes: number;
  readonly pieceUnits: number;
  readonly nSyllables: number;
}

export interface Section {
  readonly offset: number;
  readonly bytes: number;
}

export interface Layout {
  readonly alphabet: Section;
  readonly nodeFirst: Section;
  readonly nodeFinal: Section;
  readonly edgeSymbol: Section;
  readonly edgeTarget: Section;
  readonly edgeSkip: Section;
  readonly keyFirst: Section;
  readonly records: Section;
  readonly meta: Section;
  readonly pieceText: Section;
  readonly syllables: Section;
  readonly total: number;
}

const pad4 = (n: number): number => (n + 3) & ~3;

export function layout(c: Counts): Layout {
  let at = HEADER_WORDS * 4;
  const next = (bytes: number): Section => {
    const s = { offset: at, bytes };
    at += pad4(bytes);
    return s;
  };
  const alphabet = next(4 * c.nAlphabet);
  const nodeFirst = next(4 * (c.nNodes + 1));
  const nodeFinal = next(c.nNodes);
  const edgeSymbol = next(c.nEdges);
  const edgeTarget = next(4 * c.nEdges);
  const edgeSkip = next(4 * c.nEdges);
  const keyFirst = next(4 * (c.nKeys + 1));
  const records = next(12 * c.nRecords);
  const meta = next(c.metaBytes);
  const pieceText = next(2 * c.pieceUnits);
  const syllables = next(2 * c.nSyllables);
  return {
    alphabet,
    nodeFirst,
    nodeFinal,
    edgeSymbol,
    edgeTarget,
    edgeSkip,
    keyFirst,
    records,
    meta,
    pieceText,
    syllables,
    total: at,
  };
}

/**
 * Where a reading came from: a lexicon row of this kind, R-LEX-060, or the
 * ں variant of a ن entry (R-WGT-050). Format 2 added "noon-ghunna".
 */
export type Source = "base" | "plural" | "variation" | "exception" | "alif-final" | "noon-ghunna";
export const SOURCES: readonly Source[] = [
  "base",
  "plural",
  "variation",
  "exception",
  "alif-final",
  "noon-ghunna",
];

/** Row ID prefixes (§7): m p v e for the legacy tables, n for new rows. */
export const ORIGINS = ["m", "p", "v", "e", "n"] as const;
const NO_ORIGIN = 7;

/** Weights `-`, `=`, `x`: 2 bits each after a 4-bit length, at most 14. */
export const MAX_WEIGHT = 14;
const WEIGHT_SYMBOLS = "-=x";

export function packWeight(weight: string): number {
  if (weight.length > MAX_WEIGHT)
    throw new Error(`weight "${weight}" is longer than ${MAX_WEIGHT}`);
  let w = weight.length;
  for (let i = 0; i < weight.length; i++) {
    const s = WEIGHT_SYMBOLS.indexOf(weight.charAt(i));
    if (s < 0) throw new Error(`weight "${weight}" has "${weight.charAt(i)}"`);
    w |= s << (4 + 2 * i);
  }
  return w >>> 0;
}

export function unpackWeight(w: number): string {
  let out = "";
  const n = w & 15;
  for (let i = 0; i < n; i++) out += WEIGHT_SYMBOLS.charAt((w >>> (4 + 2 * i)) & 3);
  return out;
}

export function packId(id: string): number {
  if (id === "") return (NO_ORIGIN << 29) >>> 0;
  const origin = ORIGINS.indexOf(id.charAt(0) as (typeof ORIGINS)[number]);
  // Decimal digits without a leading zero, as lint L-02 requires: Number()
  // alone would read "1e3", "0x10" or " 5".
  const n = /^[a-z]:[1-9][0-9]*$/.test(id) ? Number(id.slice(2)) : Number.NaN;
  if (origin < 0 || !Number.isInteger(n) || n < 1 || n >= 2 ** 29)
    throw new Error(`row ID "${id}"`);
  return ((origin << 29) | n) >>> 0;
}

export function unpackId(w: number): string {
  const origin = ORIGINS[w >>> 29];
  return origin === undefined ? "" : `${origin}:${w & (2 ** 29 - 1)}`;
}

/** The third record word: language set, source, flags and sense. */
export interface Info {
  /** Index into meta.languageSets. */
  readonly languageSet: number;
  readonly source: Source;
  /** A variation read through its parent's word (R-LEX-001 step 2). */
  readonly viaParent: boolean;
  /** Legacy never returns this reading: an earlier source has the key (R-LEX-001). */
  readonly shadowed: boolean;
  readonly sense: number;
  /** The reading has a syllable for each weight (R-WGT-090). */
  readonly split: boolean;
  /** A source contradicts the row: only the parity profile reads it (ADR-049). */
  readonly parityOnly: boolean;
}

/** Bit of the info word for `split`. */
export const SPLIT_FLAG = 1 << 25;
/** Bit of the info word for `parityOnly` (format 4, ADR-049). */
export const PARITY_ONLY_FLAG = 1 << 26;

// Bits 27–31 are reserved for boundary features (WP-ENG-04) and are 0.
export function packInfo(i: Info): number {
  if (!Number.isInteger(i.languageSet) || i.languageSet < 0 || i.languageSet > 0xffff)
    throw new Error(`language set ${i.languageSet}`);
  if (!Number.isInteger(i.sense) || i.sense < 0 || i.sense > 15)
    throw new Error(`sense ${i.sense} does not fit in 4 bits`);
  return (
    (i.languageSet |
      (SOURCES.indexOf(i.source) << 16) |
      (i.viaParent ? 1 << 19 : 0) |
      (i.shadowed ? 1 << 20 : 0) |
      (i.sense << 21) |
      (i.split ? SPLIT_FLAG : 0) |
      (i.parityOnly ? PARITY_ONLY_FLAG : 0)) >>>
    0
  );
}

export function unpackInfo(w: number): Info {
  const source = SOURCES[(w >>> 16) & 7];
  if (source === undefined) throw new Error(`record source ${(w >>> 16) & 7}`);
  return {
    languageSet: w & 0xffff,
    source,
    viaParent: (w & (1 << 19)) !== 0,
    shadowed: (w & (1 << 20)) !== 0,
    sense: (w >>> 21) & 15,
    split: (w & SPLIT_FLAG) !== 0,
    parityOnly: (w & PARITY_ONLY_FLAG) !== 0,
  };
}

/** In a piece: the key's next letter, spaces passed over. */
export const KEY_LETTER = "*";
/** Ends a piece in the piece text. */
export const PIECE_END = "\n";

/** Syllables written against their key, one piece each. */
export function packPieces(key: string, syllables: readonly string[]): string[] {
  const letters = key.replaceAll(" ", "");
  let at = 0;
  return syllables.map((s) => {
    let piece = "";
    for (const c of s) {
      if (c === KEY_LETTER || c === PIECE_END || c.length > 1)
        throw new Error(`syllable "${s}" of "${key}" has ${JSON.stringify(c)}`);
      if (c === letters[at]) {
        piece += KEY_LETTER;
        at++;
      } else piece += c;
    }
    return piece;
  });
}

/** The syllables that pieces stand for in `key`. */
export function unpackPieces(key: string, pieces: readonly string[]): string[] {
  const letters = key.replaceAll(" ", "");
  let at = 0;
  const out: string[] = [];
  // Run for every lexicon reading a line is given: a plain loop.
  for (const p of pieces) {
    let s = "";
    for (let i = 0; i < p.length; i++) {
      const c = p.charAt(i);
      s += c === KEY_LETTER ? letters.charAt(at++) : c;
    }
    out.push(s);
  }
  return out;
}
