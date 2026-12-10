// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-05, part 2: the improved matcher on every reading path of the
// oracle fixture (packages/engine/test/fixtures/metre.jsonl). Two checks:
//
// 1. It agrees with a plain string implementation of the improved
//    definition, written here from data/catalogue/metres.tsv and the rule
//    entries, not from the engine.
// 2. Where it differs from legacy (the oracle's answers), each difference
//    is one the rule entries document for the improved profile.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { improvedCatalogue, matchImproved, PLAIN } from "@zihaf/engine";
import { catalogueArtefact, type Metre, readMetres } from "../src/catalogue/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const METRES = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const CAT = improvedCatalogue(catalogueArtefact(METRES));
const FIXED = METRES.filter((m) => m.group === "regular" || m.group === "rubai");

interface Path {
  readonly codes: string[];
  readonly meters: number[];
}
const paths: Path[] = readFileSync(
  join(ROOT, "packages", "engine", "test", "fixtures", "metre.jsonl"),
  "utf8",
)
  .replace(/\n$/, "")
  .split("\n")
  .flatMap((l) => (JSON.parse(l) as { results?: Path[] }).results ?? [])
  .filter((p) => p.meters.some((m) => m < 141));

const lattice = (codes: readonly string[]) =>
  codes.map((c) => [
    { from: PLAIN, to: PLAIN, weights: Array.from(c) as ("=" | "-" | "x")[], cost: 0 },
  ]);

/** Offsets of the word boundaries inside the line (all plain here). */
const boundaries = (codes: readonly string[]): Set<number> => {
  const out = new Set<number>();
  let at = 0;
  for (const c of codes.slice(0, -1)) out.add((at += c.length));
  return out;
};

interface Form {
  readonly name: string;
  readonly weights: string;
  /** Where the caesura falls, as a syllable count, if the metre has one. */
  readonly cut: number | undefined;
  readonly cost: number;
}

/** The improved forms of a metre (R-MTR-001..004), from the TSV pattern. */
function formsOf(m: Metre, allVariants = false): Form[] {
  const plain = m.pattern.replaceAll("/", "");
  const c = plain.indexOf("+");
  const base = plain.replace("+", "");
  const cut = c >= 0 ? c : undefined;
  const final = allVariants || m.variants.includes("final_short");
  const atCaesura = c >= 0 && (allVariants || m.variants.includes("caesura_short"));
  const out: Form[] = [{ name: "as-written", weights: base, cut, cost: 0 }];
  if (final) out.push({ name: "final-short", weights: `${base}-`, cut, cost: 1 });
  if (atCaesura) {
    const split = `${base.slice(0, c)}-${base.slice(c)}`;
    out.push({ name: "caesura-short", weights: split, cut: c + 1, cost: 1 });
    if (final) out.push({ name: "both", weights: `${split}-`, cut: c + 1, cost: 2 });
  }
  return out;
}

const fits = (code: string, f: Form, ends: Set<number>, caesura = true): boolean =>
  code.length === f.weights.length &&
  Array.from(code).every((w, k) => w === "x" || w === f.weights[k]) &&
  (!caesura || f.cut === undefined || ends.has(f.cut));

/** Search order (R-MTR-050): used regular, unused regular, rubai. */
const rank = (m: Metre): number =>
  (m.group === "rubai" ? 2 : m.usage === 1 ? 0 : 1) * 1000 + m.legacyIndex;

/** The definition: each metre's cheapest form, by cost then search order. */
function reference(codes: readonly string[]): string[] {
  const code = codes.join("");
  const ends = boundaries(codes);
  const out: { m: Metre; f: Form }[] = [];
  for (const m of FIXED) {
    let best: Form | undefined;
    for (const f of formsOf(m)) if (fits(code, f, ends) && (!best || f.cost < best.cost)) best = f;
    if (best) out.push({ m, f: best });
  }
  return out
    .sort((a, b) => a.f.cost - b.f.cost || rank(a.m) - rank(b.m))
    .map(({ m, f }) => `${m.id} ${f.name} ${f.cost}`);
}

