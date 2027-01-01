// SPDX-License-Identifier: GPL-2.0-only
// Catalogue lint L-20–L-27 and the sanity checks of R-MTR-040
// (architecture document App. B, "Lint rules"; WP-DAT-03).

import {
  type Foot,
  FREQUENCIES,
  GROUPS,
  joinFeet,
  type Metre,
  namedSize,
  VARIANTS,
  weights,
} from "./model.ts";

export interface Issue {
  /** Rule ID; R-MTR-040 findings add the check, as in `waive` (`R-MTR-040:final-short`). */
  readonly rule: string;
  /** `waived`: a known legacy case, accepted by the entry's `waive` list. */
  readonly level: "error" | "warning" | "waived";
  readonly id: string;
  readonly message: string;
}

export interface LintOptions {
  /** Line IDs of the golden corpus (L-24). */
  readonly golden?: ReadonlySet<string>;
  /** L-25 is an error instead of a warning: to turn on once the metres have their examples (#148). */
  readonly launch?: boolean;
}

/** Findings an entry may waive; a waiver must name one of these. */
export const WAIVABLE = [
  "L-23",
  "R-MTR-040:three-shorts",
  "R-MTR-040:final-short",
  "R-MTR-040:caesura-edge",
  "R-MTR-040:rubai-shape",
  "R-MTR-040:duplicate",
] as const;

const ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const FIXED = /^[-=]+$/;
const SPECIAL = /^(?:[-=]|\([-=]\))+$/;

