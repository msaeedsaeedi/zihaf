// SPDX-License-Identifier: GPL-2.0-only
// Legacy arrays → catalogue rows (WP-DAT-03). Values are exported as they
// are; anomalies are listed (L-26), and the few legacy entries that break a
// catalogue check carry an explicit waiver with a note.

import type { LegacyMeters } from "./legacy.ts";
import { type Foot, type Group, type Metre, joinFeet } from "./model.ts";

/** Romanised IDs of the 32 legacy feet, by legacy index (ā → aa, ī → ii, ū → uu). */
const FOOT_IDS = [
  "mafuulun",
  "mustafilun",
  "mafuul",
  "filun",
  "faailaatun",
  "faailaatu",
  "faailun",
  "muftailun",
  "fil",
  "fi",
  "mafaaiilun",
  "mafaaiil",
  "fauulun",
  "mafaailun",
  "fauul",
  "faal",
  "failaatun",
  "mutafaailun",
  "failaat",
  "failun",
  "mafaailaatun",
  "mafuulaatu",
  "mufaaalatun",
  "mustafilaan",
  "faailaataan",
  "muftailaan",
  "mafaaiilaan",
  "mafaailaan",
  "failaataan",
  "mutafaailaan",
  "mafaailaataan",
  "mufaaalataan",
];

/**
 * Feet of the Hindi and zamzama metres. Legacy has no foot table for them;
 * their names come from `specialMetersAfail` (`Meters.cs:433`). `(=)` is a
 * long that may be two shorts (R-MTR-020).
 */
export const SPECIAL_FEET: readonly Foot[] = [
  { id: "hindi-filun", group: "hindi", pattern: "=(=)", nameUr: "فعلن", nameEn: "filun" },
  { id: "hindi-filun-final", group: "hindi", pattern: "==", nameUr: "فعلن", nameEn: "filun" },
  { id: "hindi-fa", group: "hindi", pattern: "=", nameUr: "فع", nameEn: "fa" },
  { id: "zamzama-filun", group: "zamzama", pattern: "(=)=", nameUr: "فعلن", nameEn: "filun" },
  {
    id: "zamzama-final",
    group: "zamzama",
    pattern: "(=)",
    nameUr: "فعلن",
    nameEn: "filun",
    note: "One long, yet legacy names it فعلن, not فع (L-26).",
  },
].map((f) => ({ legacyIndex: null, note: "", ...f }) as Foot);

/** Words of the legacy metre names, romanised for IDs and English names. */
const WORDS: ReadonlyMap<string, string> = new Map([
  ["ابتر", "abtar"],
  ["اثرم", "asram"],
  ["اثلم", "aslam"],
  ["اخرب", "akhrab"],
  ["اخرم", "akhram"],
  ["اشتر", "ashtar"],
  ["بسیط", "basit"],
  ["جدید", "jadid"],
  ["جمیل", "jamil"],
  ["خفیف", "khafif"],
  ["رجز", "rajaz"],
  ["رمل", "ramal"],
  ["زمزمہ", "zamzama"],
  ["سالم", "salim"],
  ["سریع", "sari"],
  ["طویل", "tavil"],
  ["قریب", "qarib"],
  ["کامل", "kamil"],
  ["متدارک", "mutadarik"],
  ["متقارب", "mutaqarib"],
  ["مثمن", "musamman"],
  ["مجبوب", "majbub"],
  ["مجتث", "mujtass"],
  ["محجوف", "mahjuf"],
  ["محذوف", "mahzuf"],
  ["مخبون", "makhbun"],
  ["مخلع", "mukhalla"],
  ["مدید", "madid"],
  ["مربع", "murabba"],
  ["مسدس", "musaddas"],
  ["مسکن", "musakkan"],
  ["مشاکل", "mushakil"],
  ["مشکول", "mashkul"],
  ["مضارع", "muzare"],
  ["مضاعف", "muzaaf"],
  ["مطوی", "matvi"],
  ["مقبوض", "maqbuz"],
  ["مقتضب", "muqtazab"],
  ["مقطوع", "maqtu"],
  ["مقطوف", "maqtuf"],
  ["مکسوف", "maksuf"],
  ["مکفوف", "makfuf"],
  ["منحور", "manhur"],
  ["منسرح", "munsareh"],
  ["وافر", "vafir"],
  ["ہزج", "hazaj"],
  ["ہندی", "hindi"],
]);
const SIZES = new Set(["musamman", "musaddas", "murabba"]);

