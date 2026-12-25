// SPDX-License-Identifier: GPL-2.0-only
// Islah, improved profile (WP-ENG-08; §6 "Stage 7"; R-ISL-010..030): the
// metres nearest to a line and, for each, the syllables that keep the line
// out of it. A cascade: the approximate pass counts the edits to every
// pattern, and only those that can still make the list are aligned.

import {
  endsShort,
  finalShortLattice,
  type ImprovedCatalogue,
  type ImprovedForm,
} from "../catalogue/improved.ts";
import {
  type AlignedSyllable,
  type Alignment,
  alignmentCosts,
  cheapestAlignment,
  type EditCosts,
  type Fix,
} from "../kernel/align.ts";
import { fewestEdits } from "../kernel/errors.ts";
import type { ImprovedEdge } from "../lattice/improved.ts";
import type { Pattern } from "../kernel/model.ts";
import type { Costs } from "./costs.ts";
import type { CatalogueMetre } from "../catalogue/artefact.ts";
import type { Candidate, Deviation, Place } from "./result.ts";

/**
 * Edit costs (R-ISL-010). An edit costs the most any licence may
 * (COST_CEILING), so no licence the line could use is passed over for an
 * edit, and a second broken word costs as much again. Fixed, never learned:
 * learned with the licences they would absorb them (§6 "Learning protocol").
 */
export const EDIT_COSTS: EditCosts = { word: 8, sub: 8, ins: 8, del: 8 };

/** How far over its least cost an alignment is looked for first; speed only. */
const NEAR = 2;

/** Most metres listed. */
export const MAX_CANDIDATES = 10;

export interface IslahInputs {
  readonly lattice: readonly (readonly ImprovedEdge[])[];
  readonly catalogue: ImprovedCatalogue;
  /** The word of the line each lattice column is. */
  readonly words: readonly number[];
  readonly costs: Costs;
  readonly budget: number;
  /** The metres to look in, by ID; without it, all of them. */
  readonly only?: ReadonlySet<string>;
  /** The line as a fix reads it, as a match gives it; the engine knows how. */
  reading(
    metre: CatalogueMetre,
    form: ImprovedForm,
    path: readonly number[],
    read: string,
  ): Reading;
}

type Reading = Pick<Candidate, "variant" | "path" | "weights" | "spans" | "feet" | "impliedIzafat">;

const NEED = { "=": "a long syllable", "-": "a short syllable" } as const;

function message(s: AlignedSyllable): string {
  const need = s.expected === null ? "" : NEED[s.expected];
  if (s.op === "sub")
    return `The metre needs ${need} here; the word has ${NEED[s.expected === "=" ? "-" : "="]}.`;
  if (s.op === "ins") return `The metre needs ${need} here that the line does not have.`;
  return "The metre has no place for this syllable.";
}

