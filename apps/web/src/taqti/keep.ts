// SPDX-License-Identifier: GPL-2.0-only
// What the engine says again is not drawn again (#144). Every scan's result is
// a new copy from the worker, so without this each finished word or misra would
// draw the whole poem.
import type { PoemView, View } from "./view.ts";

/** Whether two results say the same: plain data, with maps and sets in it. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a instanceof Map && b instanceof Map)
    return a.size === b.size && [...a].every(([k, x]) => b.has(k) && same(x, b.get(k)));
  if (a instanceof Set && b instanceof Set)
    return a.size === b.size && [...a].every((x) => b.has(x));
  const [xs, ys] = [Object.entries(a), new Map(Object.entries(b))];
  return xs.length === ys.size && xs.every(([k, x]) => ys.has(k) && same(x, ys.get(k)));
}

export interface Shown {
  readonly poem: PoemView;
  /** By line ID. A view of an older text stays until the new one is known. */
  readonly views: ReadonlyMap<number, View>;
  /** Why the poem could not be scanned, in the engine's words. */
  readonly problem: string | null;
}

/** `next`, with the objects of `was` wherever they say the same; `was` itself if all do. */
export function keepSame(was: Shown, next: Shown): Shown {
  const poem = same(was.poem, next.poem) ? was.poem : next.poem;
  const views = new Map(
    [...next.views].map(([id, view]) => {
      const old = was.views.get(id);
      return [id, old && same(old, view) ? old : view] as const;
    }),
  );
  const all =
    poem === was.poem &&
    next.problem === was.problem &&
    views.size === was.views.size &&
    [...views].every(([id, view]) => was.views.get(id) === view);
  return all ? was : { poem, views, problem: next.problem };
}
