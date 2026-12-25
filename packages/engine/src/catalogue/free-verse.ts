// SPDX-License-Identifier: GPL-2.0-only
// R-POEM-030 (ADR-035): free verse, azad nazm. Its lines repeat one foot any
// number of times, so no metre of the catalogue has their length. The feet
// and the shortened forms they may open or close a line with come from the
// catalogue's own metres; nothing here names a foot.
//
// A line's lattice is matched against a small automaton per foot. A foot may
// begin at the end of one line and end at the beginning of the next
// (Pritchett and Khaliq), so the lines of a poem are laid out together.

import {
  type CatalogueArtefact,
  type CatalogueFoot,
  currentMetres,
  type MetreGroup,
  patternFeet,
} from "./artefact.ts";
import type { FinalLattice, MetreCosts } from "./improved.ts";

/** A form of the foot: the one repeated, or one that only opens or closes a line. */
export interface FootForm {
  readonly place: "first" | "inner" | "last";
  readonly foot: CatalogueFoot;
}

/** A foot free verse may repeat, with its forms. */
export interface FreeFoot {
  readonly foot: CatalogueFoot;
  readonly group: MetreGroup;
  readonly forms: readonly FootForm[];
  /** A line may end in an extra short (R-MTR-002). */
  readonly finalShort: boolean;
}

/**
 * The feet of metres that repeat one inner foot: at least two inner feet, all
 * the same, or a metre of that foot alone. The metres' own first and last
 * feet are its other forms. The rubai is a fixed form and gives none.
 */
export function freeFeet(
  artefact: CatalogueArtefact,
  groups: readonly MetreGroup[],
): readonly FreeFoot[] {
  const feetById = new Map(artefact.feet.map((f) => [f.id, f]));
  const found = new Map<
    string,
    { foot: CatalogueFoot; group: MetreGroup; forms: Map<string, FootForm>; finalShort: boolean }
  >();
  for (const m of currentMetres(artefact)) {
    if (m.group === "rubai" || !groups.includes(m.group)) continue;
    const patterns = patternFeet(m.pattern);
    const inner = patterns.slice(1, -1);
    const [repeated] = inner;
    const one = patterns.every((p) => p === repeated);
    if (repeated === undefined || inner.some((p) => p !== repeated)) continue;
    if (inner.length < 2 && !one) continue;
    const at = (k: number): CatalogueFoot | undefined => feetById.get(m.feet[k] ?? "");
    const foot = at(1);
    const first = at(0);
    const last = at(m.feet.length - 1);
    if (!foot || !first || !last) continue;
    const key = `${m.group} ${repeated}`;
    const f = found.get(key) ?? { foot, group: m.group, forms: new Map(), finalShort: false };
    found.set(key, f);
    const add = (place: FootForm["place"], x: CatalogueFoot): void => {
      // The repeated foot may stand anywhere, so it is not a first or last form too.
      const k = place === "inner" || x.pattern === repeated ? "inner" : `${place} ${x.pattern}`;
      if (!f.forms.has(k)) f.forms.set(k, { place: k === "inner" ? "inner" : place, foot: x });
    };
    add("inner", foot);
    add("first", first);
    add("last", last);
    f.finalShort ||= m.variants.includes("final_short");
  }
  const order = { first: 0, inner: 1, last: 2 };
  return [...found.values()].map((f) => ({
    ...f,
    forms: [...f.forms.values()].sort((a, b) => order[a.place] - order[b.place]),
  }));
}

/** A step of the automaton: the state reached, what it costs, and the syllable as read. */
interface Step {
  readonly to: number;
  readonly cost: number;
  /** On an extra final short: what it costs more as an open vowel (R-MTR-002). */
  readonly open?: number;
  readonly read: "=" | "-";
  /** The syllable opens this form. */
  readonly opens: number | null;
}

/**
 * States: before each token of each form, halfway through a `(=)` read as two
 * shorts, after each form, and after an extra final short. A line may start
 * before any form.
 */
interface Automaton {
  readonly size: number;
  readonly steps: readonly (readonly Step[])[];
  readonly starts: readonly number[];
  /** The feet are whole here. */
  readonly whole: readonly boolean[];
  /** Inside a foot, between two tokens: where a line may break it. */
  readonly inside: readonly boolean[];
  /** The form a state is in. */
  readonly form: readonly number[];
}