/** The nearest metres, cheapest first; equal costs in search order (R-MTR-050). */
export function nearestMetres(x: IslahInputs): Candidate[] {
  const { lattice, catalogue: cat, costs } = x;
  const edits = fewestEdits(lattice, cat.compiled, x.budget);
  // The least each pattern can cost: its edits, all in one word, its form and its metre.
  const least = cat.patterns
    .flatMap((p, i) => {
      const n = edits[i];
      const f = cat.forms[i];
      const metre = f && cat.metres[f.metre];
      if (n === undefined || !f || !metre) return [];
      // Left out here, before the list is cut to its length.
      if (x.only && !x.only.has(metre.id)) return [];
      const cheapest = Math.min(EDIT_COSTS.sub, EDIT_COSTS.ins, EDIT_COSTS.del);
      const fixed = costs.metrePrior[metre.frequency];
      const bound = n * cheapest + (n > 0 ? EDIT_COSTS.word : 0) + (p.cost ?? 0) + fixed;
      return [{ p, metre: f.metre, form: f.form, prior: fixed, bound }];
    })
    .sort((a, b) => a.bound - b.bound);

  // As in the scan (R-MTR-002). The cost is the reading's, so an
  // edit at the end of that word does not lift it.
  const ending = finalShortLattice(lattice, cat.finalShortOpen);
  const latticeCost = alignmentCosts(lattice, x.budget, EDIT_COSTS);
  const endingCost = alignmentCosts(ending, x.budget, EDIT_COSTS);
  // Each metre's cheapest form by cost alone; only the metres listed are
  // aligned in full below (#202).
  const best = new Map<
    number,
    {
      readonly cost: number;
      readonly prior: number;
      readonly p: Pattern;
      readonly form: ImprovedForm;
    }
  >();
  for (const c of least) {
    // What the pattern must not cost more than: its metre's cost by another
    // form, or the last on a full list. One that ties the last may come
    // before it in search order, so it is kept. Past the bound, so is all that follows.
    const full = [...best.values()].map((a) => a.cost).sort((a, b) => a - b)[MAX_CANDIDATES - 1];
    if (full !== undefined && c.bound > full) break;
    const most = Math.min(
      full ?? Number.POSITIVE_INFINITY,
      best.get(c.metre)?.cost ?? Number.POSITIVE_INFINITY,
    );
    const cost = endsShort(c.form) ? endingCost : latticeCost;
    const costOf = (ceiling: number): number | undefined =>
      cost(c.p, Math.min(ceiling, most) - c.prior);
    // Most alignments cost little over the least they can, and a low ceiling
    // is quick to search; only one that is dearer is searched again.
    const found = costOf(c.bound + NEAR) ?? (c.bound + NEAR < most ? costOf(most) : undefined);
    if (found === undefined) continue;
    const total = found + c.prior;
    const prev = best.get(c.metre);
    if (!prev || total < prev.cost)
      best.set(c.metre, { cost: total, prior: c.prior, p: c.p, form: c.form });
  }
  return [...best.entries()]
    .sort(([m, a], [n, b]) => a.cost - b.cost || m - n)
    .slice(0, MAX_CANDIDATES)
    .flatMap(([m, { cost, prior, p, form }]) => {
      const metre = cat.metres[m];
      // The ceiling is the cost already found, the quickest search for it.
      const a = cheapestAlignment(
        endsShort(form) ? ending : lattice,
        p,
        x.budget,
        EDIT_COSTS,
        cost - prior,
      );
      return metre && a ? [candidate(x, metre, form, { ...a, cost })] : [];
    });
}

/**
 * The candidates for a line whose poem has no metre, but whose other lines
 * mostly fit `families` (R-ISL-020): the metres of those families first, by
 * what the line and the others would cost together, then the rest of the
 * line's own nearest.
 */
export function othersFirst(
  families: readonly { readonly others: number; readonly candidates: readonly Candidate[] }[],
  nearest: readonly Candidate[],
): Candidate[] {
  const first = families
    .flatMap((f) => f.candidates.map((c) => ({ c, cost: c.cost + f.others })))
    .sort((a, b) => a.cost - b.cost)
    .map((x) => x.c);
  const ids = new Set(first.map((c) => c.metreId));
  return [...first, ...nearest.filter((c) => !ids.has(c.metreId))].slice(0, MAX_CANDIDATES);
}

function candidate(
  x: IslahInputs,
  metre: CatalogueMetre,
  form: ImprovedForm,
  a: Alignment,
): Candidate {
  const place = (s: AlignedSyllable): Place => ({
    word: x.words[s.word] ?? -1,
    syllable: s.syllable,
  });
  const edited = (f: Fix): AlignedSyllable[] => f.syllables.filter((s) => s.op !== "match");
  const [first, ...others] = a.fixes;
  const read = first?.syllables.map((s) => s.expected ?? "").join("") ?? "";
  return {
    metreId: metre.id,
    cost: a.cost,
    edits: first?.edits ?? 0,
    ...x.reading(metre, form, first?.path ?? [], read),
    read,
    alignment: first?.syllables.map((s) => s.op) ?? [],
    deviations: (first ? edited(first) : []).map((s): Deviation => ({
      ...place(s),
      operation: s.op as Deviation["operation"],
      expected: s.expected,
      // FR-ISL-03: the edit's rule, then those behind the word's weights.
      rules: [
        ...new Set(["R-ISL-010", ...(x.lattice[s.word]?.[first?.path[s.word] ?? -1]?.rules ?? [])]),
      ],
      message: { ur: null, en: message(s) },
    })),
    ties: others.map((f) => edited(f).map(place)),
    suggestions: [],
  };
}