/** Romanised words of a legacy name, without بحر and without diacritics. */
export function nameWords(name: string): string[] {
  return name
    .replace(/\p{M}/gu, "")
    .split(/[\s/]+/)
    .filter((w) => w !== "" && w !== "بحر")
    .map((w) => {
      const r = WORDS.get(w);
      if (r === undefined) throw new Error(`no romanisation for "${w}" in "${name}"`);
      return r;
    });
}

interface Known {
  readonly waive: readonly string[];
  readonly note: (id: (legacyIndex: number) => string) => string;
}

/**
 * Legacy entries that break a catalogue check, by legacy index. They stay
 * for parity; each carries the waiver the lint requires (R-MTR-040, L-26).
 */
const KNOWN: ReadonlyMap<number, Known> = new Map<number, Known>([
  [
    0,
    {
      waive: [],
      note: () =>
        "The handbook allows no extra final short here (R-MTR-002, A7); parity still does.",
    },
  ],
  [3, { waive: [], note: () => "Another tool names this pattern مقتضب مثمن مطوی مقطوع (B2)." }],
  [
    31,
    {
      waive: ["L-23", "R-MTR-040:duplicate"],
      note: (id) => `Same weights as ${id(63)}, which has no caesura; both kept for parity.`,
    },
  ],
  [
    63,
    {
      waive: ["L-23", "R-MTR-040:duplicate"],
      note: (id) => `Same weights as ${id(31)}, which has a caesura; both kept for parity.`,
    },
  ],
  [
    78,
    {
      waive: ["R-MTR-040:final-short"],
      note: () => "Ends in مفعولاتُ (===-), a final short; kept for parity.",
    },
  ],
  [
    84,
    {
      waive: ["R-MTR-040:final-short"],
      note: () => "Ends in مفعولاتُ (===-), a final short; kept for parity.",
    },
  ],
  [
    117,
    {
      waive: ["L-23"],
      note: (id) => `Legacy repeats this metre as ${id(120)} (same name and pattern).`,
    },
  ],
  [
    120,
    {
      waive: ["L-23"],
      note: (id) => `Repeats ${id(117)} (same name and pattern); kept so parity lists both.`,
    },
  ],
  [
    122,
    {
      waive: ["L-23", "R-MTR-040:duplicate"],
      note: (id) => `Same pattern as ${id(126)} under another name.`,
    },
  ],
  [
    126,
    {
      waive: ["L-23", "R-MTR-040:duplicate"],
      note: (id) => `Same pattern as ${id(122)} under another name.`,
    },
  ],
  [
    127,
    {
      waive: [],
      note: (id) =>
        `Legacy gives it the ID of ${id(65)} (103), an unrelated metre; its own family here.`,
    },
  ],
]);

/** ہزج مثمن سالم: the one metre without an extra final short [R1; R39]. */
const NO_FINAL_SHORT = new Set([0]);

/** Regular metres that leave the family legacy's shared ID would put them in. */
const OWN_FAMILY = new Set([127]);

const ALIASES: ReadonlyMap<number, readonly string[]> = new Map([[3, ["مقتضب مثمن مطوی مقطوع"]]]);

export interface Exported {
  readonly feet: Foot[];
  readonly metres: Metre[];
}

interface Raw {
  readonly legacyIndex: number;
  readonly legacyId: number;
  readonly group: Group;
  readonly name: string;
  readonly pattern: string;
  readonly usage: number | null;
}

