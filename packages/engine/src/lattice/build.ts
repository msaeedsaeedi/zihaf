// SPDX-License-Identifier: GPL-2.0-only
// Lattice construction (WP-ENG-04, §6 "Stage 4"). The parity profile turns
// each word's readings after the legacy cross-word rules into lattice edges
// the way legacy `findMeter` builds its code tree (Scansion.cs:325–399,
// codeTree.cs:24–64).

import type { Edge, Weight } from "../kernel/model.ts";
import { PLAIN } from "../kernel/model.ts";
import type { CrossWordResult, WordCode } from "./legacy.ts";

/** A lattice edge that remembers where it came from (QR-02). */
export interface LatticeEdge extends Edge {
  /**
   * Index of the reading in the word's readings followed by its alif-wasl
   * readings (legacy `codeRef`). In the improved profile, the index into
   * the word's readings after the rules the text asks for; -1 for the empty
   * edge of a و that joined the word before it (R-CRW-020).
   */
  readonly reading: number;
  readonly code: string;
  /** Rules that produced or changed this reading. */
  readonly rules: readonly string[];
}

export type LabelledLattice = readonly (readonly LatticeEdge[])[];

const isWeights = (code: string): boolean => /^[-=x]*$/.test(code);

function weights(code: string): Weight[] {
  return Array.from(code, (c) => {
    if (c === "=" || c === "-" || c === "x") return c;
    throw new Error(`code ${JSON.stringify(code)}: ${JSON.stringify(c)} is not =, - or x`);
  });
}

/**
 * Parity profile. Legacy adds a word's readings, then its alif-wasl
 * readings, as children of the tree, and skips one only when its code equals
 * the word's *first* code: the inner loop of `findMeter` (:337–360) adds a
 * copy and moves on whenever a code differs from the entry it is compared
 * with, and `AddChild` (:24–64) keeps one child per `codeRef`. So a code
 * that repeats a later reading stays as a second edge. Every edge is plain:
 * legacy reads an alif-wasl reading as one more reading of the word and
 * leaves the next word unchanged (R-CRW-030), and all costs are zero
 * (§6 "Stage 6").
 */
export function parityLattice(words: readonly CrossWordResult[]): LatticeEdge[][] {
  return words.map((w) => {
    const all: WordCode[] = [...w.readings, ...w.graft];
    const first = all[0];
    const edges: LatticeEdge[] = [];
    all.forEach((r, reading) => {
      if (reading > 0 && first && r.code === first.code) return;
      // Two held legacy exceptions have a code with other characters (=X,
      // a madda mark; data/lexicon/migration/held.tsv). Legacy compares
      // characters, and its Hindi machines find no transition for them, so
      // such a reading fits no metre (R-MTR-001, R-MTR-020): no edge.
      if (!isWeights(r.code)) return;
      edges.push({
        from: PLAIN,
        to: PLAIN,
        weights: weights(r.code),
        cost: 0,
        reading,
        code: r.code,
        rules: r.rules,
      });
    });
    return edges;
  });
}
