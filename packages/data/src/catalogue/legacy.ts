// SPDX-License-Identifier: GPL-2.0-only
// Reader for the legacy metre catalogue, `Models/Meters.cs` at upstream
// 058fcd6 (WP-DAT-03). The file is C# with the catalogue as parallel
// static arrays; this reads the arrays and nothing else.

/** Where the legacy file comes from, and its pinned SHA-256. */
export const METERS_URL =
  "https://raw.githubusercontent.com/sayedzeeshan/Aruuz/058fcd6/Aruuz.Website/Models/Meters.cs";
export const METERS_SHA256 = "3efe19f146f3b41998e5313a22836390742cd4e88c151897c1bf0e92c748725a";
/**
 * Digest (`roundtrip.ts`) of the cleaned legacy arrays parsed from that
 * file. The tests rebuild the arrays from data/catalogue/ and compare, so
 * the round trip is checked without the legacy file in the repository.
 */
export const LEGACY_DIGEST = "8321e8a223ef2b6b6efa9e7370fe8006749314975301cb71c735669b43dd9902";

export interface LegacyMeters {
  /** Regular metres (`meters`, `meterNames`, `id`, `usage`). */
  readonly meters: readonly string[];
  readonly meterNames: readonly string[];
  readonly id: readonly number[];
  readonly usage: readonly number[];
  /** Disabled in legacy: `numVariedMeters` is 0, so these are never searched. */
  readonly metersVaried: readonly string[];
  readonly metersVariedNames: readonly string[];
  readonly rubaiMeters: readonly string[];
  readonly rubaiMeterNames: readonly string[];
  /** Hindi (first 8) and zamzama (last 3) metres. */
  readonly specialMeters: readonly string[];
  readonly specialMeterNames: readonly string[];
  readonly specialMetersAfail: readonly string[];
  readonly feet: readonly string[];
  readonly feetNames: readonly string[];
  readonly numMeters: number;
  readonly numVariedMeters: number;
  readonly numRubaiMeters: number;
  readonly numSpecialMeters: number;
}

function body(src: string, type: "string" | "int", name: string): string {
  const re = new RegExp(`static public ${type}\\[\\] ${name}\\s*=\\s*\\{([^}]*)\\};`, "g");
  const all = [...src.matchAll(re)];
  if (all.length !== 1)
    throw new Error(`Meters.cs: expected one array ${name}, found ${all.length}`);
  const b = all[0]?.[1] ?? "";
  if (b.includes("//") || b.includes("/*")) throw new Error(`Meters.cs: comment inside ${name}`);
  return b;
}

function strings(src: string, name: string): string[] {
  const b = body(src, "string", name);
  const out: string[] = [];
  // Between literals only commas and white space are allowed.
  const rest = b.replace(/"([^"\\]*)"/g, (_, s: string) => {
    out.push(s);
    return "";
  });
  if (/[^,\s]/.test(rest)) throw new Error(`Meters.cs: unexpected text in ${name}: ${rest.trim()}`);
  return out;
}

function ints(src: string, name: string): number[] {
  const b = body(src, "int", name);
  const parts = b.split(",").map((s) => s.trim());
  if (parts.some((p) => !/^-?\d+$/.test(p))) throw new Error(`Meters.cs: non-integer in ${name}`);
  return parts.map(Number);
}

function scalar(src: string, name: string): number {
  const m = [...src.matchAll(new RegExp(`static public int ${name}\\s*=\\s*(-?\\d+);`, "g"))];
  if (m.length !== 1) throw new Error(`Meters.cs: expected one ${name}`);
  return Number(m[0]?.[1]);
}

export function parseMeters(source: string): LegacyMeters {
  const src = source.replace(/^\uFEFF/, "");
  const m: LegacyMeters = {
    meters: strings(src, "meters"),
    meterNames: strings(src, "meterNames"),
    id: ints(src, "id"),
    usage: ints(src, "usage"),
    metersVaried: strings(src, "metersVaried"),
    metersVariedNames: strings(src, "metersVeriedNames"),
    rubaiMeters: strings(src, "rubaiMeters"),
    rubaiMeterNames: strings(src, "rubaiMeterNames"),
    specialMeters: strings(src, "specialMeters"),
    specialMeterNames: strings(src, "specialMeterNames"),
    specialMetersAfail: strings(src, "specialMetersAfail"),
    feet: strings(src, "feet"),
    feetNames: strings(src, "feetNames"),
    numMeters: scalar(src, "numMeters"),
    numVariedMeters: scalar(src, "numVariedMeters"),
    numRubaiMeters: scalar(src, "numRubaiMeters"),
    numSpecialMeters: scalar(src, "numSpecialMeters"),
  };
  const same = (what: string, ...ls: number[]): void => {
    if (new Set(ls).size !== 1)
      throw new Error(`Meters.cs: ${what} lengths differ: ${ls.join(", ")}`);
  };
  same("regular", m.numMeters, m.meters.length, m.meterNames.length, m.id.length, m.usage.length);
  same("varied", m.metersVaried.length, m.metersVariedNames.length);
  if (m.numVariedMeters < 0 || m.numVariedMeters > m.metersVaried.length)
    throw new Error(
      `Meters.cs: numVariedMeters ${m.numVariedMeters} is outside 0–${m.metersVaried.length}`,
    );
  same("rubai", m.numRubaiMeters, m.rubaiMeters.length, m.rubaiMeterNames.length);
  same(
    "special",
    m.numSpecialMeters,
    m.specialMeters.length,
    m.specialMeterNames.length,
    m.specialMetersAfail.length,
  );
  same("feet", m.feet.length, m.feetNames.length);
  return m;
}

/** A legacy value the export changes, listed in the anomaly report (L-26). */
export interface Cleaning {
  readonly where: string;
  readonly before: string;
  readonly after: string;
}

/**
 * The only edits made to legacy values: names lose surrounding white
 * space. Everything else is exported as it is, and anomalies are listed.
 */
export function cleanLegacy(m: LegacyMeters): { meters: LegacyMeters; cleanings: Cleaning[] } {
  const cleanings: Cleaning[] = [];
  const trim = (name: string, xs: readonly string[]): string[] =>
    xs.map((x, i) => {
      const t = x.trim();
      if (t !== x) cleanings.push({ where: `${name}[${i}]`, before: x, after: t });
      return t;
    });
  return {
    meters: {
      ...m,
      meterNames: trim("meterNames", m.meterNames),
      rubaiMeterNames: trim("rubaiMeterNames", m.rubaiMeterNames),
      specialMeterNames: trim("specialMeterNames", m.specialMeterNames),
      specialMetersAfail: trim("specialMetersAfail", m.specialMetersAfail),
      feetNames: trim("feetNames", m.feetNames),
    },
    cleanings,
  };
}
