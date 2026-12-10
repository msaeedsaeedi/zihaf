// SPDX-License-Identifier: GPL-2.0-only
// The catalogue artefact (WP-ENG-05; §7 "Artefacts"): what the engine reads
// of metres.tsv. Every artefact is checked with the engine's own decoder
// before it is written, so a build cannot ship one the engine rejects.

import { type CatalogueArtefact, CATALOGUE_FORMAT, decodeCatalogue } from "@zihaf/engine";
import type { Metre } from "./model.ts";

export function catalogueArtefact(metres: readonly Metre[]): CatalogueArtefact {
  return decodeCatalogue({
    format: CATALOGUE_FORMAT,
    metres: metres.map((m) => ({
      id: m.id,
      legacyIndex: m.legacyIndex,
      group: m.group,
      nameUr: m.nameUr,
      nameEn: m.nameEn,
      frequency: m.frequency,
      usage: m.usage,
      pattern: m.pattern,
      variants: m.variants,
    })),
  });
}