export function exportCatalogue(m: LegacyMeters): Exported {
  if (m.feet.length !== FOOT_IDS.length) throw new Error(`expected ${FOOT_IDS.length} feet`);
  // Legacy searches the first numVariedMeters of metersVaried; the export
  // keeps none of them, so it is only right while legacy searches none.
  if (m.numVariedMeters !== 0)
    throw new Error(
      `numVariedMeters is ${m.numVariedMeters}; the export assumes legacy searches no varied metre`,
    );
  const feet: Foot[] = [
    ...m.feet.map((pattern, i) => ({
      id: FOOT_IDS[i] ?? "",
      legacyIndex: i,
      group: "regular" as const,
      pattern,
      nameUr: m.feetNames[i] ?? "",
      nameEn: FOOT_IDS[i] ?? "",
      note: "",
    })),
    ...SPECIAL_FEET,
  ];

  const raws: Raw[] = [];
  m.meters.forEach((p, i) =>
    raws.push({
      legacyIndex: i,
      legacyId: m.id[i] ?? 0,
      group: "regular",
      name: m.meterNames[i] ?? "",
      pattern: p,
      usage: m.usage[i] ?? 0,
    }),
  );
  const r0 = m.numMeters + m.numVariedMeters;
  m.rubaiMeters.forEach((p, i) =>
    raws.push({
      legacyIndex: r0 + i,
      legacyId: -2,
      group: "rubai",
      name: m.rubaiMeterNames[i] ?? "",
      pattern: p,
      usage: null,
    }),
  );
  const s0 = r0 + m.numRubaiMeters;
  m.specialMeters.forEach((p, i) => {
    const name = m.specialMeterNames[i] ?? "";
    // Legacy treats special metres after the eighth as zamzama (Scansion.cs:4327).
    const group: Group = i > 7 ? "zamzama" : "hindi";
    if (nameWords(name)[0] !== group)
      throw new Error(`special metre ${i}: name "${name}" is not ${group}`);
    raws.push({ legacyIndex: s0 + i, legacyId: -2 - i, group, name, pattern: p, usage: null });
  });

  // IDs: romanised name; repeated names are numbered in legacy order.
  const seen = new Map<string, number>();
  const ids = raws.map((r) => {
    const base = [...(r.group === "rubai" ? ["rubai"] : []), ...nameWords(r.name)].join("-");
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
  const idOf = (legacyIndex: number): string => {
    const k = raws.findIndex((r) => r.legacyIndex === legacyIndex);
    if (k < 0) throw new Error(`no metre at legacy index ${legacyIndex}`);
    return ids[k] ?? "";
  };

  // Families: regular metres sharing a legacy ID; all rubai metres; each special metre.
  const familyByLegacyId = new Map<number, string>();
  let rubaiFamily = "";
  const families = raws.map((r, k) => {
    const id = ids[k] ?? "";
    if (r.group === "rubai") return (rubaiFamily ||= id);
    if (r.group !== "regular" || OWN_FAMILY.has(r.legacyIndex)) return id;
    const f = familyByLegacyId.get(r.legacyId);
    if (f !== undefined) return f;
    familyByLegacyId.set(r.legacyId, id);
    return id;
  });

  const metres = raws.map((r, k): Metre => {
    const pool = feet.filter((f) =>
      r.group === "hindi" || r.group === "zamzama" ? f.group === r.group : f.group === "regular",
    );
    const parts = r.pattern.split(/[/+]/);
    const footIds = parts.map((p) => {
      const f = pool.find((x) => x.pattern === p);
      if (f === undefined) throw new Error(`metre ${r.legacyIndex}: no ${r.group} foot "${p}"`);
      return f.id;
    });
    const caesura: number[] = [];
    let count = 0;
    for (const ch of r.pattern) {
      if (ch === "/") count++;
      if (ch === "+") caesura.push(++count);
    }
    if (joinFeet(parts, caesura) !== r.pattern)
      throw new Error(`metre ${r.legacyIndex}: bad split`);
    const words = nameWords(r.name);
    // Name: [hindi | zamzama] bahr [size] zihafat…
    let z = r.group === "hindi" || r.group === "zamzama" ? 2 : 1;
    if (SIZES.has(words[z] ?? "")) z++;
    const known = KNOWN.get(r.legacyIndex);
    const en = words.join(" ");
    return {
      id: ids[k] ?? "",
      legacyIndex: r.legacyIndex,
      legacyId: r.legacyId,
      group: r.group,
      nameUr: r.name,
      nameEn: `${en.charAt(0).toUpperCase()}${en.slice(1)}${r.group === "rubai" ? " (rubai)" : ""}`,
      aliases: ALIASES.get(r.legacyIndex) ?? [],
      family: families[k] ?? "",
      zihafat: words.slice(z).filter((w) => w !== "salim"),
      // OQ-14 default: legacy's usage flag; only regular metres have one.
      frequency: r.usage === 0 ? "rare" : "common",
      feet: footIds,
      caesura,
      pattern: r.pattern,
      variants: [
        ...(NO_FINAL_SHORT.has(r.legacyIndex) ? [] : ["final_short" as const]),
        ...(caesura.length > 0 ? ["caesura_short" as const] : []),
      ],
      usage: r.usage,
      legacyPattern: null,
      legacyName: null,
      supersededBy: null,
      examples: [],
      waive: known?.waive ?? [],
      note: known?.note(idOf) ?? "",
    };
  });

  // Hindi and zamzama names must reproduce legacy's explicit lists.
  metres.forEach((x) => {
    if (x.group !== "hindi" && x.group !== "zamzama") return;
    const afail = x.feet.map((f) => feet.find((y) => y.id === f)?.nameUr).join(" ");
    const want = m.specialMetersAfail[(x.legacyIndex ?? -1) - s0];
    if (afail !== want) throw new Error(`metre ${x.id}: feet names "${afail}", legacy "${want}"`);
  });
  return { feet, metres };
}
