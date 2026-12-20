// SPDX-License-Identifier: GPL-2.0-only
// The improved profile's matcher (WP-ENG-05, part 2): each metre's forms as
// its catalogue entry allows them, each at its licence cost, matched in one
// pass over an improved lattice; for each metre, its cheapest form and path.
//
// Unlike the parity profile, a metre gets an extra short only where its
// `variants` allow it (R-MTR-002, R-MTR-003: per-metre flags, A7), `x` fills
// an extra short like any short, and the caesura is the full check
// (R-MTR-010): a word boundary whose last carry state is plain. In the
// caesura-short form the extra short ends the first half-line, so the
// caesura falls after it.
//
// Hindi and zamzama metres (R-MTR-020, ADR-031) are matched by their
// catalogue patterns: each `(=)` is a long that may be read as two shorts in
// its place (token `L`, the automaton track), at `licence.hindi_split` per
// split. The handbook's freer rule (shorts in pairs anywhere, a long between
// them) is rare in the sources and is not used here (B1, #208).

import { type Catalogue, compile } from "../kernel/compile.ts";
import { type Counters, matchAll } from "../kernel/match.ts";
import {
  comparePaths,
  type Edge,
  type Lattice,
  type Pattern,
  type Token,
} from "../kernel/model.ts";
import { cheapestPath } from "../kernel/paths.ts";
import {
  type CatalogueArtefact,
  type CatalogueMetre,
  currentMetres,
  METRE_FREQUENCIES,
  METRE_GROUPS,
} from "./artefact.ts";

/** Licence costs of the metre forms (§6 "Stage 6"). */
export interface MetreCosts {
  /** `licence.final_short` (R-MTR-002). */
  readonly finalShort: number;
  /**
   * `licence.final_short_open`: added to `licence.final_short` when the extra
   * short is an open vowel, not a one-letter syllable or hamza and a vowel
   * (handbook §6.1, A7).
   */
  readonly finalShortOpen: number;
  /** `licence.caesura_short` (R-MTR-003). */
  readonly caesuraShort: number;
  /** `licence.hindi_split`, per long read as two shorts (R-MTR-020). */
  readonly hindiSplit: number;
}

/** A floor of 1 for each licence until WP-ENG-09 learns the costs. */
export const PROVISIONAL_METRE_COSTS: MetreCosts = {
  finalShort: 1,
  finalShortOpen: 1,
  caesuraShort: 1,
  hindiSplit: 1,
};

/** The improved profile's forms of a metre (R-MTR-001..004). */
export type ImprovedForm = "as-written" | "final-short" | "caesura-short" | "both";

/** The forms with the extra final short (R-MTR-002). */
export const endsShort = (f: ImprovedForm): boolean => f === "final-short" || f === "both";

export interface ImprovedCatalogue {
  /** Metres in search order, the last tie-break (R-MTR-050). */
  readonly metres: readonly CatalogueMetre[];
  readonly patterns: readonly Pattern[];
  readonly forms: readonly { readonly metre: number; readonly form: ImprovedForm }[];
  readonly compiled: Catalogue;
  /** `licence.final_short_open`, which depends on the line's last word. */
  readonly finalShortOpen: number;
}

/**
 * A lattice whose edges say whether their last syllable, left over as the
 * extra final short, is an open vowel (R-MTR-002). Only the last word's do.
 */
export type FinalLattice = readonly (readonly (Edge & { readonly openFinal?: boolean })[])[];

/** The lattice for a form with the extra final short: an open vowel there costs more. */
export function finalShortLattice(lattice: FinalLattice, cost: number): Lattice {
  const last = lattice.length - 1;
  if (!lattice[last]?.some((e) => e.openFinal)) return lattice;
  return lattice.map((col, i) =>
    i < last ? col : col.map((e) => (e.openFinal ? { ...e, cost: e.cost + cost } : e)),
  );
}

/** A metre the line fits, by its cheapest form and path. */
export interface MetreMatch {
  readonly metre: CatalogueMetre;
  readonly form: ImprovedForm;
  /** Path cost plus the form's licence cost. */
  readonly cost: number;
  /** Index of the chosen edge for each word. */
  readonly path: readonly number[];
}

/**
 * A catalogue pattern as tokens: `=` and `-`, and `(=)`, a long that may be
 * two shorts (`L`, R-MTR-020); `/` between feet, `+` at the caesura.
 */
