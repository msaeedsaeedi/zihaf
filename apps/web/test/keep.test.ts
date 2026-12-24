// SPDX-License-Identifier: GPL-2.0-only
// #144: a misra is drawn again only when something new is said of it. Checked
// on real scans, copied as the worker's messages copy them.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine } from "@zihaf/engine";
import { footNames } from "../integrations/metre-feet.ts";
import { loadArtefacts } from "../src/engine/loader.ts";
import { catalogueDir, loadMetrePages } from "../src/metres/catalogue.ts";
import { keepSame, same, type Shown } from "../src/taqti/keep.ts";
import { type Catalogue, lineView, needsIslah, poemView } from "../src/taqti/view.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

let engine: Engine;
let cat: Catalogue;
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  const { feet, metres } = footNames(loadMetrePages(catalogueDir()));
  cat = { metres: new Map(engine.metres().map((m) => [m.id, m])), feet: metres, names: feet };
});

function shown(
  lines: readonly string[],
  o: { metre?: string; chosen?: ReadonlyMap<number, number> } = {},
): Shown {
  const metre = o.metre === undefined ? {} : { metre: o.metre };
  const r = structuredClone(engine.scanPoem([...lines], metre));
  const poem = poemView(r, o.metre ?? null, cat);
  const views = lines.map((_, i) => {
    const chosen = (i === 0 && o.chosen) || new Map<number, number>();
    const islah = needsIslah(r, i, poem, chosen)
      ? structuredClone(engine.islah([...lines], i, metre))
      : undefined;
    return [i, lineView(r, i, poem, cat, chosen, islah)] as const;
  });
  return { poem, views: new Map(views), problem: null };
}
const [C02 = "", C03 = "", PROSE = ""] = LINES;

describe("#144: what is said again keeps its object", () => {
  test("a poem scanned again with nothing changed is the same object", () => {
    const was = shown([C02, C03, PROSE]);
    const next = shown([C02, C03, PROSE]);
    expect(next.views.get(0)).not.toBe(was.views.get(0));
    expect(keepSame(was, next)).toBe(was);
  });
  test("only the misra that changed is a new object", () => {
    const was = shown([C02, C02, C02, C02]);
    const next = shown([C02, C02, PROSE, C02]);
    const kept = keepSame(was, next);
    expect(kept.poem.metreId).toBe(was.poem.metreId);
    expect([0, 1, 2, 3].map((i) => kept.views.get(i) === was.views.get(i))).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(kept.views.get(2)).toBe(next.views.get(2));
  });
  test("another bahr, a chosen weight, a misra gone and a problem are all told", () => {
    const was = shown([C02, C02, C02]);
    const other = [...cat.metres.keys()].find((id) => id !== was.poem.metreId) ?? "";
    const pinned = keepSame(was, shown([C02, C02, C02], { metre: other }));
    expect(pinned.poem.metreId).toBe(other);
    expect(pinned.views.get(0)?.metreId).toBe(other);
    const fixed = keepSame(was, shown([C02, C02, C02], { chosen: new Map([[0, 0]]) }));
    expect(fixed.views.get(0)?.chosen).toEqual(new Map([[0, 0]]));
    expect(fixed.views.get(1)).toBe(was.views.get(1));
    expect([...keepSame(was, shown([C02, C02])).views.keys()]).toEqual([0, 1]);
    expect(keepSame(was, { ...was, problem: "no" })).toMatchObject({ problem: "no" });
  });
  test("same() sees a difference at any depth, in a map, a set, a list and a missing key", () => {
    const make = () => ({ a: [1, { b: new Map([[1, new Set([2])]]) }], c: null });
    expect(same(make(), make())).toBe(true);
    for (const other of [
      { ...make(), a: [1, { b: new Map([[1, new Set([3])]]) }] },
      { ...make(), a: [1, { b: new Map([[2, new Set([2])]]) }] },
      { ...make(), a: [1] },
      { ...make(), c: undefined },
      { a: make().a },
      { a: make().a, d: null },
      { ...make(), c: {} },
    ])
      expect(same(make(), other)).toBe(false);
    expect(same([], {})).toBe(false);
    expect(same(new Map(), new Set())).toBe(false);
  });
});
