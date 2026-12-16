// SPDX-License-Identifier: GPL-2.0-only
// Ghazal metre accuracy on labelled development poems (BM-ACC-02, ADR-033),
// for the benchmark suite: the metre the engine chooses for a poem is right
// if it is in the label's catalogue family (evaluation protocol §4).

import type { Dominant } from "@zihaf/engine";
import type { Truth } from "./score.ts";

/** Lines in each excerpt, besides the whole poem (null). */
export const EXCERPTS = [null, 2, 4, 6, 8] as const;

export interface PoemTally {
  /** Lines per excerpt; null for whole poems. */
  readonly size: number | null;
  /** `poems` = `right` + `wrong` + `none`. */
  readonly poems: number;
  readonly right: number;
  /** Right, and not marked close. */
  readonly clearRight: number;
  readonly wrong: number;
  readonly none: number;
  /** Choices marked close, right or wrong. */
  readonly close: number;
}

/** Scores `choose` on every labelled poem, whole and cut into runs of each excerpt size. */
export function poemAccuracy<R>(
  truth: readonly Truth[],
  scans: ReadonlyMap<string, R>,
  choose: (lines: readonly R[]) => Dominant | null,
  families: ReadonlyMap<string, string>,
): PoemTally[] {
  const poems = new Map<string, { want: string; lines: R[] }>();
  for (const t of truth) {
    const scan = scans.get(t.id);
    if (scan === undefined) throw new Error(`no scan of line ${t.id}`);
    const want = families.get(t.metre ?? "");
    if (want === undefined)
      throw new Error(`line ${t.id}: metre ${t.metre} is not in the catalogue`);
    const p = poems.get(t.unit) ?? { want, lines: [] };
    if (p.want !== want) throw new Error(`poem ${t.unit} has two labels`);
    p.lines.push(scan);
    poems.set(t.unit, p);
  }
  return EXCERPTS.map((size) => {
    const tally = { poems: 0, right: 0, clearRight: 0, wrong: 0, none: 0, close: 0 };
    for (const { want, lines } of poems.values()) {
      const step = size ?? lines.length;
      for (let i = 0; i + step <= lines.length; i += step) {
        tally.poems++;
        const d = choose(lines.slice(i, i + step));
        if (d === null) {
          tally.none++;
          continue;
        }
        if (d.margin === "close") tally.close++;
        if (families.get(d.metreId) !== want) tally.wrong++;
        else {
          tally.right++;
          if (d.margin === "clear") tally.clearRight++;
        }
      }
    }
    return { size, ...tally };
  });
}
