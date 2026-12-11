// SPDX-License-Identifier: GPL-2.0-only
// Generated corpora (WP-QA-03; §11 "Generated corpora"). Tiling: words whose
// weights tile a metre's pattern exactly make an in-metre line, so the
// intended metre must be among the matches; this needs neither oracle nor
// expert and catches matcher and catalogue errors. Corruption: one word of a
// tiled line replaced by a word of another weight, or a word added or
// dropped, so the line is broken in its metre by construction and the broken
// word is known (islah, FR-ISL-01/04; over-acceptance, BM-ACC-07).
// Generators take a seeded random source, so every run builds the same sets.

import { VARIANTS, type Variant } from "../catalogue/model.ts";

/** A word and its one reading's weights (`=` long, `-` short, `x` either). */
export interface Word {
  readonly text: string;
  readonly weights: string;
}

/**
 * One accepted shape of a metre: segments split at the caesuras, in `=` and
 * `-`, with `S` for an extra short (R-MTR-002, R-MTR-003). A word boundary
 * falls between segments (R-MTR-010).
 */
export interface Form {
  readonly form: string;
  readonly segments: readonly string[];
}

/**
 * The forms of a metre: its pattern, and one form per catalogue variant it
 * lists, both when it lists both (R-MTR-004). Only metres of `=`, `-`, `/`
 * and `+` are tiled; the Hindi and zamzama metres, whose longs may split into
 * two shorts (R-MTR-020), wait for #30.
 */
export function formsOf(m: {
  readonly pattern: string;
  readonly variants: readonly Variant[];
}): Form[] {
  if (!/^[=\-/+]+$/u.test(m.pattern)) throw new Error(`forms: pattern ${m.pattern} not tiled`);
  const base = m.pattern.replace(/\//gu, "").split("+");
  const out: Form[] = [{ form: "base", segments: base }];
  const fin = m.variants.includes("final_short");
  const cae = m.variants.includes("caesura_short") && base.length > 1;
  const withFinal = base.map((s, i) => (i === base.length - 1 ? `${s}S` : s));
  // The extra short ends the first half-line (R-MTR-003).
  const withCaesura = (segs: readonly string[]): string[] =>
    segs.map((s, i) => (i === 0 ? `${s}S` : s));
  if (fin) out.push({ form: "final_short", segments: withFinal });
  if (cae) out.push({ form: "caesura_short", segments: withCaesura(base) });
  if (fin && cae) out.push({ form: "both", segments: withCaesura(withFinal) });
  return out;
}

/**
 * The forms a profile accepts, for deciding that a corruption is broken:
 * parity allows the extra final short in every metre (R-MTR-002) and the
 * caesura short in every metre with a caesura (R-MTR-003), whatever the
 * catalogue lists; improved allows only the listed variants.
 */
export function acceptedForms(
  m: { readonly pattern: string; readonly variants: readonly Variant[] },
  profile: "parity" | "improved",
): Form[] {
  return formsOf(profile === "parity" ? { ...m, variants: VARIANTS } : m);
}

/**
 * Whether weights fit a form's tokens one for one: `x` fills `=` and `-`;
 * `S` takes only `-` (parity, R-MTR-002), or `x` too when `lenient` (the
 * improved profile lets it, so a line is broken by construction only if it
 * fits no form even leniently).
 */
export function fitsForm(weights: string, form: string, lenient = false): boolean {
  if (weights.length !== form.length) return false;
  for (let i = 0; i < form.length; i++) {
    const w = weights[i];
    const t = form[i];
    if (t === "S" ? !(w === "-" || (lenient && w === "x")) : !(w === t || w === "x")) return false;
  }
  return true;
}

/** Whether weights fit the start of `rest` (a word placed at a position). */
const fitsAt = (weights: string, rest: string): boolean =>
  weights.length <= rest.length && fitsForm(weights, rest.slice(0, weights.length));

const pick = <T>(xs: readonly T[], rng: () => number): T => {
  const x = xs[Math.floor(rng() * xs.length)];
  if (x === undefined) throw new Error("generated: pick from an empty list");
  return x;
};

/** Attempts per segment before giving up: the search restarts at random. */
const TRIES = 200;

/**
 * Words that tile each segment exactly, chosen at random from `vocab`; null
 * if some segment cannot be tiled in {@link TRIES} attempts.
 */
export function tile(
  segments: readonly string[],
  vocab: readonly Word[],
  rng: () => number,
): Word[][] | null {
  const out: Word[][] = [];
  for (const seg of segments) {
    let done: Word[] | null = null;
    for (let t = 0; t < TRIES && done === null; t++) {
      const words: Word[] = [];
      let pos = 0;
      while (pos < seg.length) {
        const rest = seg.slice(pos);
        const fit = vocab.filter((w) => w.weights.length > 0 && fitsAt(w.weights, rest));
        if (fit.length === 0) break;
        const w = pick(fit, rng);
        words.push(w);
        pos += w.weights.length;
      }
      if (pos === seg.length) done = words;
    }
    if (done === null) return null;
    out.push(done);
  }
  return out;
}

export type Op = "drop" | "add" | "replace";

/** A corrupted line: its words, the operation, and the word it names (as the scoring script's `broken`). */
export interface Corrupted {
  readonly words: readonly Word[];
  readonly op: Op;
  /** The added or replacing word's index; for a drop, the index of the word after the gap. */
  readonly word: number;
}

const joined = (words: readonly Word[]): string => words.map((w) => w.weights).join("");

/**
 * One corruption of `line` that fits none of `forms`, even leniently, chosen
 * at random: drop a word (lines of two or more), add a word from `vocab`, or
 * replace a word with one of other weights. Null if no attempt breaks it.
 */
export function corruptLine(
  line: readonly Word[],
  forms: readonly Form[],
  vocab: readonly Word[],
  rng: () => number,
): Corrupted | null {
  const whole = forms.map((f) => f.segments.join(""));
  const broken = (words: readonly Word[]): boolean =>
    !whole.some((f) => fitsForm(joined(words), f, true));
  const ops: Op[] = [...(line.length > 1 ? (["drop"] as const) : []), "add", "replace"];
  for (let t = 0; t < TRIES; t++) {
    const op = pick(ops, rng);
    const k = Math.floor(rng() * (op === "add" ? line.length + 1 : line.length));
    let c: Corrupted | null = null;
    if (op === "drop") c = { op, word: k, words: [...line.slice(0, k), ...line.slice(k + 1)] };
    else if (op === "add" && vocab.length > 0)
      c = { op, word: k, words: [...line.slice(0, k), pick(vocab, rng), ...line.slice(k)] };
    else if (op === "replace") {
      const other = vocab.filter((w) => w.weights !== line[k]?.weights);
      if (other.length > 0)
        c = { op, word: k, words: [...line.slice(0, k), pick(other, rng), ...line.slice(k + 1)] };
    }
    if (c !== null && broken(c.words)) return c;
  }
  return null;
}
