// SPDX-License-Identifier: GPL-2.0-only
// The catalogue artefact (WP-ENG-05; §7 "Artefacts"): what the engine reads
// of metres.tsv. Every artefact is checked with the engine's own decoder
// before it is written, so a build cannot ship one the engine rejects.

import { type CatalogueArtefact, CATALOGUE_FORMAT, decodeCatalogue } from "@zihaf/engine/internal";
import type { Foot, Metre } from "./model.ts";

/** Only the feet some metre uses are kept (R-MTR-060). */
export function catalogueArtefact(
  metres: readonly Metre[],
  feet: readonly Foot[],
): CatalogueArtefact {
  const used = new Set(metres.flatMap((m) => m.feet));
  return decodeCatalogue({
    format: CATALOGUE_FORMAT,
    feet: feet
      .filter((f) => used.has(f.id))
      .map((f) => ({ id: f.id, nameUr: f.nameUr, nameEn: f.nameEn, pattern: f.pattern })),
    metres: metres.map((m) => ({
      id: m.id,
      legacyIndex: m.legacyIndex,
      group: m.group,
      nameUr: m.nameUr,
      nameEn: m.nameEn,
      family: m.family,
      frequency: m.frequency,
      usage: m.usage,
      pattern: m.pattern,
      legacyPattern: m.legacyPattern,
      supersededBy: m.supersededBy,
      variants: m.variants,
      feet: m.feet,
    })),
  });
}
