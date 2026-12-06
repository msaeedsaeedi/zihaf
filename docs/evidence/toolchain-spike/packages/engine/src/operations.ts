// The engine's half of the operation registry (ADR-021, amended): plain data,
// no dependencies.
import { matchFast, type Pattern, type Reading } from "./match.ts";

export interface ScanInput {
  readonly words: readonly (readonly Reading[])[];
  readonly patterns: readonly Pattern[];
  // `| undefined` so Zod's optional output fits under exactOptionalPropertyTypes.
  readonly islahBudget?: number | undefined;
}

export interface ScanResult {
  readonly matches: readonly number[];
}

export interface Operation<I, O> {
  readonly name: string;
  readonly defaults: { readonly islahBudget: number };
  readonly ceilings: {
    readonly api: { readonly islahBudget: number };
    readonly local: { readonly islahBudget: number };
  };
  readonly run: (input: I) => O;
}

export const scan: Operation<ScanInput, ScanResult> = {
  name: "scan",
  defaults: { islahBudget: 3 },
  ceilings: { api: { islahBudget: 2 }, local: { islahBudget: 3 } },
  run: (input) => ({ matches: matchFast(input.words, input.patterns) }),
};
