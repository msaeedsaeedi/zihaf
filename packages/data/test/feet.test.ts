// SPDX-License-Identifier: GPL-2.0-only
// R-MTR-060 on the real catalogue and lexicon: over 3,000 lines of the
// differential corpus, in both profiles, every regular and rubai match has
// its feet, contiguous over all its syllables, each foot as long as its
// pattern plus any extra short it ends; Hindi and zamzama have none (#133).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, type MetreMatchResult } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const feet = readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8"));
const footPattern = new Map(feet.map((f) => [f.id, f.pattern]));
const byId = new Map(metres.map((m) => [m.id, m]));
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(JSON.stringify(catalogueArtefact(metres, feet))) as unknown,
});
const lines = readTable(
  "differential",
  readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
  "differential.tsv",
)
  .map((r) => r.text)
  .slice(0, 3000);

/** Legacy's own feet where it has another number of them, read by hand from Meters.cs. */
const LEGACY_FEET: ReadonlyMap<string, readonly string[]> = new Map([
  ["tavil-musamman-salim", ["mafaaiilun", "fauulun", "mafaaiilun"]],
]);

/** What is wrong with a match's feet, or null. Built from the TSV, not the engine. */
function problem(m: MetreMatchResult, profile: "improved" | "parity" = "improved"): string | null {
  const row = byId.get(m.metreId);
  if (!row) return "unknown metre";
  const metre =
    profile === "improved"
      ? row
      : {
          ...row,
          pattern: row.legacyPattern ?? row.pattern,
          feet: LEGACY_FEET.get(row.id) ?? row.feet,
        };
  if (metre.group === "hindi" || metre.group === "zamzama")
    return m.feet === null ? null : "Hindi or zamzama with feet";
  if (m.feet === null || m.weights === null) return "no feet";
  if (m.feet.map((f) => f.id).join("|") !== metre.feet.join("|")) return "wrong foot IDs";
  // Which feet take an extra short, from the TSV pattern and the variant:
  // R-MTR-003's ends the foot before the caesura, R-MTR-002's the last.
  const plus = metre.pattern.indexOf("+");
  const caesuraFoot = plus < 0 ? -1 : metre.pattern.slice(0, plus).split("/").length - 1;
  const extraAt = new Set<number>();
  if (m.variant === "caesuraShort" || m.variant === "both") extraAt.add(caesuraFoot);
  if (m.variant === "finalShort" || m.variant === "both") extraAt.add(metre.feet.length - 1);
  let at = 0;
  for (const [k, f] of m.feet.entries()) {
    if (f.first !== at) return `foot ${k} starts at ${f.first}, not ${at}`;
    const base = footPattern.get(f.id)?.length ?? 0;
    const extra = f.last - f.first + 1 - base;
    if (extra !== (extraAt.has(k) ? 1 : 0))
      return `foot ${k} has ${f.last - f.first + 1} syllables`;
    // An extra short is one: the syllable it adds reads short or flexible.
    if (extra === 1 && !"-x".includes(m.weights[f.last] ?? "")) return `foot ${k} gains a long`;
    at = f.last + 1;
  }
  return at === m.weights.length ? null : `feet end at ${at}, weights at ${m.weights.length}`;
}

describe("R-MTR-060: feet over the corpus", () => {
  for (const profile of ["improved", "parity"] as const)
    test(`${profile}: every regular and rubai match is aligned`, () => {
      let checked = 0;
      const bad: string[] = [];
      for (const line of lines)
        for (const m of engine.scanLine(line, { profile }).matches) {
          checked++;
          const p = problem(m, profile);
          if (p !== null && bad.length < 5)
            bad.push(`${m.metreId} ${m.variant} ${m.weights}: ${p}`);
        }
      expect(bad).toEqual([]);
      expect(checked).toBeGreaterThan(1000);
    });

  test("#262: parity names legacy's three feet of طویل مثمن سالم, improved its four", () => {
    // Legacy's -===/-==/-===, and the sourced -==/-===/-==/-===.
    const own = new Set<string>();
    for (const profile of ["parity", "improved"] as const)
      for (const line of lines)
        for (const m of engine.scanLine(line, { profile }).matches)
          if (m.metreId === "tavil-musamman-salim")
            own.add(`${profile} ${m.feet?.map((f) => f.id).join("|")}`);
    expect([...own].sort()).toEqual([
      "improved fauulun|mafaaiilun|fauulun|mafaaiilun",
      "parity mafaaiilun|fauulun|mafaaiilun",
    ]);
  });

  test("the checker itself rejects a shifted foot", () => {
    const m = engine.scanLine(lines[0] ?? "").matches.find((x) => x.feet !== null);
    if (!m?.feet) throw new Error("no aligned match on the first line");
    const shifted = m.feet.map((f, k) => (k === 0 ? { ...f, last: f.last - 1 } : f));
    expect(problem({ ...m, feet: shifted })).not.toBeNull();
  });

  test("the checker rejects an extra short in the wrong foot", () => {
    for (const line of lines)
      for (const m of engine.scanLine(line).matches) {
        if (m.variant !== "caesuraShort" || !m.feet || m.feet.length < 2) continue;
        // Move the extra from the caesura foot to the last foot.
        const k = m.feet.findIndex(
          (f) => f.last - f.first + 1 > (footPattern.get(f.id)?.length ?? 0),
        );
        const moved = m.feet.map((f, i) =>
          i < k
            ? f
            : i === k
              ? { ...f, last: f.last - 1 }
              : i === (m.feet?.length ?? 0) - 1
                ? { ...f, first: f.first - 1 }
                : { ...f, first: f.first - 1, last: f.last - 1 },
        );
        expect(problem(m)).toBeNull();
        expect(problem({ ...m, feet: moved })).not.toBeNull();
        return;
      }
    throw new Error("no caesura-short match in the sample");
  });
});
