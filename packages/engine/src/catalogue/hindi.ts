// SPDX-License-Identifier: GPL-2.0-only
// Hindi and zamzama metres in the parity profile (R-MTR-020, WP-ENG-06):
// legacy's state machines (StateMachine.cs:9–23) run over every reading
// path (codeTree.cs:140–183, patternTree.cs:52–89, :120–450). Each `x` is
// tried as `-` and as `=`, except the line's last syllable, which counts as
// `=`. A path fits a metre when no transition fails and its morae (long 2,
// short 1) are the metre's even total ending in a long, or that total plus
// one ending in long and short. Legacy never checks the machine's final
// state, so neither does this.
//
// The machines run on the lattice: per boundary, the count of path
// expansions in each (machine state, morae, last two syllables). Legacy
// lists one result per accepted expansion; the count says how many.

import type { Lattice } from "../kernel/model.ts";

type Syllable = "-" | "=";

/** A transition table: next state for `-` and for `=`, -1 for none. */
interface Machine {
  readonly short: readonly number[];
  readonly long: readonly number[];
  /** Morae totals (even) and the legacy index of the metre each gives. */
  readonly lengths: ReadonlyMap<number, number>;
}

// originalHindiMeterTransition (StateMachine.cs:19); the lengths and
// indices of traverseOriginalHindi (patternTree.cs:323–450): 141 + n.
const HINDI: Machine = {
  short: [-1, 2, 3, -1],
  long: [1, 0, -1, 1],
  lengths: new Map([
    [30, 141],
    [22, 142],
    [32, 143],
    [14, 144],
    [16, 145],
    [10, 146],
    [24, 147],
    [8, 148],
  ]),
};
// zamzamaMeterTransition (StateMachine.cs:14); traverseZamzama
// (patternTree.cs:130–177): 141 + 8, 9, 10.
const ZAMZAMA: Machine = {
  short: [1, 2, -1, -1],
  long: [3, -1, 0, 0],
  lengths: new Map([
    [32, 149],
    [24, 150],
    [16, 151],
  ]),
};
/** isMatch runs the original Hindi machine, then zamzama (patternTree.cs:52–89). */
export const PARITY_MACHINES: readonly Machine[] = [HINDI, ZAMZAMA];

/** No legacy total exceeds 33 morae; a longer prefix can never fit. */
const MAX_MORAE = 33;

/** Machine state, morae, last two syllables ("" before any). */
type Key = string;
const key = (state: number, morae: number, prev: string, last: string): Key =>
  `${state},${morae},${prev}${last}`;

/**
 * Legacy index → number of accepted path expansions, for the Hindi and
 * zamzama metres a parity lattice fits (R-MTR-020).
 */
export function matchHindiParity(lattice: Lattice): Map<number, number> {
  const out = new Map<number, number>();
  for (const m of PARITY_MACHINES) {
    // Per carry state at the boundary: counts by key.
    let at = new Map<number, Map<Key, number>>([[0, new Map([[key(0, 0, "", ""), 1]])]]);
    lattice.forEach((edges, i) => {
      const lastWord = i === lattice.length - 1;
      const next = new Map<number, Map<Key, number>>();
      for (const e of edges) {
        const from = at.get(e.from);
        if (!from) continue;
        const into = next.get(e.to) ?? new Map<Key, number>();
        next.set(e.to, into);
        for (const [k, n] of from) {
          let states = new Map<Key, number>([[k, n]]);
          e.weights.forEach((w, j) => {
            // The last syllable of the last word's reading is read as long
            // (codeTree.cs:162–167); a word with an empty reading has none.
            const options: Syllable[] =
              w === "x" ? (lastWord && j === e.weights.length - 1 ? ["="] : ["-", "="]) : [w];
            const step = new Map<Key, number>();
            for (const [sk, sn] of states) {
              const [state = 0, morae = 0, ends = ""] = sk.split(",") as [
                string?,
                string?,
                string?,
              ];
              for (const s of options) {
                const to = (s === "-" ? m.short : m.long)[Number(state)] ?? -1;
                const mo = Number(morae) + (s === "-" ? 1 : 2);
                if (to === -1 || mo > MAX_MORAE) continue;
                const nk = key(to, mo, ends.slice(-1), s);
                step.set(nk, (step.get(nk) ?? 0) + sn);
              }
            }
            states = step;
          });
          for (const [sk, sn] of states) into.set(sk, (into.get(sk) ?? 0) + sn);
        }
      }
      at = next;
    });
    for (const [sk, n] of at.get(0) ?? []) {
      const [, morae = "0", ends = ""] = sk.split(",");
      const total = Number(morae);
      const even = total % 2 === 0;
      const metre = m.lengths.get(even ? total : total - 1);
      if (metre === undefined) continue;
      // Even: ends in a long. Odd: ends in a long and a short. In both
      // machines shorts come in pairs after a long, and a single short can
      // only end the line (or start a zamzama line of 1 mora, which fits
      // nothing), so an odd total always ends in a long and a short.
      if (even ? ends.endsWith("=") : ends === "=-") out.set(metre, (out.get(metre) ?? 0) + n);
    }
  }
  return out;
}