function automaton(f: FreeFoot, costs: MetreCosts): Automaton {
  const steps: Step[][] = [];
  const whole: boolean[] = [];
  const inside: boolean[] = [];
  const form: number[] = [];
  const state = (at: number, kind: "whole" | "inside" | "other"): number => {
    steps.push([]);
    whole.push(kind === "whole");
    inside.push(kind === "inside");
    form.push(at);
    return steps.length - 1;
  };
  const from = (s: number): Step[] => steps[s] ?? [];
  const starts: number[] = [];
  const ends: number[] = [];
  f.forms.forEach(({ foot }, k) => {
    const tokens = foot.pattern.match(/\(=\)|[=-]/g) ?? [];
    const before = tokens.map((_, i) => state(k, i === 0 ? "other" : "inside"));
    const end = state(k, "whole");
    tokens.forEach((t, i) => {
      const at = from(before[i] ?? end);
      const to = before[i + 1] ?? end;
      const opens = i === 0 ? k : null;
      if (t === "-") at.push({ to, cost: 0, read: "-", opens });
      else at.push({ to, cost: 0, read: "=", opens });
      if (t === "(=)") {
        const half = state(k, "other");
        at.push({ to: half, cost: costs.hindiSplit, read: "-", opens });
        from(half).push({ to, cost: 0, read: "-", opens: null });
      }
    });
    starts.push(before[0] ?? end);
    ends.push(end);
  });
  f.forms.forEach(({ place }, k) => {
    const end = from(ends[k] ?? 0);
    if (place !== "last")
      f.forms.forEach((next, j) => {
        if (next.place !== "first") end.push(...from(starts[j] ?? 0));
      });
    if (f.finalShort)
      end.push({
        to: state(k, "whole"),
        cost: costs.finalShort,
        open: costs.finalShortOpen,
        read: "-",
        opens: null,
      });
  });
  return { size: steps.length, steps, starts, whole, inside, form };
}

/** How the cheapest way into a state was reached. */
interface Trail {
  readonly before: Trail | null;
  readonly cost: number;
  readonly state: number;
  /** The edge taken for the word, on the trail's last syllable of it. */
  readonly edge: number | null;
  readonly step: Step | null;
}

/** The cheapest trail to each state over the line, from `starts`; only plain boundaries end it. */
function lay(
  lattice: FinalLattice,
  a: Automaton,
  starts: readonly number[],
): (Trail | undefined)[] {
  let now: (Trail | undefined)[] = [];
  for (const s of starts) now[s] = { before: null, cost: 0, state: s, edge: null, step: null };
  for (const column of lattice) {
    const next: (Trail | undefined)[] = [];
    const word = (e: FinalLattice[number][number], edge: number): void => {
      for (let s = 0; s < a.size; s++) {
        const t = now[e.from * a.size + s];
        if (!t) continue;
        let live: (Trail | undefined)[] = [];
        live[s] = { ...t, cost: t.cost + e.cost };
        for (const w of e.weights) {
          const on: (Trail | undefined)[] = [];
          for (const x of live)
            for (const step of x ? (a.steps[x.state] ?? []) : []) {
              if (!x || (w !== "x" && w !== step.read)) continue;
              const cost = x.cost + step.cost + (e.openFinal ? (step.open ?? 0) : 0);
              if (cost < (on[step.to]?.cost ?? Number.POSITIVE_INFINITY))
                on[step.to] = { before: x, cost, state: step.to, edge: null, step };
            }
          live = on;
        }
        for (const x of live) {
          if (!x) continue;
          const k = e.to * a.size + x.state;
          if (x.cost < (next[k]?.cost ?? Number.POSITIVE_INFINITY))
            next[k] = { before: x, cost: x.cost, state: x.state, edge, step: null };
        }
      }
    };
    column.forEach(word);
    now = next;
  }
  return now.slice(0, Math.min(now.length, a.size));
}

/** A foot over a line's syllables: `first` to `last`; a foot the line breaks has only its part here. */
export interface LaidFoot {
  readonly form: FootForm;
  readonly first: number;
  readonly last: number;
}

/** A line of free verse. */
export interface FreeMatch {
  readonly cost: number;
  /** Index of the chosen edge for each word. */
  readonly path: readonly number[];
  /** Each syllable as the foot reads it. */
  readonly read: string;
  readonly feet: readonly LaidFoot[];
  /** It begins by finishing the foot the line before left. */
  readonly startsInFoot: boolean;
  /** Its last foot is finished on the next line. */
  readonly endsInFoot: boolean;
}

