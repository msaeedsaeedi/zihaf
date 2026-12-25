// SPDX-License-Identifier: GPL-2.0-only
export {
  type AlignedSyllable,
  type Alignment,
  alignmentCosts,
  cheapestAlignment,
  type EditCosts,
  type Fix,
} from "./align.ts";
export { type Catalogue, checkPattern, compile, MAX_AUTOMATON_TOKENS } from "./compile.ts";
export { fewestEdits } from "./errors.ts";
export { type Counters, matchAll } from "./match.ts";
export * from "./model.ts";
export { cheapestPath } from "./paths.ts";

import { compile } from "./compile.ts";
import { matchAll } from "./match.ts";
import type { Lattice, Match, Pattern } from "./model.ts";
import { cheapestPath } from "./paths.ts";

/** Every exact match with its cheapest path, by pattern index. */
export function scanExact(lattice: Lattice, patterns: readonly Pattern[]): Match[] {
  return matchAll(lattice, compile(patterns)).flatMap((i) => {
    const m = cheapestPath(lattice, patterns, i);
    return m ? [m] : [];
  });
}
