// SPDX-License-Identifier: GPL-2.0-only
// The metre catalogue files, data/catalogue/feet.tsv and metres.tsv
// (architecture document App. B, "Metre catalogue"; WP-DAT-03).

export const GROUPS = ["regular", "rubai", "hindi", "zamzama"] as const;
export type Group = (typeof GROUPS)[number];
export const FREQUENCIES = ["common", "occasional", "rare"] as const;
export type Frequency = (typeof FREQUENCIES)[number];
export const VARIANTS = ["final_short", "caesura_short"] as const;
export type Variant = (typeof VARIANTS)[number];

export interface Foot {
  readonly id: string;
  /** Index in the legacy `feet` array; null for the Hindi and zamzama feet. */
  readonly legacyIndex: number | null;
  /** `regular` feet serve regular and rubai metres. */
  readonly group: "regular" | "hindi" | "zamzama";
  readonly pattern: string;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly note: string;
}

export interface Metre {
  readonly id: string;
  /** Index in legacy's combined search order: regular, rubai, then special; null for a metre legacy lacks. */
  readonly legacyIndex: number | null;
  /** The metre ID legacy reports (`Meters.id`; -2 for rubai; -2 - k for special); null with `legacyIndex`. */
  readonly legacyId: number | null;
  readonly group: Group;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly aliases: readonly string[];
  /** ID of the family's first metre; variants within a family are never an error. */
  readonly family: string;
  readonly zihafat: readonly string[];
  readonly frequency: Frequency;
  readonly feet: readonly string[];
  /** Foot counts after which a caesura falls. */
  readonly caesura: readonly number[];
  /** Legacy notation: feet separated by `/`, `+` at a caesura. */
  readonly pattern: string;
  readonly variants: readonly Variant[];
  /** Legacy `usage` flag; null outside legacy's regular metres. */
  readonly usage: number | null;
  /** Legacy's own pattern, where `pattern` corrects it; the parity profile uses it. */
  readonly legacyPattern: string | null;
  /** Legacy's own Urdu name, where `nameUr` corrects it; only the round trip uses it. */
  readonly legacyName: string | null;
  /** The entry the improved profile uses in this one's place; parity keeps both (R-MTR-040). */
  readonly supersededBy: string | null;
  readonly examples: readonly string[];
  /** Lint findings accepted for a legacy entry, each explained in `note`. */
  readonly waive: readonly string[];
  readonly note: string;
}

export const FOOT_COLUMNS = [
  "id",
  "legacy_index",
  "group",
  "pattern",
  "name_ur",
  "name_en",
  "note",
] as const;

export const METRE_COLUMNS = [
  "id",
  "legacy_index",
  "legacy_id",
  "group",
  "name_ur",
  "name_en",
  "aliases",
  "family",
  "zihafat",
  "frequency",
  "feet",
  "caesura",
  "pattern",
  "variants",
  "usage",
  "legacy_pattern",
  "legacy_name",
  "superseded_by",
  "examples",
  "waive",
  "note",
] as const;

const list = (xs: readonly (string | number)[]): string => xs.join("|");
const unlist = (s: string): string[] => (s === "" ? [] : s.split("|"));
const int = (s: string, what: string): number => {
  if (!/^-?\d+$/.test(s)) throw new Error(`${what}: not an integer: "${s}"`);
  return Number(s);
};

export function footLine(f: Foot): string {
  return [f.id, f.legacyIndex ?? "", f.group, f.pattern, f.nameUr, f.nameEn, f.note].join("\t");
}

export function metreLine(m: Metre): string {
  return [
    m.id,
    m.legacyIndex ?? "",
    m.legacyId ?? "",
    m.group,
    m.nameUr,
    m.nameEn,
    list(m.aliases),
    m.family,
    list(m.zihafat),
    m.frequency,
    list(m.feet),
    list(m.caesura),
    m.pattern,
    list(m.variants),
    m.usage ?? "",
    m.legacyPattern ?? "",
    m.legacyName ?? "",
    m.supersededBy ?? "",
    list(m.examples),
    list(m.waive),
    m.note,
  ].join("\t");
}

