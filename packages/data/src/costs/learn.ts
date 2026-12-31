// SPDX-License-Identifier: GPL-2.0-only
// Cost learning (WP-ENG-09, #33; §6 "Stage 6"; R-RNK-010, R-RNK-030;
// ADR-008). Hard expectation–maximisation by self-training: each poem's
// dominant metre, found with the floor costs, stands in for a label; every
// iteration takes each training line's cheapest path in that metre under
// the current costs, counts how often each licence was used where it could
// have been, and sets the licence's cost from those counts.
//
// The protocol's conditions (§6 "Learning protocol", evaluation protocol
// §2.3): only poems with a clear dominant metre; only lines whose words are
// all in the lexicon (derivation and the split off); only lines that fit the
// poem's metre; islah costs are not touched; every cost has a floor and a
// ceiling. Self-trained metres train costs but are never test truth (C-08).

import {
  type Costs,
  type Engine,
  type EngineConfig,
  METRE_FREQUENCIES,
  type MetreFrequency,
} from "@zihaf/engine";
import {
  type CatalogueMetre,
  COST_CEILING,
  FLOOR_COSTS,
  type ImprovedTrace,
  type Licence,
} from "@zihaf/engine/internal";

export interface Poem {
  readonly id: string;
  readonly lines: readonly string[];
}

export interface LearnOptions {
  /** A poem needs this many checked lines to have a dominant metre. */
  readonly minLines: number;
  /** Share of a poem's checked lines its dominant metre must fit. */
  readonly minShare: number;
  readonly maxIterations: number;
}

export const LEARN_DEFAULTS: LearnOptions = { minLines: 5, minShare: 0.6, maxIterations: 20 };

/**
 * The choices a cost is learned from: the fields of Costs.licence but
 * `izafatImplied`, and of Costs.metre but `finalShortOpen`.
 */
export type Choice = Licence | "finalShort" | "caesuraShort" | "hindiSplit";
export const CHOICES: readonly Choice[] = [
  "izafatLong",
  "atafLong",
  "alifWasl",
  "finalShort",
  "caesuraShort",
  "hindiSplit",
];

/** How often a choice was taken, out of the places it could have been. */
export interface Count {
  readonly uses: number;
  readonly chances: number;
}

export interface TrainingLine {
  readonly poem: string;
  readonly text: string;
  /** The poem's dominant metre. */
  readonly metre: string;
}

export interface Selection {
  readonly poems: number;
  /** Poems with a clear dominant metre. */
  readonly clearPoems: number;
  readonly lines: number;
  /** Lines checked with lexicon readings only. */
  readonly checked: number;
  readonly training: readonly TrainingLine[];
  /** Training lines by the frequency class of their metre. */
  readonly byClass: Readonly<Record<MetreFrequency, number>>;
}

export interface Learned {
  readonly costs: Costs;
  readonly counts: Readonly<Record<Choice, Count>>;
  readonly iterations: number;
  readonly converged: boolean;
  /** Training lines whose metre no longer fits under the learned costs; 0 expected. */
  readonly lost: number;
}

/** Only what the lexicon reads: the protocol's "words all in the lexicon". */
const LEXICON_ONLY: Partial<EngineConfig> = {
  profile: "improved",
  lookupDerived: false,
  lookupCompound: false,
  // A cost is learned from what the text says, not from an izafat supplied (R-CRW-012).
  impliedIzafat: false,
};

/**
 * The training lines: in each poem with at least `minLines` checked lines,
 * the metre that most of them fit (ties to the earlier in search order),
 * if it fits at least `minShare` of them; of its lines, those it fits at
 * the lowest cost of any metre. Found with the floor costs.
 */
export function selectTraining(
  engine: Engine,
  poems: readonly Poem[],
  options: LearnOptions = LEARN_DEFAULTS,
): Selection {
  const config = { ...LEXICON_ONLY, costs: FLOOR_COSTS };
  const training: TrainingLine[] = [];
  const byClass = Object.fromEntries(METRE_FREQUENCIES.map((c) => [c, 0])) as Record<
    MetreFrequency,
    number
  >;
  let lines = 0;
  let checked = 0;
  let clearPoems = 0;
  for (const poem of poems) {
    const traces = poem.lines.map((text) => ({ text, t: engine.traceImproved(text, config) }));
    lines += traces.length;
    const fit = traces.filter((x) => x.t !== undefined && x.t.matches.length > 0);
    const done = traces.filter((x) => x.t !== undefined);
    checked += done.length;
    if (done.length < options.minLines) continue;
    const votes = new Map<string, { n: number; order: number; metre: CatalogueMetre }>();
    for (const { t } of fit)
      t?.matches.forEach((m) => {
        const v = votes.get(m.metre.id);
        const order = t.catalogue.metres.indexOf(m.metre);
        votes.set(m.metre.id, { n: (v?.n ?? 0) + 1, order, metre: m.metre });
      });
    const top = [...votes.values()].sort((a, b) => b.n - a.n || a.order - b.order)[0];
    if (!top || top.n < options.minShare * done.length) continue;
    clearPoems++;
    for (const { text, t } of fit) {
      const best = t?.matches[0]?.cost;
      const own = t?.matches.find((m) => m.metre.id === top.metre.id);
      if (own === undefined || best === undefined || own.cost > best) continue;
      training.push({ poem: poem.id, text, metre: top.metre.id });
      byClass[top.metre.frequency]++;
    }
  }
  return { poems: poems.length, clearPoems, lines, checked, training, byClass };
}

const FORM_FINAL = new Set(["final-short", "both"]);
const FORM_CAESURA = new Set(["caesura-short", "both"]);

