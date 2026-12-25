// SPDX-License-Identifier: GPL-2.0-only
// What the page says of each metre (WP-WEB-05, FR-MTR-01), from the catalogue
// TSVs at build time. A required field that is missing fails the build.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { type Foot, type Metre, readFeet, readMetres } from "@zihaf/data/catalogue";

export interface Named {
  readonly id: string;
  readonly nameUr: string;
  readonly nameEn: string;
}

/** A metre as the page shows it: what the engine's own list of metres does not have. */
export interface MetreDetails {
  readonly id: string;
  readonly aliases: readonly string[];
  /** The family's first metre (glossary: choosing within a family is never an error). */
  readonly family: string;
  readonly feet: readonly Named[];
}

/** Every reason the catalogue cannot give a metre's details; empty when it can. */
export function catalogueProblems(metres: readonly Metre[], feet: readonly Foot[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const footIds = new Set(feet.map((f) => f.id));
  const metreIds = new Set(metres.map((m) => m.id));
  for (const m of metres) {
    const at = m.id || "(no id)";
    if (!/^[a-z0-9-]+$/.test(m.id)) problems.push(`${at}: not an id`);
    if (ids.has(m.id)) problems.push(`${at}: two entries`);
    ids.add(m.id);
    for (const [field, value] of [
      ["name_ur", m.nameUr],
      ["name_en", m.nameEn],
      ["pattern", m.pattern],
      ["family", m.family],
    ] as const)
      if (value.trim() === "") problems.push(`${at}: no ${field}`);
    if (m.feet.length === 0) problems.push(`${at}: no feet`);
    for (const f of m.feet) if (!footIds.has(f)) problems.push(`${at}: no foot ${f}`);
    if (m.family !== "" && !metreIds.has(m.family))
      problems.push(`${at}: no family metre ${m.family}`);
    // A data sanity check, not a prosody rule: in the catalogue only the
    // entries it names salim list no zihafat, so any other is a gap.
    if (m.zihafat.length === 0 && !m.id.includes("salim")) problems.push(`${at}: no zihafat`);
  }
  for (const f of feet)
    for (const [field, value] of [
      ["name_ur", f.nameUr],
      ["name_en", f.nameEn],
      ["pattern", f.pattern],
    ] as const)
      if (value.trim() === "") problems.push(`foot ${f.id}: no ${field}`);
  return problems;
}

/** The current metres, in catalogue order; throws with every problem if one is incomplete. */
export function currentMetres(metres: readonly Metre[], feet: readonly Foot[]): MetreDetails[] {
  const problems = catalogueProblems(metres, feet);
  if (problems.length > 0) throw new Error(`metre details:\n  ${problems.join("\n  ")}`);
  const footById = new Map(feet.map((f) => [f.id, f]));
  return (
    metres
      // A superseded entry is the same metre under another name, which the
      // entry that stands lists as an alias (R-MTR-040).
      .filter((m) => m.supersededBy === null)
      .map((m) => ({
        id: m.id,
        aliases: m.aliases,
        family: m.family,
        feet: m.feet.map((id) => {
          const f = footById.get(id) as Foot;
          return { id, nameUr: f.nameUr, nameEn: f.nameEn };
        }),
      }))
  );
}

/**
 * The catalogue's directory: the nearest `data/catalogue` above the working
 * directory. Not relative to this file, which the build bundles elsewhere.
 */
export function catalogueDir(from: string = process.cwd()): string {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const here = join(dir, "data", "catalogue");
    if (existsSync(join(here, "metres.tsv"))) return here;
    if (dirname(dir) === dir) throw new Error(`no data/catalogue above ${from}`);
  }
}

/** The metres of the committed catalogue (build time only). */
export function loadMetres(dir: string = catalogueDir()): MetreDetails[] {
  return currentMetres(
    readMetres(readFileSync(join(dir, "metres.tsv"), "utf8")),
    readFeet(readFileSync(join(dir, "feet.tsv"), "utf8")),
  );
}
