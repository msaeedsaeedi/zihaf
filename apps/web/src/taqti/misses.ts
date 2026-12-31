// SPDX-License-Identifier: GPL-2.0-only
// What the poet looks for first: the misras that miss the bahr (ADR-042). The
// rail's dashes and where its pointer lands, and which misras fold away when
// only the shers with a miss are wanted.
import type { Kind } from "./Verdict.tsx";

/** Misras to look at: those that break the bahr and were not accepted. */
export const isMiss = (kind: Kind): boolean => kind === "broken" || kind === "unknown";

/** A dash of the rail: the misras `from` up to `to`. */
export interface Dash {
  readonly from: number;
  readonly to: number;
  /** What it says of them: a miss before anything else. */
  readonly kind: Kind;
  /** The part of them that miss, 0 to 1. */
  readonly missing: number;
}
/** What a dash of several misras says, the first of these that one of them is. */
const LOUDEST: readonly Kind[] = [
  "broken",
  "unknown",
  "notSure",
  "zer",
  "ok",
  "pending",
  "unfinished",
  "unchecked",
  "fits",
];

/** The misras as at most `most` dashes, each of as many misras as the next, give or take one. */
export function dashes(kinds: readonly Kind[], most: number): Dash[] {
  const n = Math.min(kinds.length, Math.max(1, Math.floor(most)));
  return Array.from({ length: n }, (_, k) => {
    const from = Math.floor((k * kinds.length) / n);
    const to = Math.floor(((k + 1) * kinds.length) / n);
    const of = kinds.slice(from, to);
    return {
      from,
      to,
      kind: LOUDEST.find((x) => of.includes(x)) ?? "pending",
      missing: of.filter(isMiss).length / of.length,
    };
  });
}

/**
 * The misra a pointer means, `along` of the way down the rail (0 to 1): a miss
 * within `reach` misras of it, else the misra it is on; -1 for no misras.
 */
export function aimed(along: number, kinds: readonly Kind[], reach: number): number {
  const n = kinds.length;
  const at = Math.min(1, Math.max(0, along)) * n;
  let best = -1;
  kinds.forEach((kind, i) => {
    const far = Math.abs(i + 0.5 - at);
    if (isMiss(kind) && far <= reach && (best < 0 || far < Math.abs(best + 0.5 - at))) best = i;
  });
  return best >= 0 ? best : Math.min(n - 1, Math.floor(at));
}

/** A line of the verse, as folding sees it. */
export interface Fold {
  readonly id: number;
  readonly text: string;
  readonly miss: boolean;
}
/** Misras folded away, each by its ID with the text it had. */
export type Folded = ReadonlyMap<number, string>;

const blank = (l: Fold): boolean => l.text.trim() === "";

/** The sher of each line, counted from the top and anew after a blank line; -1 for a blank one. */
function shers(lines: readonly Fold[]): number[] {
  let sher = -1;
  let inIt = 2;
  return lines.map((l) => {
    if (blank(l)) {
      inIt = 2;
      return -1;
    }
    if (inIt === 2) {
      sher++;
      inIt = 0;
    }
    inIt++;
    return sher;
  });
}

/** The misras of the sher that line `i` is in. */
export function sherOf(lines: readonly Fold[], i: number): number[] {
  const of = shers(lines);
  return lines.flatMap((l, k) => (of[i] !== -1 && of[k] === of[i] ? [l.id] : []));
}

/** Every misra of a sher in which none misses, to be folded away. */
export function foldAway(lines: readonly Fold[]): Folded {
  const of = shers(lines);
  const open = new Set(of.filter((_, i) => lines[i]?.miss));
  return new Map(
    lines.flatMap((l, i) => (blank(l) || open.has(of[i] ?? -1) ? [] : [[l.id, l.text] as const])),
  );
}

/** Which end of a fold is opened: on from the sher above it, or up to the one below. */
export type End = "start" | "end";
/**
 * The ends the fold of lines `from` up to `to` opens from. Nothing goes on from
 * above the first misra, nor leads up to what is after the last, and when one
 * press opens all of it, one end is enough. There is always one.
 */
export function endsOf(lines: readonly Fold[], from: number, to: number): End[] {
  if (from === 0) return [to < lines.length ? "end" : "start"];
  const all = lines.slice(from, to).filter((l) => !blank(l)).length;
  const whole = few(lines, from, to, "start").length === all;
  return to < lines.length && !whole ? ["start", "end"] : ["start"];
}
/** Misras opened at a time: two shers. */
const FEW = 4;
/**
 * The misras to open at one end of the fold of lines `from` up to `to`: two
 * shers, each whole, or all of them when hardly more are there.
 */
export function few(lines: readonly Fold[], from: number, to: number, end: End): number[] {
  const of = shers(lines);
  const all = lines.flatMap((l, i) => (i >= from && i < to && !blank(l) ? [i] : []));
  const near = end === "start" ? all : all.toReversed();
  const last = near[FEW - 1];
  const some =
    last === undefined || near.length <= FEW + 1
      ? all
      : all.filter((i) => near.indexOf(i) < FEW || of[i] === of[last]);
  return some.flatMap((i) => lines[i]?.id ?? []);
}

/** What stays folded once the misras `ids` are opened. */
export const reopened = (folded: Folded, ids: readonly number[]): Folded =>
  new Map([...folded].filter(([id]) => !ids.includes(id)));

/**
 * Which lines are out of sight. A folded misra comes back by itself once its
 * text changes or its sher has a miss; one that is mended stays where it is,
 * so nothing goes from under the hand. A blank line goes with a folded
 * neighbour, but not the one being written in, `here`, or the last.
 */
export function outOfSight(lines: readonly Fold[], folded: Folded | null, here: number): boolean[] {
  if (!folded) return lines.map(() => false);
  const of = shers(lines);
  const open = new Set(of.filter((_, i) => lines[i]?.miss));
  const away = lines.map(
    (l, i) => !blank(l) && folded.get(l.id) === l.text && !open.has(of[i] ?? -1),
  );
  return lines.map((l, i) => {
    if (!blank(l)) return away[i] ?? false;
    if (l.id === here || i === lines.length - 1) return false;
    const before = lines.findLastIndex((x, k) => k < i && !blank(x));
    const after = lines.findIndex((x, k) => k > i && !blank(x));
    return (away[before] ?? false) || (away[after] ?? false);
  });
}