export function patternTokens(pattern: string): { tokens: Token[]; caesura: number | undefined } {
  // `L` is only ever written `(=)`, and these metres have no caesura.
  if (pattern.includes("L")) throw new Error(`catalogue: pattern ${pattern}: L`);
  if (pattern.includes("(=)") && pattern.includes("+"))
    throw new Error(`catalogue: pattern ${pattern}: a caesura with substitutable longs`);
  const plain = pattern.replaceAll("/", "").replaceAll("(=)", "L");
  const at = plain.indexOf("+");
  const ts = Array.from(plain.replace("+", ""), (c) => {
    if (c !== "=" && c !== "-" && c !== "L") throw new Error(`catalogue: pattern ${pattern}: ${c}`);
    return c as Token;
  });
  return { tokens: ts, caesura: at >= 0 ? at : undefined };
}

/**
 * The improved profile's metres in search order (R-MTR-050): common before
 * rare, then regular, rubai, Hindi and zamzama, then legacy's order, with the
 * metres legacy lacks after its own.
 */
export function improvedOrder(artefact: CatalogueArtefact): CatalogueMetre[] {
  const key = (m: CatalogueMetre): number =>
    (METRE_FREQUENCIES.indexOf(m.frequency) * METRE_GROUPS.length + METRE_GROUPS.indexOf(m.group)) *
      100_000 +
    (m.legacyIndex ?? 99_999);
  return currentMetres(artefact).sort((a, b) => key(a) - key(b));
}

/** Expands every current metre into the forms its entry allows (R-MTR-001..004, R-MTR-020). */
export function improvedCatalogue(
  artefact: CatalogueArtefact,
  costs: MetreCosts = PROVISIONAL_METRE_COSTS,
): ImprovedCatalogue {
  const metres = improvedOrder(artefact);
  const patterns: Pattern[] = [];
  const forms: { metre: number; form: ImprovedForm }[] = [];
  metres.forEach((m, metre) => {
    const { tokens: ts, caesura } = patternTokens(m.pattern);
    const split = ts.includes("L") ? { splitCost: costs.hindiSplit } : {};
    const add = (form: ImprovedForm, t: Token[], caesuras: number[], cost: number): void => {
      patterns.push({ tokens: t, caesuras, cost, ...split });
      forms.push({ metre, form });
    };
    const final = m.variants.includes("final_short");
    const at = caesura === undefined ? [] : [caesura];
    add("as-written", ts, at, 0);
    if (final) add("final-short", [...ts, "-"], at, costs.finalShort);
    if (caesura !== undefined && m.variants.includes("caesura_short")) {
      const cut: Token[] = [...ts.slice(0, caesura), "-", ...ts.slice(caesura)];
      add("caesura-short", cut, [caesura + 1], costs.caesuraShort);
      if (final) add("both", [...cut, "-"], [caesura + 1], costs.finalShort + costs.caesuraShort);
    }
  });
  return {
    metres,
    patterns,
    forms,
    compiled: compile(patterns),
    finalShortOpen: costs.finalShortOpen,
  };
}

/**
 * The metres an improved lattice fits. For each metre, the cheapest of its
 * forms: lowest cost, then the earlier path (comparePaths, R-RNK-050), then
 * the earlier form. Ordered by cost, then search order.
 */
export function matchImproved(
  cat: ImprovedCatalogue,
  lattice: FinalLattice,
  counters?: Counters,
): MetreMatch[] {
  const best = new Map<number, MetreMatch>();
  // The same edges in the same places, so membership and paths stay as matched.
  const ending = finalShortLattice(lattice, cat.finalShortOpen);
  for (const p of matchAll(lattice, cat.compiled, counters)) {
    const f = cat.forms[p];
    const m = f && cheapestPath(endsShort(f.form) ? ending : lattice, cat.patterns, p);
    const metre = f && cat.metres[f.metre];
    if (!f || !m || !metre) continue;
    const prev = best.get(f.metre);
    // Patterns are numbered form by form, so on a full tie the earlier wins.
    if (prev && comparePaths(prev.cost, prev.path, m.cost, m.path) <= 0) continue;
    best.set(f.metre, { metre, form: f.form, cost: m.cost, path: m.path });
  }
  return [...best.entries()]
    .sort(([a, x], [b, y]) => x.cost - y.cost || a - b)
    .map(([, match]) => match);
}
