// SPDX-License-Identifier: GPL-2.0-only
// Each metre's feet, family and other names, from the catalogue, as a module
// the writing page imports (FR-MTR-01): the engine's metre list has none of them.
import { join } from "node:path";
import type { Plugin } from "vite";
import { catalogueDir, loadMetres, type MetreDetails } from "../src/metres/catalogue.ts";

const ID = "virtual:zihaf-metre-feet";
const RESOLVED = `\0${ID}`;

export interface MetreModule {
  /** Each metre's feet, by its ID. */
  readonly feet: Readonly<Record<string, readonly string[]>>;
  /** Each foot's names. */
  readonly names: Readonly<Record<string, readonly [ur: string, en: string]>>;
  /** The families of more than one metre, each in catalogue order. */
  readonly families: readonly (readonly string[])[];
  /** Other names, of the metres that have them. */
  readonly aliases: Readonly<Record<string, readonly string[]>>;
  /** The basic forms: no zihaf changes them. */
  readonly salim: readonly string[];
  /** The metres of families whose forms a published rule lets one poem mix. */
  readonly mixing: readonly string[];
}

export function metreModule(metres: readonly MetreDetails[]): MetreModule {
  return {
    feet: Object.fromEntries(metres.map((m) => [m.id, m.feet.map((f) => f.id)])),
    names: Object.fromEntries(
      metres.flatMap((m) => m.feet).map((f) => [f.id, [f.nameUr, f.nameEn] as const]),
    ),
    families: [...Map.groupBy(metres, (m) => m.family).values()]
      .map((ms) => ms.map((m) => m.id))
      .filter((ids) => ids.length > 1),
    aliases: Object.fromEntries(
      metres.filter((m) => m.aliases.length > 0).map((m) => [m.id, m.aliases]),
    ),
    salim: metres.filter((m) => m.salim).map((m) => m.id),
    mixing: metres
      .filter((m, _, all) => m.mixes && all.some((o) => o !== m && o.family === m.family))
      .map((m) => m.id),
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
      return Object.entries(metreModule(loadMetres(dir)))
        .map(([name, x]) => `export const ${name} = ${JSON.stringify(x)};\n`)
        .join("");
    },
  };
}
