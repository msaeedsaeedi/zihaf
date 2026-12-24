// SPDX-License-Identifier: GPL-2.0-only
// The names of each metre's feet, from the catalogue, as a module the taqti
// view imports: the engine's metre list has the patterns but not the feet.
import { join } from "node:path";
import type { Plugin } from "vite";
import { catalogueDir, loadMetrePages, type MetrePage } from "../src/metres/catalogue.ts";

const ID = "virtual:zihaf-metre-feet";
const RESOLVED = `\0${ID}`;

export interface FootNames {
  readonly feet: Readonly<Record<string, readonly [ur: string, en: string]>>;
  readonly metres: Readonly<Record<string, readonly string[]>>;
}

export function footNames(pages: readonly MetrePage[]): FootNames {
  return {
    feet: Object.fromEntries(
      pages.flatMap((p) => p.feet).map((f) => [f.id, [f.nameUr, f.nameEn] as const]),
    ),
    metres: Object.fromEntries(pages.map((p) => [p.id, p.feet.map((f) => f.id)])),
  };
}

export function metreFeet(): Plugin {
  return {
    name: "zihaf:metre-feet",
    resolveId: (id) => (id === ID ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return undefined;
      const dir = catalogueDir();
      for (const file of ["metres.tsv", "feet.tsv"]) this.addWatchFile(join(dir, file));
      const { feet, metres } = footNames(loadMetrePages(dir));
      return `export const feet = ${JSON.stringify(feet)};\nexport const metres = ${JSON.stringify(metres)};\n`;
    },
  };
}
