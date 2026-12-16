// SPDX-License-Identifier: GPL-2.0-only
// The unknown-word model artefact (WP-ENG-10, ADR-009, §7 "Artefacts").
//
// A graphone is a letter with the weights it adds (`ا` with `=`, `و` with
// nothing). The model is the counts of graphones after zero, one and two
// graphones; probabilities are computed from them when a word is read, so
// the file holds whole numbers only. Little-endian, like the lexicon:
//
//   header    u32 × 8   magic, format, letters, chunks, graphones,
//                       bigrams, histories, trigrams
//   unigram   u32 × (G + 2)      count of each graphone; 0 start, 1 end
//   biFirst   u32 × (G + 3)      first bigram after each graphone
//   biCount   u32 × B
//   history   u32 × H            a × 65536 + b, ascending
//   triFirst  u32 × (H + 1)      first trigram after each history
//   triCount  u32 × T
//   letters   u16 × L            code points, ascending
//   chunks    u16 × C            weights packed as format.ts packs them
//   graphone  u16 × G            letter × 64 + chunk, ascending
//   biNext    u16 × B            graphone, ascending within its history
//   triNext   u16 × T
//
// with two bytes of 0 at the end when the u16 part has an odd length.

export const G2P_MAGIC = 0x3250475a; // "ZGP2"
export const G2P_FORMAT = 1;
export const G2P_HEADER_WORDS = 8;
/** Graphone IDs before the first letter's: the word's start and its end. */
export const START = 0;
export const END = 1;
export const FIRST_GRAPHONE = 2;
/** Chunks a letter can have in a graphone's packed number. */
export const MAX_CHUNKS = 64;

const WEIGHTS = "-=x";

/** A chunk of weights as a number: a length in 2 bits, then 2 bits a weight. */
export function packChunk(w: string): number {
  if (w.length > 2) throw new Error(`g2p: chunk ${w} is too long`);
  let n = w.length;
  for (let i = 0; i < w.length; i++) {
    const v = WEIGHTS.indexOf(w[i] ?? "");
    if (v < 0) throw new Error(`g2p: chunk ${w}`);
    n |= v << (2 + 2 * i);
  }
  return n;
}

/** The weights of a packed chunk, or null when the number is not one. */
export function unpackChunk(n: number): string | null {
  const len = n & 3;
  if (len > 2 || n >>> (2 + 2 * len) !== 0) return null;
  let w = "";
  for (let i = 0; i < len; i++) {
    const v = (n >>> (2 + 2 * i)) & 3;
    if (v === 3) return null;
    w += WEIGHTS[v] ?? "";
  }
  return w;
}

export interface G2pCounts {
  readonly letters: number;
  readonly chunks: number;
  readonly graphones: number;
  readonly bigrams: number;
  readonly histories: number;
  readonly trigrams: number;
}

/** Elements of each section, in file order: the u32 ones, then the u16 ones. */
export function g2pSections(c: G2pCounts): { readonly u32: number[]; readonly u16: number[] } {
  return {
    u32: [
      c.graphones + FIRST_GRAPHONE,
      c.graphones + FIRST_GRAPHONE + 1,
      c.bigrams,
      c.histories,
      c.histories + 1,
      c.trigrams,
    ],
    u16: [c.letters, c.chunks, c.graphones, c.bigrams, c.trigrams],
  };
}

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** The artefact's size in bytes. */
export function g2pBytes(c: G2pCounts): number {
  const s = g2pSections(c);
  return 4 * (G2P_HEADER_WORDS + sum(s.u32) + Math.ceil(sum(s.u16) / 2));
}
