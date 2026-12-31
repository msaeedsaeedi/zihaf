// SPDX-License-Identifier: GPL-2.0-only
// Trains the unknown-word model and writes its artefact (WP-ENG-10,
// ADR-009; format in packages/engine/src/g2p/format.ts): aligns every word,
// then counts graphones after zero, one and two others. The order, three,
// was chosen on validation words (ADR-009).

import {
  END,
  FIRST_GRAPHONE,
  G2P_FORMAT,
  G2P_HEADER_WORDS,
  G2P_MAGIC,
  g2pBytes,
  MAX_CHUNKS,
  MAX_LETTERS,
  packChunk,
  START,
} from "@zihaf/engine/internal";
import { type AlignInput, CHUNKS, learnAlignment } from "./align.ts";
import type { TrainingWord } from "./split.ts";

export interface TrainedModel {
  readonly bytes: Uint8Array;
  /** Words counted, and those left out: too long, or the weights did not align. */
  readonly words: number;
  readonly skipped: readonly string[];
  readonly graphones: number;
  readonly trigrams: number;
}

/** Largest artefact allowed, in brotli bytes (§6 "Unknown words", ADR-009). */
export const G2P_BUDGET = 300_000;

const up = (a: number, b: number): number => a - b;

function add(m: Map<number, Map<number, number>>, history: number, next: number): void {
  const row = m.get(history) ?? new Map<number, number>();
  m.set(history, row);
  row.set(next, (row.get(next) ?? 0) + 1);
}

export function trainG2p(words: readonly TrainingWord[]): TrainedModel {
  const skipped: string[] = [];
  const inputs: (AlignInput & { key: string })[] = [];
  for (const w of words) {
    const letters = Array.from(w.key);
    if (letters.length > MAX_LETTERS) skipped.push(w.key);
    else
      for (const weight of w.weights)
        inputs.push({ key: w.key, letters, weight, count: 1 / w.weights.length });
  }
  const aligner = learnAlignment(inputs);
  // Each word as graphones, packed as the artefact packs them.
  const alphabet = [...new Set(inputs.flatMap((w) => w.letters.map((l) => l.charCodeAt(0))))].sort(
    up,
  );
  const letterIndex = new Map(alphabet.map((c, i) => [String.fromCharCode(c), i]));
  const chunkIndex = new Map<string, number>(CHUNKS.map((c, i) => [c, i]));
  const spelt: number[][] = [];
  for (const w of inputs) {
    const a = aligner.align(w.letters, w.weight);
    if (a === null) {
      skipped.push(w.key);
      continue;
    }
    spelt.push(
      a.map(
        (c, i) =>
          (letterIndex.get(w.letters[i] ?? "") ?? 0) * MAX_CHUNKS + (chunkIndex.get(c) ?? 0),
      ),
    );
  }
  const graphones = [...new Set(spelt.flat())].sort(up);
  const id = new Map(graphones.map((g, i) => [g, i + FIRST_GRAPHONE]));
  const ids = graphones.length + FIRST_GRAPHONE;

  // Counts of each graphone, after one, and after two.
  const unigram = new Uint32Array(ids);
  const after1 = new Map<number, Map<number, number>>();
  const after2 = new Map<number, Map<number, number>>();
  for (const w of spelt) {
    const s = [START, ...w.map((g) => id.get(g) ?? 0), END];
    for (let i = 1; i < s.length; i++) {
      const [a, b, g] = [s[i - 2], s[i - 1] ?? 0, s[i] ?? 0];
      unigram[g] = (unigram[g] ?? 0) + 1;
      add(after1, b, g);
      if (a !== undefined) add(after2, a * 65536 + b, g);
    }
  }

  const table = (
    rows: readonly (ReadonlyMap<number, number> | undefined)[],
  ): { first: number[]; next: number[]; count: number[] } => {
    const first = [0];
    const next: number[] = [];
    const count: number[] = [];
    for (const row of rows) {
      for (const [g, c] of [...(row ?? [])].sort((x, y) => x[0] - y[0])) {
        next.push(g);
        count.push(c);
      }
      first.push(next.length);
    }
    return { first, next, count };
  };
  const bi = table(Array.from({ length: ids }, (_, b) => after1.get(b)));
  const histories = [...after2.keys()].sort(up);
  const tri = table(histories.map((h) => after2.get(h)));

  const counts = {
    letters: alphabet.length,
    chunks: CHUNKS.length,
    graphones: graphones.length,
    bigrams: bi.next.length,
    histories: histories.length,
    trigrams: tri.next.length,
  };
  const bytes = new Uint8Array(g2pBytes(counts));
  const u32 = new Uint32Array(bytes.buffer);
  const head = [
    G2P_MAGIC,
    G2P_FORMAT,
    counts.letters,
    counts.chunks,
    counts.graphones,
    counts.bigrams,
    counts.histories,
    counts.trigrams,
  ];
  let at = 0;
  for (const part of [head, unigram, bi.first, bi.count, histories, tri.first, tri.count]) {
    u32.set(part, at);
    at += part.length;
  }
  if (head.length !== G2P_HEADER_WORDS) throw new Error("g2p: header");
  const u16 = new Uint16Array(bytes.buffer, 4 * at);
  at = 0;
  for (const part of [alphabet, CHUNKS.map(packChunk), graphones, bi.next, tri.next]) {
    u16.set(part, at);
    at += part.length;
  }
  return {
    bytes,
    words: new Set(inputs.map((w) => w.key)).size - new Set(skipped).size,
    skipped: [...new Set(skipped)],
    graphones: graphones.length,
    trigrams: tri.next.length,
  };
}