/** The choices on one line's path in its metre, or undefined if the metre does not fit. */
export function countLine(
  t: ImprovedTrace,
  metre: string,
  costs: Costs,
): Map<Choice, Count> | undefined {
  const m = t.matches.find((x) => x.metre.id === metre);
  if (!m) return undefined;
  const out = new Map<Choice, Count>();
  const add = (c: Choice, uses: number, chances: number): void => {
    const was = out.get(c) ?? { uses: 0, chances: 0 };
    out.set(c, { uses: was.uses + uses, chances: was.chances + chances });
  };
  let edgeCost = 0;
  m.path.forEach((ei, i) => {
    const column = t.lattice[i] ?? [];
    const e = column[ei];
    if (!e) throw new Error(`cost learning: no edge ${ei} at word ${i}`);
    edgeCost += e.cost;
    // A licence could have been used here if the column offers it from the
    // state the path was in.
    const offered = new Set(
      column.filter((x) => x.from === e.from && x.licence).map((x) => x.licence?.kind),
    );
    for (const k of offered) if (k) add(k, e.licence?.kind === k && e.licence.used ? 1 : 0, 1);
  });
  const variants = m.metre.variants;
  let formCost = 0;
  if (variants.includes("final_short")) {
    const used = FORM_FINAL.has(m.form);
    add("finalShort", used ? 1 : 0, 1);
    if (used) formCost += costs.metre.finalShort;
    const last = t.lattice.at(-1)?.[m.path.at(-1) ?? -1];
    if (used && last?.openFinal) formCost += costs.metre.finalShortOpen;
  }
  if (m.metre.pattern.includes("+") && variants.includes("caesura_short")) {
    const used = FORM_CAESURA.has(m.form);
    add("caesuraShort", used ? 1 : 0, 1);
    if (used) formCost += costs.metre.caesuraShort;
  }
  const longs = m.metre.pattern.split("(=)").length - 1;
  if (longs > 0) {
    // The matcher's cost is the edges', the form's and the splits'.
    const splits = (m.cost - m.prior - edgeCost - formCost) / costs.metre.hindiSplit;
    if (!Number.isInteger(splits) || splits < 0 || splits > longs)
      throw new Error(`cost learning: ${metre}: ${splits} splits of ${longs}`);
    add("hindiSplit", splits, longs);
  }
  return out;
}

/**
 * A choice's cost: the log-odds of not taking it, in bits, rounded, with
 * add-one smoothing, between the floor (1) and the ceiling. The free
 * alternative costs 0, so only the odds matter for ranking.
 */
export const costOf = ({ uses, chances }: Count): number =>
  Math.min(COST_CEILING, Math.max(1, Math.round(Math.log2((chances - uses + 1) / (uses + 1)))));

/**
 * The metre prior per frequency class: per metre, the class's training
 * lines over its metres (add-one), in bits below the best class, rounded,
 * between 0 and the ceiling. A class with no metres costs 0.
 */
export function metrePrior(
  byClass: Readonly<Record<MetreFrequency, number>>,
  metres: readonly CatalogueMetre[],
): Record<MetreFrequency, number> {
  const rate = (c: MetreFrequency): number | undefined => {
    const n = metres.filter((m) => m.frequency === c).length;
    return n === 0 ? undefined : (byClass[c] + 1) / n;
  };
  const rates = METRE_FREQUENCIES.map(rate);
  const top = Math.max(...rates.map((r) => r ?? 0));
  return Object.fromEntries(
    METRE_FREQUENCIES.map((c, i) => {
      const r = rates[i];
      return [c, r === undefined ? 0 : Math.min(COST_CEILING, Math.round(Math.log2(top / r)))];
    }),
  ) as Record<MetreFrequency, number>;
}

const zero = (): Record<Choice, Count> =>
  Object.fromEntries(CHOICES.map((c) => [c, { uses: 0, chances: 0 }])) as Record<Choice, Count>;

/** Learns licence and metre-form costs and the metre prior from `selection`. */
export function learnCosts(
  engine: Engine,
  selection: Selection,
  metres: readonly CatalogueMetre[],
  options: LearnOptions = LEARN_DEFAULTS,
): Learned {
  let costs: Costs = { ...FLOOR_COSTS, metrePrior: metrePrior(selection.byClass, metres) };
  let counts = zero();
  let lost = 0;
  for (let it = 1; it <= options.maxIterations; it++) {
    counts = zero();
    lost = 0;
    for (const line of selection.training) {
      const t = engine.traceImproved(line.text, { ...LEXICON_ONLY, costs });
      const c = t && countLine(t, line.metre, costs);
      if (!c) {
        lost++;
        continue;
      }
      for (const [k, v] of c)
        counts[k] = { uses: counts[k].uses + v.uses, chances: counts[k].chances + v.chances };
    }
    const learned = (k: Choice): number => (counts[k].chances === 0 ? 1 : costOf(counts[k]));
    const next: Costs = {
      ...costs,
      licence: {
        izafatLong: learned("izafatLong"),
        atafLong: learned("atafLong"),
        alifWasl: learned("alifWasl"),
        // Not learned yet: the floor (#33).
        izafatImplied: costs.licence.izafatImplied,
      },
      metre: {
        finalShort: learned("finalShort"),
        // Not learned yet: the floor (#33).
        finalShortOpen: costs.metre.finalShortOpen,
        caesuraShort: learned("caesuraShort"),
        hindiSplit: learned("hindiSplit"),
      },
    };
    if (JSON.stringify(next) === JSON.stringify(costs))
      return { costs, counts, iterations: it, converged: true, lost };
    costs = next;
  }
  return { costs, counts, iterations: options.maxIterations, converged: false, lost };
}
