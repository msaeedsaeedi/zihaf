// SPDX-License-Identifier: GPL-2.0-only
// The metre pages' data (WP-WEB-05, FR-MTR-01): one page per catalogue
// entry, built from the catalogue TSVs at build time. A required field that
// is missing fails the build, as does a page missing or extra.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { type Foot, type Metre, readFeet, readMetres } from "@zihaf/data/catalogue";

export interface Named {
  readonly id: string;
  readonly nameUr: string;
  readonly nameEn: string;
}

export interface MetrePage extends Named {
  readonly group: Metre["group"];
  readonly frequency: Metre["frequency"];
  readonly aliases: readonly string[];
  /** The family's first metre (glossary: choosing within a family is never an error). */
  readonly family: Named;
  /** The other metres of the family. */
  readonly related: readonly Named[];
  /** Empty only for a salim (unaltered) metre. */
  readonly zihafat: readonly string[];
  readonly feet: readonly (Named & { readonly pattern: string })[];
  /** Legacy notation: feet separated by `/`, `+` at a caesura. */
  readonly pattern: string;
  readonly variants: Metre["variants"];
  /** Example lines; none until a published source gives them (C-08, #148). */
  readonly examples: readonly string[];
}

/** Every reason the catalogue cannot give a complete page; empty when it can. */
export function pageProblems(metres: readonly Metre[], feet: readonly Foot[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const footIds = new Set(feet.map((f) => f.id));
  const metreIds = new Set(metres.map((m) => m.id));
  for (const m of metres) {
    const at = m.id || "(no id)";
    if (!/^[a-z0-9-]+$/.test(m.id)) problems.push(`${at}: id is not a page path`);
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

/** The pages, in catalogue order; throws with every problem if one is incomplete. */
export function metrePages(metres: readonly Metre[], feet: readonly Foot[]): MetrePage[] {
  const problems = pageProblems(metres, feet);
  if (problems.length > 0) throw new Error(`metre pages:\n  ${problems.join("\n  ")}`);
  const named = (m: Metre): Named => ({ id: m.id, nameUr: m.nameUr, nameEn: m.nameEn });
  const byId = new Map(metres.map((m) => [m.id, m]));
  const footById = new Map(feet.map((f) => [f.id, f]));
  return metres.map((m) => ({
    ...named(m),
    group: m.group,
    frequency: m.frequency,
    aliases: m.aliases,
    family: named(byId.get(m.family) as Metre),
    related: metres.filter((o) => o.family === m.family && o.id !== m.id).map(named),
    zihafat: m.zihafat,
    feet: m.feet.map((id) => {
      const f = footById.get(id) as Foot;
      return { id, nameUr: f.nameUr, nameEn: f.nameEn, pattern: f.pattern };
    }),
    pattern: m.pattern,
    variants: m.variants,
    examples: m.examples,
  }));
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

/** The pages from the committed catalogue (build time only). */
export function loadMetrePages(dir: string = catalogueDir()): MetrePage[] {
  return metrePages(
    // A superseded entry is the same metre under another name, which the
    // entry that stands lists as an alias (R-MTR-040): no page of its own.
    readMetres(readFileSync(join(dir, "metres.tsv"), "utf8")).filter(
      (m) => m.supersededBy === null,
    ),
    readFeet(readFileSync(join(dir, "feet.tsv"), "utf8")),
  );
}

/** Problems with the built site's metre pages: each entry exactly one page. */
export function builtPageProblems(paths: readonly string[], ids: readonly string[]): string[] {
  const built = new Set(
    paths.flatMap((p) => {
      const m = /^metres\/([^/]+)\/index\.html$/.exec(p);
      return m ? [m[1] as string] : [];
    }),
  );
  const want = new Set(ids);
  return [
    ...ids.filter((id) => !built.has(id)).map((id) => `metres/${id}/: no page`),
    ...[...built].filter((id) => !want.has(id)).map((id) => `metres/${id}/: no catalogue entry`),
    ...(paths.includes("metres/index.html") ? [] : ["metres/index.html: missing"]),
  ];
}
