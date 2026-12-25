// SPDX-License-Identifier: GPL-2.0-only
// Round trip (WP-DAT-03): the catalogue files rebuild the legacy arrays
// exactly, after the cleanings listed in the anomaly report.

import { createHash } from "node:crypto";
import type { LegacyMeters } from "./legacy.ts";
import { type Foot, joinFeet, type Metre } from "./model.ts";

/** The legacy arrays the catalogue reproduces (the varied metres are disabled in legacy). */
export interface LegacyView {
  readonly meters: readonly string[];
  readonly meterNames: readonly string[];
  readonly id: readonly number[];
  readonly usage: readonly number[];
  readonly rubaiMeters: readonly string[];
  readonly rubaiMeterNames: readonly string[];
  readonly specialMeters: readonly string[];
  readonly specialMeterNames: readonly string[];
  readonly specialMetersAfail: readonly string[];
  readonly feet: readonly string[];
  readonly feetNames: readonly string[];
}

export const legacyView = (m: LegacyMeters): LegacyView => ({
  meters: m.meters,
  meterNames: m.meterNames,
  id: m.id,
  usage: m.usage,
  rubaiMeters: m.rubaiMeters,
  rubaiMeterNames: m.rubaiMeterNames,
  specialMeters: m.specialMeters,
  specialMeterNames: m.specialMeterNames,
  specialMetersAfail: m.specialMetersAfail,
  feet: m.feet,
  feetNames: m.feetNames,
});

/**
 * Rebuilds the legacy arrays from the catalogue: the metres legacy has, with
 * `legacy_pattern` and `legacy_name` where an entry corrects legacy's. Other patterns are
 * rebuilt from the feet and caesuras, not copied from the `pattern` column.
 */
export function toLegacy(feet: readonly Foot[], metres: readonly Metre[]): LegacyView {
  const foot = new Map(feet.map((f) => [f.id, f]));
  const ordered = metres
    .filter((m) => m.legacyIndex !== null)
    .sort((a, b) => (a.legacyIndex ?? 0) - (b.legacyIndex ?? 0));
  const pattern = (m: Metre): string =>
    m.legacyPattern ??
    joinFeet(
      m.feet.map((id) => {
        const f = foot.get(id);
        if (f === undefined) throw new Error(`${m.id}: unknown foot ${id}`);
        return f.pattern;
      }),
      m.caesura,
    );
  const name = (m: Metre): string => m.legacyName ?? m.nameUr;
  const of = (...groups: string[]): Metre[] => ordered.filter((m) => groups.includes(m.group));
  const regular = of("regular");
  const rubai = of("rubai");
  const special = of("hindi", "zamzama");
  const legacyFeet = feet
    .filter((f) => f.legacyIndex !== null)
    .sort((a, b) => (a.legacyIndex ?? 0) - (b.legacyIndex ?? 0));
  return {
    meters: regular.map(pattern),
    meterNames: regular.map(name),
    id: regular.map((m) => m.legacyId ?? -1),
    usage: regular.map((m) => m.usage ?? -1),
    rubaiMeters: rubai.map(pattern),
    rubaiMeterNames: rubai.map(name),
    specialMeters: special.map(pattern),
    specialMeterNames: special.map(name),
    specialMetersAfail: special.map((m) =>
      pattern(m)
        .split("/")
        .map((p) => feet.find((f) => f.group === m.group && f.pattern === p)?.nameUr ?? "?")
        .join(" "),
    ),
    feet: legacyFeet.map((f) => f.pattern),
    feetNames: legacyFeet.map((f) => f.nameUr),
  };
}

/** SHA-256 of the view's JSON, with the fields in a fixed order. */
export function digest(v: LegacyView): string {
  const ordered = {
    meters: v.meters,
    meterNames: v.meterNames,
    id: v.id,
    usage: v.usage,
    rubaiMeters: v.rubaiMeters,
    rubaiMeterNames: v.rubaiMeterNames,
    specialMeters: v.specialMeters,
    specialMeterNames: v.specialMeterNames,
    specialMetersAfail: v.specialMetersAfail,
    feet: v.feet,
    feetNames: v.feetNames,
  };
  return createHash("sha256").update(JSON.stringify(ordered)).digest("hex");
}
