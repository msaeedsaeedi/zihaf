// SPDX-License-Identifier: GPL-2.0-only
// Metre accuracy on labelled development lines (BM-ACC-01, ADR-033), for the
// benchmark suite. A metre is right if it is in the label's catalogue family;
// names are never compared: her G5 is ramal … maqtu (ends ==), and a line of
// the same ghazal may end --=, which the catalogue lists under another name.

import { lineId, type Row } from "../corpus/model.ts";
import { tsvTable } from "../write.ts";
import { acc01, type Output, summary, type Truth } from "./score.ts";

/**
 * The lines of every labelled poem, each with its poem's metre. Poems
 * without a label are left out (C-08); a label without lines is an error, so
 * a slip never shrinks the set silently.
 */
export function labelledTruth(
  rows: readonly Row<"ghalib">[],
  labels: ReadonlyMap<string, string>,
): Truth[] {
  const poems = new Set(rows.map((r) => r.poem));
  for (const poem of labels.keys())
    if (!poems.has(poem)) throw new Error(`labelled poem ${poem} has no lines`);
  return rows.flatMap((r) => {
    const metre = labels.get(r.poem);
    return metre === undefined ? [] : [{ id: lineId(r), unit: r.poem, metre }];
  });
}

/** Lines by what the engine gives: `lines` = `any` + `wrong` + `none`. */
export interface MetreTally {
  readonly lines: number;
  /** The first match listed is in the label's family. */
  readonly first: number;
  /** Some match is (`first` included). */
  readonly any: number;
  /** There are matches, none in the family. */
  readonly wrong: number;
  readonly none: number;
}

export interface MetreAccuracy {
  readonly all: MetreTally;
  /** BM-ACC-01 as the protocol scores it: matches tied at the lowest cost share one line's credit. */
  readonly top1: number;
  /** Per labelled metre, most lines first. */
  readonly byMetre: readonly (MetreTally & { readonly metre: string; readonly poems: number })[];
  /** Each wrong or unmatched line, with the metres found (none when unmatched). */
  readonly misses: ReadonlyMap<string, readonly string[]>;
}

type Outcome = "first" | "later" | "wrong" | "none";

export function metreAccuracy(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families: ReadonlyMap<string, string>,
): MetreAccuracy {
  // acc01 also refuses unknown metres, stray and repeated outputs.
  const top1 = summary(acc01(truth, outputs, families)).correct;
  const byId = new Map(outputs.map((o) => [o.id, o.metres.flat()]));
  const misses = new Map<string, readonly string[]>();
  const scored = truth.map((t) => {
    // acc01 leaves out irregular lines; her table marks none (ADR-033).
    if (typeof t.metre !== "string") throw new Error(`truth line ${t.id} has no label`);
    const found = byId.get(t.id) ?? [];
    const want = families.get(t.metre);
    const at = found.findIndex((m) => families.get(m) === want);
    const outcome: Outcome =
      found.length === 0 ? "none" : at < 0 ? "wrong" : at === 0 ? "first" : "later";
    if (at < 0) misses.set(t.id, [...new Set(found)]);
    return { metre: t.metre, unit: t.unit, outcome };
  });
  const tally = (xs: readonly { readonly outcome: Outcome }[]): MetreTally => {
    const n = (o: Outcome): number => xs.filter((x) => x.outcome === o).length;
    return {
      lines: xs.length,
      first: n("first"),
      any: n("first") + n("later"),
      wrong: n("wrong"),
      none: n("none"),
    };
  };
  const byMetre = [...new Set(scored.map((s) => s.metre))]
    .map((metre) => {
      const own = scored.filter((s) => s.metre === metre);
      return { metre, poems: new Set(own.map((s) => s.unit)).size, ...tally(own) };
    })
    .toSorted((a, b) => b.lines - a.lines || (a.metre < b.metre ? -1 : 1));
  return { all: tally(scored), top1, byMetre, misses };
}

/**
 * The lines some variant gets wrong or cannot match, for a person to check:
 * the text, the label with its Urdu name and pattern, what each variant
 * found, and the label's source page.
 */
export function missesTsv(
  variants: readonly { readonly name: string; readonly accuracy: MetreAccuracy }[],
  truth: readonly Truth[],
  o: {
    readonly text: ReadonlyMap<string, string>;
    readonly pages: ReadonlyMap<string, string>;
    readonly metres: ReadonlyMap<string, { readonly nameUr: string; readonly pattern: string }>;
  },
): string {
  return tsvTable(
    ["line", "text", "label", "label_ur", "pattern", ...variants.map((v) => v.name), "page"],
    truth
      .filter((t) => variants.some((v) => v.accuracy.misses.has(t.id)))
      .map((t) => {
        const label = o.metres.get(t.metre ?? "");
        return [
          t.id,
          o.text.get(t.id) ?? "",
          t.metre ?? "",
          label?.nameUr ?? "",
          label?.pattern ?? "",
          ...variants.map((v) => {
            const found = v.accuracy.misses.get(t.id);
            if (found === undefined) return "right";
            return found.length === 0 ? "no match" : `wrong: ${found.join(", ")}`;
          }),
          o.pages.get(t.unit) ?? "",
        ];
      }),
  );
}
