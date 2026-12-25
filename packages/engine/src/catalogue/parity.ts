// SPDX-License-Identifier: GPL-2.0-only
// The parity profile's matcher (WP-ENG-05): legacy's metres as kernel
// patterns, matched in one pass over the parity lattice.
//
// Legacy tries four forms of every metre (codeTree.cs:269–272, :527–530):
// as written, with an extra final short, with a short at the caesura, and
// both (R-MTR-001..004). Each form becomes a kernel pattern; a metre
// matches when any of its patterns does. Legacy checks each word against
// any of the four forms as it goes (traverse, isMatch), and the whole line
// against any one form at the end (checkCodeLength). Three details follow:
//
// - The extra final short is filled only by `-`: isMatch requires a word
//   that ends there to end in `-` (:617–624, :670–677), so an `x` is not
//   taken. It becomes the strict short `S` (R-MTR-002).
// - Except in a metre with a caesura: there the last word may pass isMatch
//   by the caesura-short form, which ends a syllable later, while the line
//   passes checkCodeLength by the final-short form, where `x` fills the
//   extra short. So a final `x` fits when the last word also fits the
//   caesura-short form: where the two forms differ inside the last word,
//   only `x` fits both (token `X`). One pattern per possible start of the
//   last word, which a word boundary fixes (form "final-short-flexible";
//   R-MTR-003).
// - The caesura check is legacy's partial one (:537–557): only a word of two
//   or more syllables ending one syllable after the caesura is rejected,
//   unless it ends in `-`. It applies to every form (R-MTR-010).

import { type Catalogue, compile } from "../kernel/compile.ts";
import { type Counters, matchAll } from "../kernel/match.ts";
import { matchHindiParity } from "./hindi.ts";
import type { Edge, Lattice, Pattern, Token } from "../kernel/model.ts";
import { cheapestPath } from "../kernel/paths.ts";
import { parityLattice } from "../lattice/build.ts";
import { crossWordParity, type LegacyWord } from "../lattice/legacy.ts";
import { type CatalogueArtefact, type CatalogueMetre, patternFeet } from "./artefact.ts";

/** Which of legacy's four forms of a metre a pattern is (R-MTR-001..004). */
export type PatternForm =
  | "as-written"
  | "final-short"
  | "caesura-short"
  | "both"
  | "final-short-flexible";

export interface ParityCatalogue {
  readonly metres: readonly CatalogueMetre[];
  /** Kernel patterns, and for each the metre (index into `metres`) and form. */
  readonly patterns: readonly Pattern[];
  readonly forms: readonly { readonly metre: number; readonly form: PatternForm }[];
  readonly compiled: Catalogue;
}

/**
 * Legacy's search order (R-MTR-050, codeTree.cs:70–86): regular metres in
 * use, then those not in use, then the rubai metres; by legacy index within
 * each. Hindi and zamzama come after all of them.
 */
export function searchRank(m: CatalogueMetre): number {
  const block = m.group === "regular" ? (m.usage === 1 ? 0 : 1) : m.group === "rubai" ? 2 : 3;
  return block * 100_000 + (m.legacyIndex ?? 0);
}

/**
 * The metres legacy has, as legacy has them: without those added since, with
 * its own pattern and the feet that spell it where the catalogue corrects it
 * (R-MTR-060), and classed by its usage flag (R-MTR-050).
 */
const legacyMetres = (a: CatalogueArtefact): CatalogueMetre[] => {
  const patterns = new Map(a.feet.map((f) => [f.id, f.pattern]));
  // Two feet can share a pattern: the metre's own feet are tried first. The
  // artefact's validation holds that each foot of legacy's pattern has a name.
  const spell = (m: CatalogueMetre, legacy: string): string[] =>
    patternFeet(legacy).map(
      (p) => [...m.feet, ...patterns.keys()].find((id) => patterns.get(id) === p) ?? "",
    );
  return a.metres
    .filter((m) => m.legacyIndex !== null)
    .map((m) => ({
      ...m,
      pattern: m.legacyPattern ?? m.pattern,
      // Hindi and zamzama feet are not laid over syllables (R-MTR-020).
      feet:
        m.legacyPattern !== null && (m.group === "regular" || m.group === "rubai")
          ? spell(m, m.legacyPattern)
          : m.feet,
      frequency: m.usage === 0 ? "rare" : "common",
    }));
};

/** Tokens of a regular or rubai pattern, and its caesura as a syllable count. */
function parse(pattern: string): { tokens: Token[]; caesura: number | undefined } {
  const plain = pattern.replaceAll("/", "");
  const at = plain.indexOf("+");
  const tokens = Array.from(plain.replace("+", ""), (c) => {
    if (c !== "=" && c !== "-") throw new Error(`catalogue: pattern ${pattern}: ${c}`);
    return c as Token;
  });
  return { tokens, caesura: at >= 0 ? at : undefined };
}