export function lintCatalogue(
  feet: readonly Foot[],
  metres: readonly Metre[],
  opts: LintOptions = {},
): Issue[] {
  const out: Issue[] = [];
  const err = (rule: string, id: string, message: string): void => {
    out.push({ rule, level: "error", id, message });
  };

  // Feet (L-20, L-27).
  const foot = new Map<string, Foot>();
  const legacyFeet = new Set<number>();
  for (const f of feet) {
    if (!ID.test(f.id)) err("L-27", f.id, "foot ID is not kebab-case");
    if (foot.has(f.id)) err("L-27", f.id, "duplicate foot ID");
    foot.set(f.id, f);
    if (!["regular", "hindi", "zamzama"].includes(f.group)) err("L-27", f.id, `group "${f.group}"`);
    if (!(f.group === "regular" ? FIXED : SPECIAL).test(f.pattern))
      err("L-20", f.id, `foot pattern "${f.pattern}"`);
    if (f.nameUr === "") err("L-27", f.id, "no Urdu name");
    if (f.legacyIndex !== null) {
      if (f.group !== "regular") err("L-27", f.id, "only regular feet come from the legacy table");
      if (legacyFeet.has(f.legacyIndex)) err("L-27", f.id, "duplicate legacy_index");
      legacyFeet.add(f.legacyIndex);
    }
  }

  // Metres.
  const ids = new Set<string>();
  const legacyIndex = new Set<number>();
  const all = new Set(metres.map((m) => m.id));
  const found = new Map<string, Set<string>>();
  const finding = (m: Metre, code: string, message: string): void => {
    (found.get(m.id) ?? found.set(m.id, new Set()).get(m.id))?.add(code);
    out.push({
      rule: code,
      level: m.waive.includes(code) ? "waived" : "error",
      id: m.id,
      message,
    });
  };

  for (const m of metres) {
    if (ids.has(m.id)) err("L-22", m.id, "duplicate metre ID");
    ids.add(m.id);
    if (!ID.test(m.id)) err("L-27", m.id, "metre ID is not kebab-case");
    if (m.legacyIndex !== null) {
      if (legacyIndex.has(m.legacyIndex)) err("L-27", m.id, "duplicate legacy_index");
      legacyIndex.add(m.legacyIndex);
    }
    if ((m.legacyId === null) !== (m.legacyIndex === null))
      err("L-27", m.id, "legacy_id is set exactly with legacy_index");
    if (m.legacyPattern !== null) {
      if (m.legacyIndex === null) err("L-27", m.id, "legacy_pattern without a legacy_index");
      if (m.legacyPattern === m.pattern) err("L-27", m.id, "legacy_pattern is the pattern");
      const fine = m.group === "hindi" || m.group === "zamzama" ? SPECIAL : FIXED;
      if (m.legacyPattern.split(/[/+]/).some((p) => !fine.test(p)))
        err("L-20", m.id, `legacy_pattern "${m.legacyPattern}"`);
      if (m.note === "") err("L-27", m.id, "legacy_pattern without a note");
    }
    if (m.legacyName !== null) {
      if (m.legacyIndex === null) err("L-27", m.id, "legacy_name without a legacy_index");
      if (m.legacyName === m.nameUr) err("L-27", m.id, "legacy_name is the name");
      if (m.note === "") err("L-27", m.id, "legacy_name without a note");
    }
    if (m.supersededBy !== null) {
      const by = metres.find((x) => x.id === m.supersededBy);
      if (by === undefined || by.supersededBy !== null || by.group !== m.group)
        err("L-27", m.id, `superseded_by "${m.supersededBy}" is not a current ${m.group} metre`);
      else if (weights(by.pattern) !== weights(m.pattern))
        err("L-27", m.id, `superseded_by "${m.supersededBy}" has other weights`);
      else if (by.family !== m.family)
        err("L-27", m.id, `not in the family of "${m.supersededBy}"`);
      else if (!by.aliases.includes(m.nameUr) && by.nameUr !== m.nameUr)
        err("L-27", m.id, `its name is not an alias of "${m.supersededBy}"`);
      // Only the parity profile reads a superseded entry.
      if (m.legacyIndex === null) err("L-27", m.id, "superseded, yet legacy does not have it");
    }
    if (!GROUPS.includes(m.group)) err("L-27", m.id, `group "${m.group}"`);
    if (!FREQUENCIES.includes(m.frequency)) err("L-27", m.id, `frequency "${m.frequency}"`);
    for (const v of m.variants) if (!VARIANTS.includes(v)) err("L-27", m.id, `variant "${v}"`);
    if (m.variants.includes("caesura_short") && m.caesura.length === 0)
      err("L-27", m.id, "caesura_short without a caesura");
    if (m.nameUr === "") err("L-27", m.id, "no Urdu name");
    if (!all.has(m.family)) err("L-27", m.id, `family "${m.family}" is not a metre`);
    if ((m.usage !== null) !== (m.group === "regular" && m.legacyIndex !== null))
      err("L-27", m.id, "usage is set exactly for legacy's regular metres");
    if (m.usage !== null && m.usage !== 0 && m.usage !== 1) err("L-27", m.id, "usage is 0 or 1");

    // L-20: notation.
    const special = m.group === "hindi" || m.group === "zamzama";
    const parts = m.pattern.split(/[/+]/);
    if (parts.some((p) => !(special ? SPECIAL : FIXED).test(p)))
      err("L-20", m.id, `pattern "${m.pattern}"`);

    // L-21: feet, joined with the caesuras, give the pattern.
    const pats: string[] = [];
    for (const id of m.feet) {
      const f = foot.get(id);
      if (f === undefined) err("L-21", m.id, `unknown foot "${id}"`);
      else {
        if ((f.group === "regular") === special) err("L-21", m.id, `foot "${id}" is ${f.group}`);
        pats.push(f.pattern);
      }
    }
    const sorted = m.caesura.every(
      (c, i) => c > 0 && c < m.feet.length && c > (m.caesura[i - 1] ?? 0),
    );
    if (!sorted) err("L-21", m.id, `caesura "${m.caesura.join("|")}"`);
    if (pats.length === m.feet.length && sorted && joinFeet(pats, m.caesura) !== m.pattern)
      err("L-21", m.id, `feet give "${joinFeet(pats, m.caesura)}", pattern is "${m.pattern}"`);

    // R-MTR-040: the size a name or ID gives is the number of feet. No waiver:
    // the site counts a couplet's feet from them (#262).
    for (const name of [m.nameUr, m.nameEn, m.id]) {
      const size = namedSize(name);
      if (size === null || size === m.feet.length) continue;
      err("R-MTR-040:feet-count", m.id, `"${name}" says ${size} feet, it has ${m.feet.length}`);
      break;
    }

    // L-24, L-25: examples.
    for (const e of m.examples)
      if (!(opts.golden?.has(e) ?? false))
        err("L-24", m.id, `example "${e}" not in the golden corpus`);
    if (m.examples.length < 2)
      out.push({
        rule: "L-25",
        level: opts.launch === true ? "error" : "warning",
        id: m.id,
        message: `${m.examples.length} examples`,
      });

    // R-MTR-040: sanity of the pattern itself.
    const w = weights(m.pattern).replace(/[()]/g, "");
    if (w.includes("---")) finding(m, "R-MTR-040:three-shorts", "three shorts in a row");
    if (w.endsWith("-")) finding(m, "R-MTR-040:final-short", "ends in a short");
    if (/^\+|\+$|\+[/+]|\/\+/.test(m.pattern))
      finding(m, "R-MTR-040:caesura-edge", "caesura at the start or end, or doubled");
    if (m.group === "rubai" && !/^==.*=$/.test(w))
      finding(m, "R-MTR-040:rubai-shape", "a rubai pattern starts with two longs and ends in one");
    for (const c of m.waive)
      if (!(WAIVABLE as readonly string[]).includes(c)) err("L-27", m.id, `cannot waive "${c}"`);
  }

  // L-23 (same group) and R-MTR-040 duplicates (another name, any group).
  for (let i = 0; i < metres.length; i++) {
    for (let j = i + 1; j < metres.length; j++) {
      const a = metres[i];
      const b = metres[j];
      if (a === undefined || b === undefined || weights(a.pattern) !== weights(b.pattern)) continue;
      // Settled: the improved profile uses only one of the two.
      if (a.supersededBy === b.id || b.supersededBy === a.id) continue;
      for (const [x, y] of [
        [a, b],
        [b, a],
      ] as const) {
        if (a.group === b.group) finding(x, "L-23", `same pattern as ${y.id} in group ${a.group}`);
        if (a.nameUr !== b.nameUr)
          finding(x, "R-MTR-040:duplicate", `same pattern as ${y.id} under another name`);
      }
    }
  }

  // L-26: a waiver must be explained and still needed.
  for (const m of metres) {
    if (m.waive.length > 0 && m.note === "") err("L-26", m.id, "waiver without a note");
    for (const c of m.waive)
      if (!(found.get(m.id)?.has(c) ?? false)) err("L-26", m.id, `waiver "${c}" no longer needed`);
  }
  return out;
}

export const errors = (issues: readonly Issue[]): Issue[] =>
  issues.filter((i) => i.level === "error");
