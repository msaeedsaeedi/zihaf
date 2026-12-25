// SPDX-License-Identifier: GPL-2.0-only
// Finding a metre among the catalogue's (FR-MTR-01, FR-ISL-04).
import { OWN, toDigits } from "./own.ts";
import type { Catalogue } from "./view.ts";

const flat = (x: string): string => x.toLowerCase().replace(/[\u064B-\u065F]/g, "");
/** A metre's feet, as [Urdu, English] names. */
export const feetOf = (cat: Catalogue, id: string): (readonly [string, string])[] =>
  (cat.feet[id] ?? []).map((f) => cat.names[f] ?? [f, f]);

/** A metre's feet with the weights each has, in order. */
export function footWeights(
  cat: Catalogue,
  id: string,
): { readonly id: string; readonly pattern: string }[] {
  const patterns = cat.metres.get(id)?.pattern.split(/[/+]+/) ?? [];
  return (cat.feet[id] ?? []).map((f, i) => ({ id: f, pattern: patterns[i] ?? "" }));
}
/** The other metres of a metre's family. */
export const familyOf = (cat: Catalogue, id: string): string[] =>
  (cat.families.find((f) => f.includes(id)) ?? []).filter((x) => x !== id);

/**
 * The metres a query finds, in catalogue order: weights (2122, ۲۱۲۲ or =-==)
 * match the start of a pattern, and words match names, other names and feet in either
 * language, in any order.
 */
export function findMetres(cat: Catalogue, query: string): string[] {
  const weights = toDigits(query.replace(/[\s/]/g, ""));
  const words = flat(query).split(/\s+/).filter(Boolean);
  const byWeight = /^[12]+$/.test(weights);
  return [...cat.metres.values()]
    .filter((m) => {
      if (m.id === OWN) return false;
      if (byWeight)
        return m.pattern
          .replace(/[^=-]/g, "")
          .replaceAll("=", "2")
          .replaceAll("-", "1")
          .startsWith(weights);
      const text = flat(
        [m.nameUr, m.nameEn, ...(cat.aliases[m.id] ?? []), ...feetOf(cat, m.id).flat()].join(" "),
      );
      return words.every((w) => text.includes(w));
    })
    .map((m) => m.id);
}

export interface Row {
  /** The form the row shows and chooses. */
  readonly id: string;
  /** All its forms, that one included, each weight once. */
  readonly forms: readonly string[];
}
export interface Section {
  readonly ur: string;
  readonly en: string;
  readonly rows: readonly Row[];
}

const plain = (x: string): string => x.replace(/[\u064B-\u065F]/g, "");
/** The bahr a metre's name begins with: ہزج, رمل, … */
const bahrOf = (cat: Catalogue, id: string): string =>
  cat.metres.get(id)?.nameUr.split(/[ /]/)[0] ?? "";
const feetIn = (cat: Catalogue, id: string): number => cat.feet[id]?.length ?? 0;

/**
 * The metres found, one row for the forms of a family, since a poem's metre is
 * its family (R-POEM-010). A row shows the poem's own form (`now`), or else its
 * first common one, of those found.
 */
export function rowsOf(cat: Catalogue, found: readonly string[], now: string | null): Row[] {
  const rows = new Map<string, { found: string[]; forms: string[] }>();
  const seen = new Map<string, string>();
  const has = new Set(found);
  for (const m of cat.metres.values()) {
    if (m.id === OWN) continue;
    const family = [m.id, ...familyOf(cat, m.id)].find((id) => rows.has(id));
    // The catalogue has one metre twice, for parity: the same name and weights.
    const same = `${m.nameUr} ${m.pattern}`;
    const twin = seen.get(same);
    const key = family ?? twin ?? m.id;
    if (twin === undefined) seen.set(same, key);
    const row = rows.get(key) ?? { found: [], forms: [] };
    if (twin === undefined || m.id === now) row.forms.push(m.id);
    if (has.has(m.id)) row.found.push(m.id);
    rows.set(key, row);
  }
  return [...rows.values()].flatMap(({ found: ids, forms }) => {
    const id =
      ids.find((x) => x === now) ??
      ids.find((x) => cat.metres.get(x)?.frequency === "common") ??
      ids[0];
    return id === undefined ? [] : [{ id, forms }];
  });
}

/** Four rukans to a misra first, then three and two; the doubled ones last. */
const SIZES = [4, 3, 2, 8, 6];

/**
 * Rows by bahr, in catalogue order; the rubai, Hindi and zamzama metres in
 * sections of their own. Basic forms lead, and common ones come before rare.
 */
export function sectionsOf(cat: Catalogue, rows: readonly Row[]): Section[] {
  const place = ({ id }: Row): number => {
    const size = SIZES.indexOf(feetIn(cat, id));
    return (
      (cat.salim.includes(id) ? 0 : 100) +
      (size < 0 ? SIZES.length : size) * 10 +
      (cat.metres.get(id)?.frequency === "common" ? 0 : 1)
    );
  };
  const groups = Map.groupBy(rows, ({ id }) => {
    const group = cat.metres.get(id)?.group ?? "regular";
    return group === "regular" ? bahrOf(cat, id) : group;
  });
  return [...groups].map(([key, of]) => {
    const m = cat.metres.get(of[0]?.id ?? "");
    const own = { rubai: "رباعی", hindi: "بحرِ ہندی", zamzama: "بحرِ زمزمہ" }[key];
    const en = own ? key : (m?.nameEn.split(" ")[0] ?? "");
    return {
      ur: own ?? key,
      en: en.charAt(0).toUpperCase() + en.slice(1),
      rows: of.toSorted((a, b) => place(a) - place(b)),
    };
  });
}

const NAMED = { مربع: 2, مسدس: 3, مثمن: 4 };
/**
 * Rukans in a couplet, as the traditional names count them. Null where the name
 * and the feet disagree (#262): one of the two is wrong, and nothing says which.
 */
export function coupletFeet(cat: Catalogue, id: string): number | null {
  const feet = feetIn(cat, id);
  const words = plain(cat.metres.get(id)?.nameUr ?? "").split(/[ /]+/);
  const named = Object.entries(NAMED).find(([word]) => words.includes(word))?.[1];
  if (feet === 0) return null;
  if (named !== undefined && named * (words.includes("مضاعف") ? 2 : 1) !== feet) return null;
  return feet * 2;
}

/**
 * What each foot is in the basic form of the same bahr and length; null where it
 * is the same foot. Null in all where the catalogue has no such form.
 */
export function changedFeet(cat: Catalogue, id: string): (string | null)[] | null {
  const feet = cat.feet[id] ?? [];
  const m = cat.metres.get(id);
  if (!m || cat.salim.includes(id) || m.group === "hindi" || m.group === "zamzama") return null;
  const basic = cat.salim.find(
    (x) => bahrOf(cat, x) === bahrOf(cat, id) && feetIn(cat, x) === feet.length,
  );
  if (basic === undefined) return null;
  return (cat.feet[basic] ?? []).map((f, i) => (f === feet[i] ? null : f));
}

/** The other forms of a metre, each with whether each of its feet is not this one's. */
export function otherForms(
  cat: Catalogue,
  id: string,
): { readonly id: string; readonly differs: readonly boolean[] }[] {
  const feet = cat.feet[id] ?? [];
  return familyOf(cat, id).map((x) => ({
    id: x,
    differs: (cat.feet[x] ?? []).map((f, i) => f !== feet[i]),
  }));
}
