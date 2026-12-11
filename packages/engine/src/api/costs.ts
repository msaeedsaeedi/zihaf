// SPDX-License-Identifier: GPL-2.0-only
// The improved profile's ranking costs in one place (§6 "Stage 6",
// R-RNK-010, ADR-008), so a cost profile is one configuration value and the
// configuration hash names it (evaluation protocol §4). WP-ENG-09 (#33)
// learns them; FLOOR_COSTS are the costs every rule started with.

import { METRE_FREQUENCIES, type MetreFrequency } from "../catalogue/artefact.ts";
import { PROVISIONAL_METRE_COSTS, type MetreCosts } from "../catalogue/improved.ts";
import { type LicenceCosts, PROVISIONAL_COSTS } from "../lattice/improved.ts";
import { type LookupCosts, PROVISIONAL_LOOKUP_COSTS } from "../lexicon/improved-lookup.ts";
import { CROSS_POET_COSTS } from "./learned-costs.ts";

export interface Costs {
  /** Cross-word licences (R-CRW-010/011/020/030). */
  readonly licence: LicenceCosts;
  /** Metre forms and the Hindi split (R-MTR-001..004, R-MTR-020). */
  readonly metre: MetreCosts;
  /** Lookup sources after the lexicon's rows (R-LEX-020, R-LEX-030, R-WGT-050). */
  readonly lookup: LookupCosts;
  /** `metre.prior`: added to a match by its metre's frequency class (R-RNK-030). */
  readonly metrePrior: Readonly<Record<MetreFrequency, number>>;
}

/** The floor: every licence and source 1, no metre prior. */
export const FLOOR_COSTS: Costs = {
  licence: PROVISIONAL_COSTS,
  metre: PROVISIONAL_METRE_COSTS,
  lookup: PROVISIONAL_LOOKUP_COSTS,
  metrePrior: { common: 0, occasional: 0, rare: 0 },
};

/** Largest cost any one choice may carry (§6 "Stage 6": a cost ceiling, RSK-08). */
export const COST_CEILING = 8;

const SHAPE: { readonly [K in keyof Costs]: readonly string[] } = {
  licence: Object.keys(FLOOR_COSTS.licence),
  metre: Object.keys(FLOOR_COSTS.metre),
  lookup: Object.keys(FLOOR_COSTS.lookup),
  metrePrior: METRE_FREQUENCIES,
};

/**
 * Throws unless `c` has exactly the fields of Costs, each a whole number
 * from the floor to the ceiling: 1 for a licence or source, so none is free
 * (§6 "Learning protocol"), and 0 for the metre prior.
 */
export function checkCosts(c: unknown): asserts c is Costs {
  if (typeof c !== "object" || c === null) throw new RangeError("config: costs must be an object");
  const kinds = Object.keys(c);
  if (kinds.length !== 4 || !kinds.every((k) => k in SHAPE))
    throw new RangeError(`config: costs must have ${Object.keys(SHAPE).join(", ")}`);
  for (const [kind, names] of Object.entries(SHAPE)) {
    const part: unknown = (c as Record<string, unknown>)[kind];
    if (typeof part !== "object" || part === null)
      throw new RangeError(`config: costs.${kind} must be an object`);
    const got = Object.keys(part);
    if (got.length !== names.length || !names.every((n) => got.includes(n)))
      throw new RangeError(`config: costs.${kind} must have ${names.join(", ")}`);
    const floor = kind === "metrePrior" ? 0 : 1;
    for (const n of names) {
      const v: unknown = (part as Record<string, unknown>)[n];
      if (typeof v !== "number" || !Number.isSafeInteger(v) || v < floor || v > COST_CEILING)
        throw new RangeError(
          `config: costs.${kind}.${n} must be a whole number from ${floor} to ${COST_CEILING}`,
        );
    }
  }
}

/** The costs the engine ranks with unless a caller sets others. */
export const DEFAULT_COSTS: Costs = CROSS_POET_COSTS;

/** The costs with their fields in a fixed order, for the configuration hash. */
export const canonicalCosts = (c: Costs): number[][] =>
  (Object.keys(SHAPE) as (keyof Costs)[]).map((kind) =>
    SHAPE[kind].map((n) => (c[kind] as Readonly<Record<string, number>>)[n] ?? -1),
  );
