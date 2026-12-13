// SPDX-License-Identifier: GPL-2.0-only
// What the batches read from data/: the engine built from the lexicon and
// catalogue sources (as the bench does), the catalogue's metres and feet,
// and TSV tables. Only development data: the held-out test part
// (data/corpus/test/) is never read here (ADR-027).
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { catalogueArtefact, readFeet, readMetres } from "@zihaf/data/catalogue";
import { encodeLexicon, keyReadings, readLexicon } from "@zihaf/data/lexicon";
import { createEngine, type Engine } from "@zihaf/engine";

export const ROOT = resolve(import.meta.dir, "..", "..", "..");

/** A TSV table with a header row, as records. */
export function table(path: string): Record<string, string>[] {
  const [head, ...rows] = readFileSync(join(ROOT, path), "utf8").split("\n").filter(Boolean);
  const keys = (head ?? "").split("\t");
  return rows.map((r) => {
    const cells = r.split("\t");
    return Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ""]));
  });
}

export interface Metre {
  readonly id: string;
  readonly nameUr: string;
  /** The feet's Urdu names, in order. */
  readonly feet: readonly string[];
}

export function metres(): Map<string, Metre> {
  const feet = new Map(
    table("data/catalogue/feet.tsv").map((f) => [f["id"] ?? "", f["name_ur"] ?? ""]),
  );
  return new Map(
    table("data/catalogue/metres.tsv").map((m) => [
      m["id"] ?? "",
      {
        id: m["id"] ?? "",
        nameUr: m["name_ur"] ?? "",
        feet: (m["feet"] ?? "")
          .split("|")
          .filter(Boolean)
          .map((f) => feet.get(f) ?? f),
      },
    ]),
  );
}

export async function engine(): Promise<Engine> {
  const lexicon = encodeLexicon(
    keyReadings(await readLexicon(join(ROOT, "data", "lexicon"))),
  ).bytes;
  const artefact = catalogueArtefact(
    readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
  );
  return createEngine({ lexicon, catalogue: JSON.parse(JSON.stringify(artefact)) as unknown });
}