function matchOf(t: Trail, f: FreeFoot, a: Automaton): FreeMatch {
  const trail: Trail[] = [];
  for (let x: Trail | null = t; x; x = x.before) trail.push(x);
  trail.reverse();
  const begun = trail[0]?.state ?? 0;
  const startsInFoot = a.inside[begun] ?? false;
  const path: number[] = [];
  const opened: { form: number; first: number }[] = startsInFoot
    ? [{ form: a.form[begun] ?? 0, first: 0 }]
    : [];
  let read = "";
  for (const { edge, step } of trail) {
    if (edge !== null) path.push(edge);
    if (!step) continue;
    if (step.opens !== null) opened.push({ form: step.opens, first: read.length });
    read += step.read;
  }
  const feet = opened.flatMap((o, i): LaidFoot[] => {
    const form = f.forms[o.form];
    return form ? [{ form, first: o.first, last: (opened[i + 1]?.first ?? read.length) - 1 }] : [];
  });
  return { cost: t.cost, path, read, feet, startsInFoot, endsInFoot: a.inside[t.state] ?? false };
}

/**
 * What a foot broken over two lines costs, so that of two ways to read them
 * the one in whole feet is taken. The floor of every licence (R-RNK-010).
 */
const BROKEN_FOOT = 1;

/** How well a foot fits the poem so far. */
interface Score {
  /** Lines that count and miss the foot, then the others that miss it. */
  readonly misses: number;
  readonly others: number;
  readonly cost: number;
}

/** A way to lay the foot over the poem so far. */
interface Layout extends Score {
  readonly before: Layout | null;
  /** The line's trail, or null when it does not fit. */
  readonly line: Trail | null;
}

const better = (a: Score, b: Score | undefined): boolean =>
  !b || (a.misses - b.misses || a.others - b.others || a.cost - b.cost) < 0;

/** The key of a layout that ends in whole feet; one that does not has its state inside the foot. */
const WHOLE = -1;

/**
 * What the cheapest trail to each state costs over the line, as `lay` finds
 * it, from every start at once: `starts` has what each state costs already.
 * Undefined when no state can be reached.
 */
function layCosts(
  lattice: FinalLattice,
  a: Automaton,
  starts: Float64Array,
): Float64Array | undefined {
  const { size } = a;
  let now = starts;
  let live = new Float64Array(size);
  let on = new Float64Array(size);
  for (const column of lattice) {
    let ends = 1;
    for (const e of column) if (e.to >= ends) ends = e.to + 1;
    const next = new Float64Array(ends * size).fill(Number.POSITIVE_INFINITY);
    let any = false;
    for (const e of column) {
      const base = e.from * size;
      if (base >= now.length) continue;
      for (let s = 0; s < size; s++) live[s] = (now[base + s] as number) + e.cost;
      for (const w of e.weights) {
        on.fill(Number.POSITIVE_INFINITY);
        for (let s = 0; s < size; s++) {
          const x = live[s] as number;
          if (x === Number.POSITIVE_INFINITY) continue;
          for (const step of a.steps[s] ?? []) {
            if (w !== "x" && w !== step.read) continue;
            const cost = x + step.cost + (e.openFinal ? (step.open ?? 0) : 0);
            if (cost < (on[step.to] as number)) on[step.to] = cost;
          }
        }
        [live, on] = [on, live];
      }
      const to = e.to * size;
      for (let s = 0; s < size; s++)
        if ((live[s] as number) < (next[to + s] as number)) {
          next[to + s] = live[s] as number;
          any = true;
        }
    }
    if (!any) return undefined;
    now = next;
  }
  return now.subarray(0, size);
}

/**
 * The score of the best layout, as `layOut` finds it, without the trails.
 * Undefined as soon as the foot must miss more than `most` lines that count,
 * or do worse than `best` on lines missed: a miss is never taken back.
 */
function scoreOf(
  inputs: readonly FreeInput[],
  a: Automaton,
  most: number,
  best: Score | undefined,
): Score | undefined {
  let now = new Map<number, Score>([[WHOLE, { misses: 0, others: 0, cost: 0 }]]);
  for (const { lattice, counts } of inputs) {
    const next = new Map<number, Score>();
    const put = (k: number, l: Score): void => {
      if (better(l, next.get(k))) next.set(k, l);
    };
    // Layouts that miss as many lines differ only in cost, so one run takes them all.
    const runs: { misses: number; others: number; starts: Float64Array }[] = [];
    for (const [s, { misses, others, cost }] of now) {
      // A foot left open must be finished: only whole feet may precede a miss.
      if (s === WHOLE)
        put(WHOLE, {
          misses: misses + (lattice && counts ? 1 : 0),
          others: others + (lattice && !counts ? 1 : 0),
          cost,
        });
      if (!lattice) continue;
      let run = runs.find((r) => r.misses === misses && r.others === others);
      if (!run) {
        run = { misses, others, starts: new Float64Array(a.size).fill(Number.POSITIVE_INFINITY) };
        runs.push(run);
      }
      for (const start of s === WHOLE ? a.starts : [s]) run.starts[start] = cost;
    }
    for (const { misses, others, starts } of runs)
      layCosts(lattice ?? [], a, starts)?.forEach((cost, s) => {
        if (cost === Number.POSITIVE_INFINITY) return;
        if (a.whole[s]) put(WHOLE, { misses, others, cost });
        else if (a.inside[s]) put(s, { misses, others, cost: cost + BROKEN_FOOT });
      });
    now = next;
    let hope = false;
    for (const { misses, others } of now.values())
      hope ||= misses <= most && (!best || (misses - best.misses || others - best.others) <= 0);
    if (!hope) return undefined;
  }
  return now.get(WHOLE);
}

