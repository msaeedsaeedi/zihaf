// Spike only: a toy version of the position-keyed matcher (ADR-007 amended),
// enough to exercise the toolchain. Not the real engine.

/** A syllable weight: long, short, or either. */
export type Weight = "=" | "-" | "x";

/** One reading of one word. */
export interface Reading {
  readonly weights: readonly Weight[];
  readonly cost: number;
}

/** Patterns are plain strings of "=" and "-". */
export type Pattern = string;

const fits = (w: Weight, p: string | undefined): boolean =>
  p !== undefined && (w === "x" || w === p);

/**
 * Bit-parallel style: states keyed by (word index, syllable offset); each holds
 * the set of live pattern indices. Returns indices of patterns that match.
 */
export function matchFast(
  words: readonly (readonly Reading[])[],
  patterns: readonly Pattern[],
): number[] {
  let states = new Map<number, bigint>([[0, (1n << BigInt(patterns.length)) - 1n]]);
  for (const readings of words) {
    const next = new Map<number, bigint>();
    for (const [offset, live] of states) {
      for (const r of readings) {
        let alive = live;
        for (let i = 0; i < patterns.length; i++) {
          if (!(alive & (1n << BigInt(i)))) continue;
          const p = patterns[i] ?? "";
          if (!r.weights.every((w, k) => fits(w, p[offset + k]))) alive &= ~(1n << BigInt(i));
        }
        if (alive === 0n) continue;
        const end = offset + r.weights.length;
        next.set(end, (next.get(end) ?? 0n) | alive);
      }
    }
    states = next;
  }
  const out: number[] = [];
  patterns.forEach((p, i) => {
    if ((states.get(p.length) ?? 0n) & (1n << BigInt(i))) out.push(i);
  });
  return out;
}

/** Reference matcher: enumerates every path. Exponential; for tests only. */
export function matchReference(
  words: readonly (readonly Reading[])[],
  patterns: readonly Pattern[],
): number[] {
  const paths: Weight[][] = words.reduce<Weight[][]>(
    (acc, readings) => acc.flatMap((path) => readings.map((r) => [...path, ...r.weights])),
    [[]],
  );
  const out: number[] = [];
  patterns.forEach((p, i) => {
    if (paths.some((path) => path.length === p.length && path.every((w, k) => fits(w, p[k]))))
      out.push(i);
  });
  return out;
}