/**
 * Expands the regular and rubai metres into legacy's four forms. Hindi and
 * zamzama metres (R-MTR-020) have no patterns: their machines run on the
 * lattice (hindi.ts).
 */
export function parityCatalogue(artefact: CatalogueArtefact): ParityCatalogue {
  const metres = legacyMetres(artefact).sort((a, b) => searchRank(a) - searchRank(b));
  const patterns: Pattern[] = [];
  const forms: { metre: number; form: PatternForm }[] = [];
  metres.forEach((m, metre) => {
    if (m.group !== "regular" && m.group !== "rubai") return;
    const { tokens, caesura } = parse(m.pattern);
    const legacyCaesuras = caesura === undefined ? [] : [caesura];
    const add = (form: PatternForm, ts: Token[], caesuras: number[] = []): void => {
      patterns.push({ tokens: ts, caesuras, legacyCaesuras });
      forms.push({ metre, form });
    };
    add("as-written", tokens);
    add("final-short", [...tokens, "S"]);
    if (caesura !== undefined) {
      const atCaesura: Token[] = [...tokens.slice(0, caesura), "-", ...tokens.slice(caesura)];
      add("caesura-short", atCaesura);
      add("both", [...atCaesura, "S"]);
      // The last word starts at `start`; a word boundary there is the
      // kernel's caesura (parity lattices are all plain). Before it the line
      // follows the final-short form; from it on, both forms.
      const finalShort: Token[] = [...tokens, "-"];
      for (let start = 0; start < finalShort.length; start++) {
        const ts = finalShort.map((t, k): Token => {
          if (k < start) return t;
          return t === atCaesura[k] ? t : "X";
        });
        add("final-short-flexible", ts, start > 0 ? [start] : []);
      }
    }
  });
  return { metres, patterns, forms, compiled: compile(patterns) };
}

/** A metre a parity lattice fits, with the form and path that show it. */
export interface ParityMatch {
  readonly metre: CatalogueMetre;
  /** The first of the metre's forms that matched; "hindi" for the machines. */
  readonly form: PatternForm | "hindi";
  /**
   * Index of the chosen edge for each word, in the lattice as given: the
   * cheapest path of that form (all costs are 0, so the earliest, R-RNK-001).
   * Null for Hindi and zamzama, whose machines count paths (R-MTR-020).
   */
  readonly path: readonly number[] | null;
}

/**
 * The metres a parity lattice fits, in legacy's search order: the fixed
 * metres, then Hindi and zamzama (R-MTR-020), each once. Legacy lists
 * results per path, so its Hindi metres come in path order; a set of
 * metres does not keep that order. For the fixed metres legacy
 * drops a path whose first reading is empty: isMatch fails when nothing has
 * been read yet (codeTree.cs:534), so those edges are removed first
 * (R-MTR-001). The Hindi machines read every path (getCode,
 * codeTree.cs:784).
 */
export function matchParityPaths(
  cat: ParityCatalogue,
  lattice: Lattice,
  counters?: Counters,
): ParityMatch[] {
  const [first, ...rest] = lattice;
  if (!first) return [];
  const kept = first.flatMap((e, i) => (e.weights.length > 0 ? [i] : []));
  const trimmed = [kept.map((i) => first[i] as Edge), ...rest];
  // Per metre, its first matched form (forms are numbered as-written first).
  const byMetre = new Map<number, number>();
  for (const p of matchAll(trimmed, cat.compiled, counters)) {
    const f = cat.forms[p];
    if (f && (byMetre.get(f.metre) ?? Infinity) > p) byMetre.set(f.metre, p);
  }
  const found = new Map<number, ParityMatch>();
  for (const [metre, p] of byMetre) {
    const m = cat.metres[metre];
    const f = cat.forms[p];
    if (!m || !f) continue;
    const best = cheapestPath(trimmed, cat.patterns, p);
    const path = best ? best.path.map((e, w) => (w === 0 ? (kept[e] ?? e) : e)) : null;
    found.set(metre, { metre: m, form: f.form, path });
  }
  const hindi = matchHindiParity(lattice);
  cat.metres.forEach((m, i) => {
    if (hindi.has(m.legacyIndex ?? -1) && (m.group === "hindi" || m.group === "zamzama"))
      found.set(i, { metre: m, form: "hindi", path: null });
  });
  return [...found.entries()].sort(([a], [b]) => a - b).map(([, m]) => m);
}

/** The metres a parity lattice fits (matchParityPaths), metres only. */
export function matchParity(
  cat: ParityCatalogue,
  lattice: Lattice,
  counters?: Counters,
): CatalogueMetre[] {
  return matchParityPaths(cat, lattice, counters).map((m) => m.metre);
}

/** Cross-word rules, lattice and matcher in one step (parity profile). */
export function scanParity(
  cat: ParityCatalogue,
  line: readonly LegacyWord[],
  counters?: Counters,
): CatalogueMetre[] {
  return matchParity(cat, parityLattice(crossWordParity(line)), counters);
}