/** The layout with the fewest lines that miss the foot, those that count first, then the cheapest. */
function layOut(inputs: readonly FreeInput[], a: Automaton): Layout {
  // Keyed by the state inside a foot the line ended in, or WHOLE.
  let now = new Map<number, Layout>([
    [WHOLE, { before: null, misses: 0, others: 0, cost: 0, line: null }],
  ]);
  for (const { lattice, counts } of inputs) {
    const next = new Map<number, Layout>();
    const put = (k: number, l: Layout): void => {
      if (better(l, next.get(k))) next.set(k, l);
    };
    for (const [s, before] of now) {
      // A foot left open must be finished: only whole feet may precede a miss.
      if (s === WHOLE)
        put(WHOLE, {
          before,
          misses: before.misses + (lattice && counts ? 1 : 0),
          others: before.others + (lattice && !counts ? 1 : 0),
          cost: before.cost,
          line: null,
        });
      if (!lattice) continue;
      for (const t of lay(lattice, a, s === WHOLE ? a.starts : [s])) {
        if (!t) continue;
        const cost = before.cost + t.cost;
        if (a.whole[t.state]) put(WHOLE, { ...before, before, cost, line: t });
        else if (a.inside[t.state])
          put(t.state, { ...before, before, cost: cost + BROKEN_FOOT, line: t });
      }
    }
    now = next;
  }
  return now.get(WHOLE) as Layout;
}

/**
 * How many more lines must fit the foot than miss it, and than fit any
 * one metre. Set on Miraji's and Khalid's nazms against prose,
 * lines of mixed ghazals and whole classical poems (ADR-035).
 */
export const FREE_LEAD = 4;

/**
 * Fewest syllables of a line that counts for a foot: two of the shortest
 * feet. A word or two can be read in almost any foot, so short lines are
 * laid out but prove nothing. One that misses still counts against it.
 */
export const FREE_EVIDENCE = 6;

/** A line to lay out; a null lattice is a line that was not scanned. */
export interface FreeInput {
  readonly lattice: FinalLattice | null;
  /** The line is evidence: it was checked, and its text has not come before. */
  readonly counts: boolean;
}

/** Free verse: its foot and each line, null where the line does not fit or was not scanned. */
export interface FreeChoice {
  readonly foot: FreeFoot;
  /** Lines that count for the foot. */
  readonly fits: number;
  readonly lines: readonly (FreeMatch | null)[];
}

/**
 * The foot that the fewest lines that count miss, then the fewest others,
 * then the cheapest, then the earliest in
 * the catalogue; null unless `lead` more lines count for it than miss it.
 */
export function chooseFree(
  inputs: readonly FreeInput[],
  feet: readonly FreeFoot[],
  costs: MetreCosts,
  lead: number = FREE_LEAD,
): FreeChoice | null {
  const count = inputs.filter((l) => l.lattice && l.counts).length;
  if (count < lead) return null;
  // Of the lines that count, those that fit must lead those that miss.
  const most = (count - lead) / 2;
  let best: { foot: FreeFoot; a: Automaton; score: Score } | undefined;
  for (const foot of feet) {
    const a = automaton(foot, costs);
    const score = scoreOf(inputs, a, most, best?.score);
    if (score && better(score, best?.score)) best = { foot, a, score };
  }
  if (!best) return null;
  const { foot, a } = best;
  // Only the foot chosen needs its trails.
  const end = layOut(inputs, a);
  const lines: (FreeMatch | null)[] = [];
  for (let l: Layout = end; l.before; l = l.before)
    lines.push(l.line ? matchOf(l.line, foot, a) : null);
  lines.reverse();
  const counted = lines.filter((_, i) => inputs[i]?.lattice && inputs[i]?.counts);
  const misses = counted.filter((m) => m === null).length;
  const fits = counted.filter((m) => m !== null && m.read.length >= FREE_EVIDENCE).length;
  return fits - misses < lead ? null : { foot, fits, lines };
}
