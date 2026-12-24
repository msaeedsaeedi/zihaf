// SPDX-License-Identifier: GPL-2.0-only
// Finding a metre among the catalogue's (FR-TAQ-05).
import { OWN } from "./own.ts";
import type { Catalogue } from "./view.ts";

const flat = (x: string): string => x.toLowerCase().replace(/[\u064B-\u065F]/g, "");
/** A metre's feet, as [Urdu, English] names. */
export const feetOf = (cat: Catalogue, id: string): (readonly [string, string])[] =>
  (cat.feet[id] ?? []).map((f) => cat.names[f] ?? [f, f]);

/**
 * The metres a query finds, in catalogue order: weights (2122, ۲۱۲۲ or =-==)
 * match the start of a pattern, and words match names and feet in either
 * language, in any order.
 */
export function findMetres(cat: Catalogue, query: string): string[] {
  const weights = query
    .replace(/[\s/]/g, "")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/=/g, "2")
    .replace(/-/g, "1");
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
      const text = flat([m.nameUr, m.nameEn, ...feetOf(cat, m.id).flat()].join(" "));
      return words.every((w) => text.includes(w));
    })
    .map((m) => m.id);
}