function rows(text: string, columns: readonly string[], file: string): string[][] {
  if (text.includes("\r")) throw new Error(`${file}: CR line ending`);
  if (text.startsWith("\uFEFF")) throw new Error(`${file}: byte-order mark`);
  if (!text.endsWith("\n")) throw new Error(`${file}: no final newline`);
  const lines = text.slice(0, -1).split("\n");
  if (lines[0] !== columns.join("\t")) throw new Error(`${file}: header differs`);
  return lines.slice(1).map((l, i) => {
    const cells = l.split("\t");
    if (cells.length !== columns.length)
      throw new Error(`${file}:${i + 2}: ${cells.length} columns, expected ${columns.length}`);
    return cells;
  });
}

/** Parses feet.tsv. Enumerations are checked by the lint, not here. */
export function readFeet(text: string, file = "feet.tsv"): Foot[] {
  return rows(text, FOOT_COLUMNS, file).map((c, i) => ({
    id: c[0] ?? "",
    legacyIndex: c[1] === "" ? null : int(c[1] ?? "", `${file}:${i + 2} legacy_index`),
    group: (c[2] ?? "") as Foot["group"],
    pattern: c[3] ?? "",
    nameUr: c[4] ?? "",
    nameEn: c[5] ?? "",
    note: c[6] ?? "",
  }));
}

export function readMetres(text: string, file = "metres.tsv"): Metre[] {
  return rows(text, METRE_COLUMNS, file).map((c, i) => {
    const at = `${file}:${i + 2}`;
    return {
      id: c[0] ?? "",
      legacyIndex: c[1] === "" ? null : int(c[1] ?? "", `${at} legacy_index`),
      legacyId: c[2] === "" ? null : int(c[2] ?? "", `${at} legacy_id`),
      group: (c[3] ?? "") as Group,
      nameUr: c[4] ?? "",
      nameEn: c[5] ?? "",
      aliases: unlist(c[6] ?? ""),
      family: c[7] ?? "",
      zihafat: unlist(c[8] ?? ""),
      frequency: (c[9] ?? "") as Frequency,
      feet: unlist(c[10] ?? ""),
      caesura: unlist(c[11] ?? "").map((s) => int(s, `${at} caesura`)),
      pattern: c[12] ?? "",
      variants: unlist(c[13] ?? "") as Variant[],
      usage: c[14] === "" ? null : int(c[14] ?? "", `${at} usage`),
      legacyPattern: c[15] || null,
      legacyName: c[16] || null,
      supersededBy: c[17] || null,
      examples: unlist(c[18] ?? ""),
      waive: unlist(c[19] ?? ""),
      note: c[20] ?? "",
    };
  });
}

export const feetFile = (feet: readonly Foot[]): string =>
  `${[FOOT_COLUMNS.join("\t"), ...feet.map(footLine)].join("\n")}\n`;
export const metresFile = (metres: readonly Metre[]): string =>
  `${[METRE_COLUMNS.join("\t"), ...metres.map(metreLine)].join("\n")}\n`;

/** Pattern of feet joined as legacy writes it: `/` between feet, `+` at a caesura. */
export function joinFeet(patterns: readonly string[], caesura: readonly number[]): string {
  return patterns.map((p, i) => (i === 0 ? p : `${caesura.includes(i) ? "+" : "/"}${p}`)).join("");
}

const SIZES: ReadonlyMap<string, number> = new Map([
  ["مربع", 2],
  ["مسدس", 3],
  ["مثمن", 4],
  ["murabba", 2],
  ["musaddas", 3],
  ["musamman", 4],
]);
/**
 * Feet to a misra by the size word of a name or ID, twice as many if it says
 * doubled (مضاعف); null without a size word.
 */
export function namedSize(name: string): number | null {
  const words = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u);
  const size = words.map((w) => SIZES.get(w)).find((n) => n !== undefined);
  if (size === undefined) return null;
  return words.includes("مضاعف") || words.includes("muzaaf") ? size * 2 : size;
}

/** Weights only: the pattern without foot and caesura marks. */
export const weights = (pattern: string): string => pattern.replace(/[/+]/g, "");
