// SPDX-License-Identifier: GPL-2.0-only
// The catalogue artefact (WP-ENG-05; §7 "Artefacts"): the metres of
// data/catalogue/metres.tsv that the engine needs, as JSON. Built by
// packages/data/scripts/build-catalogue.ts. The engine trusts nothing in it:
// decodeCatalogue checks every field and throws on the first fault.

// Format 2 added the feet (R-MTR-060), format 3 the families (R-POEM-010),
// format 4 the metres legacy lacks, its own patterns where ours are corrected,
// and the superseded entries (R-MTR-040).
export const CATALOGUE_FORMAT = 4;

export const METRE_GROUPS = ["regular", "rubai", "hindi", "zamzama"] as const;
export type MetreGroup = (typeof METRE_GROUPS)[number];
export const METRE_FREQUENCIES = ["common", "occasional", "rare"] as const;
export type MetreFrequency = (typeof METRE_FREQUENCIES)[number];
export const METRE_VARIANTS = ["final_short", "caesura_short"] as const;
/** Extra shorts the catalogue allows a metre (R-MTR-002, R-MTR-003; improved profile). */
export type MetreVariant = (typeof METRE_VARIANTS)[number];

/** A foot as data/catalogue/feet.tsv defines it. */
export interface CatalogueFoot {
  readonly id: string;
  readonly nameUr: string;
  readonly nameEn: string;
  /** Weights; `(=)` marks an optional long in Hindi and zamzama feet. */
  readonly pattern: string;
}

export interface CatalogueMetre {
  readonly id: string;
  /** Index in legacy's metre arrays; legacy reports matches by it. Null for a metre legacy lacks. */
  readonly legacyIndex: number | null;
  readonly group: MetreGroup;
  readonly nameUr: string;
  readonly nameEn: string;
  /**
   * ID of the family's first metre. Lines of one poem may be in any metre of
   * a family (R-POEM-010, R-POEM-020).
   */
  readonly family: string;
  readonly frequency: MetreFrequency;
  /** Legacy usage flag (1 used, 0 not used); null outside legacy's regular metres. */
  readonly usage: number | null;
  /**
   * Weights as legacy writes them: `/` between feet, `+` at a caesura. Hindi
   * and zamzama metres also use `(=)`, an optional long (`=(=)` in Hindi,
   * `(=)=` in zamzama; R-MTR-020, read by WP-ENG-06). Their patterns carry
   * no caesura (`+`).
   */
  readonly pattern: string;
  /** Legacy's own pattern, where `pattern` corrects it; only the parity profile uses it. */
  readonly legacyPattern: string | null;
  /** The entry the improved profile uses in this one's place (R-MTR-040); null for a current entry. */
  readonly supersededBy: string | null;
  readonly variants: readonly MetreVariant[];
  /** Foot IDs in order; their patterns joined are the pattern's feet. */
  readonly feet: readonly string[];
}

export interface CatalogueArtefact {
  readonly format: typeof CATALOGUE_FORMAT;
  readonly feet: readonly CatalogueFoot[];
  readonly metres: readonly CatalogueMetre[];
}

/** The entries the improved profile uses: all but the superseded ones (R-MTR-040). */
export const currentMetres = (a: CatalogueArtefact): CatalogueMetre[] =>
  a.metres.filter((m) => m.supersededBy === null);

/** The pattern's feet, split at `/` and `+`. */
export const patternFeet = (pattern: string): string[] => pattern.split(/[/+]/);

const FOOT_PATTERN = /^(?:\(=\)|[=-])+$/;

const FIXED_PATTERN = /^[=-]+(?:[/+][=-]+)*$/;
const SUBSTITUTABLE_PATTERN = /^(?:\(=\)|[=-])+(?:\/(?:\(=\)|[=-])+)*$/;

function fail(where: string, what: string): never {
  throw new Error(`catalogue: ${where}: ${what}`);
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], where: string): T {
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v))
    fail(where, `${JSON.stringify(v)} is not one of ${allowed.join(", ")}`);
  return v as T;
}

function text(v: unknown, where: string): string {
  if (typeof v !== "string" || v === "" || v.trim() !== v)
    fail(where, "expected a non-empty string without surrounding space");
  return v;
}

