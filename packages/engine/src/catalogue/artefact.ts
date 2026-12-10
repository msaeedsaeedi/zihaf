// SPDX-License-Identifier: GPL-2.0-only
// The catalogue artefact (WP-ENG-05; §7 "Artefacts"): the metres of
// data/catalogue/metres.tsv that the engine needs, as JSON. Built by
// packages/data/scripts/build-catalogue.ts. The engine trusts nothing in it:
// decodeCatalogue checks every field and throws on the first fault.

export const CATALOGUE_FORMAT = 1;

export const METRE_GROUPS = ["regular", "rubai", "hindi", "zamzama"] as const;
export type MetreGroup = (typeof METRE_GROUPS)[number];
export const METRE_FREQUENCIES = ["common", "occasional", "rare"] as const;
export type MetreFrequency = (typeof METRE_FREQUENCIES)[number];
export const METRE_VARIANTS = ["final_short", "caesura_short"] as const;
/** Extra shorts the catalogue allows a metre (R-MTR-002, R-MTR-003; improved profile). */
export type MetreVariant = (typeof METRE_VARIANTS)[number];

export interface CatalogueMetre {
  readonly id: string;
  /** Index in legacy's metre arrays; legacy reports matches by it. */
  readonly legacyIndex: number;
  readonly group: MetreGroup;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly frequency: MetreFrequency;
  /** Legacy usage flag (1 used, 0 not used); null outside the regular metres. */
  readonly usage: number | null;
  /**
   * Weights as legacy writes them: `/` between feet, `+` at a caesura. Hindi
   * and zamzama metres also use `(=)`, an optional long (`=(=)` in Hindi,
   * `(=)=` in zamzama; R-MTR-020, read by WP-ENG-06). Their patterns carry
   * no caesura (`+`).
   */
  readonly pattern: string;
  readonly variants: readonly MetreVariant[];
}

export interface CatalogueArtefact {
  readonly format: typeof CATALOGUE_FORMAT;
  readonly metres: readonly CatalogueMetre[];
}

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
  if (!Number.isInteger(legacyIndex) || (legacyIndex as number) < 0)
    fail(`${at} legacyIndex`, "expected a whole number from 0");
  const usage = o["usage"];
  if (usage !== null && usage !== 0 && usage !== 1) fail(`${at} usage`, "expected 0, 1 or null");
  const group = oneOf(o["group"], METRE_GROUPS, `${at} group`);
  const pattern = text(o["pattern"], `${at} pattern`);
  const fixed = group === "regular" || group === "rubai";
  if (!(fixed ? FIXED_PATTERN : SUBSTITUTABLE_PATTERN).test(pattern))
    fail(`${at} pattern`, `${JSON.stringify(pattern)} is not a ${group} pattern`);
  if ((pattern.match(/\+/g)?.length ?? 0) > 1) fail(`${at} pattern`, "more than one caesura");
  const list = o["variants"];
  if (!Array.isArray(list)) fail(`${at} variants`, "expected a list");
  const variants = list.map((x, k) => oneOf(x, METRE_VARIANTS, `${at} variants[${k}]`));
  variants.forEach((v, k) => {
    if (variants.indexOf(v) !== k) fail(`${at} variants`, `${v} repeats`);
  });
  if (variants.includes("caesura_short") && !pattern.includes("+"))
    fail(`${at} variants`, "caesura_short without a caesura");
  return {
    id: text(o["id"], `${at} id`),
    legacyIndex: legacyIndex as number,
    group,
    nameUr: text(o["nameUr"], `${at} nameUr`),
    nameEn: text(o["nameEn"], `${at} nameEn`),
    frequency: oneOf(o["frequency"], METRE_FREQUENCIES, `${at} frequency`),
    usage: usage as number | null,
    pattern,
    variants,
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
  const metres = list.map(metre);
  const seen = new Map<string, number>();
  const indices = new Set<number>();
  metres.forEach((m, i) => {
    const prev = seen.get(m.id);
    if (prev !== undefined) fail(`metre ${i}`, `id ${m.id} repeats metre ${prev}`);
    seen.set(m.id, i);
    if (indices.has(m.legacyIndex)) fail(`metre ${i}`, `legacyIndex ${m.legacyIndex} repeats`);
    indices.add(m.legacyIndex);
  });
  return { format: CATALOGUE_FORMAT, metres };
}