describe("R-MTR-001 R-MTR-002 R-MTR-003 R-MTR-004 R-MTR-010 R-RNK-050: improved matcher", () => {
  test(`${paths.length} legacy reading paths fit the metres the definition gives, in order`, () => {
    const bad: string[] = [];
    for (const p of paths) {
      const got = matchImproved(CAT, lattice(p.codes)).map(
        (m) => `${m.metre.id} ${m.form} ${m.cost}`,
      );
      const want = reference(p.codes);
      if (JSON.stringify(got) !== JSON.stringify(want))
        bad.push(
          `${JSON.stringify(p.codes)}\n  engine ${got.join("; ")}\n  definition ${want.join("; ")}`,
        );
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(paths.length).toBeGreaterThan(5_000);
  });

  test("every difference from legacy is a documented one", () => {
    const reasons = new Map<string, number>();
    const unexplained: string[] = [];
    const note = (r: string): void => void reasons.set(r, (reasons.get(r) ?? 0) + 1);
    for (const p of paths) {
      const code = p.codes.join("");
      const ends = boundaries(p.codes);
      const legacy = new Set(p.meters.filter((x) => x < 141));
      // The form each metre matched by, so each reason names its form.
      const improved = new Map(
        matchImproved(CAT, lattice(p.codes)).map((m) => [m.metre.legacyIndex, m.form]),
      );
      for (const m of FIXED) {
        const inL = legacy.has(m.legacyIndex);
        const inI = improved.has(m.legacyIndex);
        if (inL === inI) continue;
        if (inL) {
          // Legacy fits, improved does not. Either only a form the entry
          // does not allow fits, or an allowed form fits but for a word
          // across its caesura.
          const allowed = formsOf(m);
          const names = new Set(allowed.map((f) => f.name));
          const disallowed = formsOf(m, true).filter((f) => !names.has(f.name));
          if (allowed.some((f) => fits(code, f, ends)))
            unexplained.push(`${m.id} allowed form fits: ${JSON.stringify(p.codes)}`);
          else if (disallowed.some((f) => fits(code, f, ends)))
            note("variant not in the catalogue (R-MTR-002/003)");
          else if (allowed.some((f) => fits(code, f, ends, false)))
            note("caesura inside a word (R-MTR-010)");
          else unexplained.push(`${m.id} legacy only: ${JSON.stringify(p.codes)}`);
        } else {
          // Improved fits, legacy does not.
          const form = improved.get(m.legacyIndex);
          const plain = m.pattern.replaceAll("/", "");
          const c = plain.indexOf("+");
          let end = 0;
          const crossed =
            c >= 0 &&
            p.codes.some((w) => (end += w.length) === c + 1 && w.length >= 2 && !w.endsWith("-"));
          // Legacy refuses x in the extra final short; only a form with one
          // can be explained so.
          if ((form === "final-short" || form === "both") && code.endsWith("x"))
            note("x fills the extra final short (R-MTR-002)");
          // A word of two or more syllables ending at c + 1 crosses the
          // caesura at c, so only the caesura-short forms can match here,
          // and legacy refuses that word unless it ends in -.
          else if ((form === "caesura-short" || form === "both") && crossed)
            note("legacy's partial caesura check (R-MTR-010)");
          else unexplained.push(`${m.id} improved only: ${JSON.stringify(p.codes)}`);
        }
      }
    }
    expect(unexplained.slice(0, 5)).toEqual([]);
    // Each documented difference occurs, so this test can tell them apart.
    expect([...reasons.keys()].sort()).toEqual([
      "caesura inside a word (R-MTR-010)",
      "legacy's partial caesura check (R-MTR-010)",
      "variant not in the catalogue (R-MTR-002/003)",
      "x fills the extra final short (R-MTR-002)",
    ]);
  });
});