function metre(v: unknown, i: number): CatalogueMetre {
  const at = `metre ${i}`;
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(at, "expected an object");
  const o = v as Record<string, unknown>;
  const legacyIndex = o["legacyIndex"];
  if (legacyIndex !== null && (!Number.isInteger(legacyIndex) || (legacyIndex as number) < 0))
    fail(`${at} legacyIndex`, "expected a whole number from 0, or null");
  const usage = o["usage"];
  if (usage !== null && usage !== 0 && usage !== 1) fail(`${at} usage`, "expected 0, 1 or null");
  if (usage !== null && legacyIndex === null) fail(`${at} usage`, "on a metre legacy lacks");
  const group = oneOf(o["group"], METRE_GROUPS, `${at} group`);
  const fixed = group === "regular" || group === "rubai";
  const patternIn = (field: string): string => {
    const p = text(o[field], `${at} ${field}`);
    if (!(fixed ? FIXED_PATTERN : SUBSTITUTABLE_PATTERN).test(p))
      fail(`${at} ${field}`, `${JSON.stringify(p)} is not a ${group} pattern`);
    if ((p.match(/\+/g)?.length ?? 0) > 1) fail(`${at} ${field}`, "more than one caesura");
    return p;
  };
  const pattern = patternIn("pattern");
  const legacyPattern = o["legacyPattern"] === null ? null : patternIn("legacyPattern");
  if (legacyPattern !== null && legacyIndex === null)
    fail(`${at} legacyPattern`, "on a metre legacy lacks");
  const list = o["variants"];
  if (!Array.isArray(list)) fail(`${at} variants`, "expected a list");
  const variants = list.map((x, k) => oneOf(x, METRE_VARIANTS, `${at} variants[${k}]`));
  variants.forEach((v, k) => {
    if (variants.indexOf(v) !== k) fail(`${at} variants`, `${v} repeats`);
  });
  if (variants.includes("caesura_short") && !pattern.includes("+"))
    fail(`${at} variants`, "caesura_short without a caesura");
  const feet = o["feet"];
  if (!Array.isArray(feet)) fail(`${at} feet`, "expected a list");
  return {
    id: text(o["id"], `${at} id`),
    legacyIndex: legacyIndex as number | null,
    group,
    nameUr: text(o["nameUr"], `${at} nameUr`),
    nameEn: text(o["nameEn"], `${at} nameEn`),
    family: text(o["family"], `${at} family`),
    frequency: oneOf(o["frequency"], METRE_FREQUENCIES, `${at} frequency`),
    usage: usage as number | null,
    pattern,
    legacyPattern,
    supersededBy: o["supersededBy"] === null ? null : text(o["supersededBy"], `${at} supersededBy`),
    variants,
    feet: feet.map((f, k) => text(f, `${at} feet[${k}]`)),
  };
}

function foot(v: unknown, i: number): CatalogueFoot {
  const at = `foot ${i}`;
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(at, "expected an object");
  const o = v as Record<string, unknown>;
  const pattern = text(o["pattern"], `${at} pattern`);
  if (!FOOT_PATTERN.test(pattern))
    fail(`${at} pattern`, `${JSON.stringify(pattern)} is not a foot`);
  return {
    id: text(o["id"], `${at} id`),
    nameUr: text(o["nameUr"], `${at} nameUr`),
    nameEn: text(o["nameEn"], `${at} nameEn`),
    pattern,
  };
}

/** Checks parsed artefact JSON and returns it typed; throws on any fault. */
export function decodeCatalogue(json: unknown): CatalogueArtefact {
  if (typeof json !== "object" || json === null || Array.isArray(json))
    fail("artefact", "expected an object");
  const o = json as Record<string, unknown>;
  if (o["format"] !== CATALOGUE_FORMAT)
    fail("artefact", `format ${JSON.stringify(o["format"])}, expected ${CATALOGUE_FORMAT}`);
  const list = o["metres"];
  if (!Array.isArray(list) || list.length === 0) fail("artefact", "expected a list of metres");
  const feetList = o["feet"];
  if (!Array.isArray(feetList)) fail("artefact", "expected a list of feet");
  const feet = feetList.map(foot);
  const byId = new Map<string, CatalogueFoot>();
  feet.forEach((f, i) => {
    if (byId.has(f.id)) fail(`foot ${i}`, `id ${f.id} repeats`);
    byId.set(f.id, f);
  });
  const metres = list.map(metre);
  const spelled = new Set([...byId.values()].map((f) => f.pattern));
  const seen = new Map<string, number>();
  const indices = new Set<number>();
  metres.forEach((m, i) => {
    const prev = seen.get(m.id);
    if (prev !== undefined) fail(`metre ${i}`, `id ${m.id} repeats metre ${prev}`);
    seen.set(m.id, i);
    if (m.legacyIndex !== null) {
      if (indices.has(m.legacyIndex)) fail(`metre ${i}`, `legacyIndex ${m.legacyIndex} repeats`);
      indices.add(m.legacyIndex);
    }
    // R-MTR-060: the feet must spell the pattern, or they cannot be aligned.
    const parts = patternFeet(m.pattern);
    const named = m.feet.map(
      (id) => byId.get(id)?.pattern ?? fail(`metre ${i} feet`, `no foot ${id}`),
    );
    if (named.length !== parts.length || named.some((p, k) => p !== parts[k]))
      fail(`metre ${i} feet`, `${m.feet.join("|")} do not spell ${m.pattern}`);
    // The parity profile names legacy's own feet, where feet are aligned.
    if (m.legacyPattern !== null && (m.group === "regular" || m.group === "rubai"))
      for (const p of patternFeet(m.legacyPattern))
        if (!spelled.has(p)) fail(`metre ${i} legacyPattern`, `no foot is ${p}`);
  });
  metres.forEach((m, i) => {
    if (m.supersededBy === null) return;
    if (m.legacyIndex === null) fail(`metre ${i} supersededBy`, "on a metre legacy lacks");
    const by = metres[seen.get(m.supersededBy) ?? -1];
    if (by === undefined || by.supersededBy !== null)
      fail(`metre ${i} supersededBy`, `${m.supersededBy} is not a current metre`);
  });
  // A family is named by its first metre, so each has one name (L-27). A
  // superseded entry is in the family of the one that stands, wherever it is.
  metres.forEach((m, i) => {
    if (m.supersededBy !== null) {
      if (m.family !== metres[seen.get(m.supersededBy) ?? -1]?.family)
        fail(`metre ${i} family`, `${m.family} is not the family of ${m.supersededBy}`);
      return;
    }
    const at = seen.get(m.family) ?? Number.POSITIVE_INFINITY;
    if (at > i || metres[at]?.family !== m.family)
      fail(`metre ${i} family`, `${m.family} is not the first metre of a family`);
  });
  return { format: CATALOGUE_FORMAT, feet, metres };
}
