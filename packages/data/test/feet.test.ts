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

/** What is wrong with a match's feet, or null. Built from the TSV, not the engine. */
function problem(m: MetreMatchResult): string | null {
  const metre = byId.get(m.metreId);
  if (!metre) return "unknown metre";
  if (metre.group === "hindi" || metre.group === "zamzama")
    return m.feet === null ? null : "Hindi or zamzama with feet";
  if (m.feet === null || m.weights === null) return "no feet";
  if (m.feet.map((f) => f.id).join("|") !== metre.feet.join("|")) return "wrong foot IDs";
  let at = 0;
  for (const [k, f] of m.feet.entries()) {
    if (f.first !== at) return `foot ${k} starts at ${f.first}, not ${at}`;
    const base = footPattern.get(f.id)?.length ?? 0;
    const extra = f.last - f.first + 1 - base;
    if (extra < 0 || extra > 1) return `foot ${k} has ${f.last - f.first + 1} syllables`;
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
          const p = problem(m);
          if (p !== null && bad.length < 5)
            bad.push(`${m.metreId} ${m.variant} ${m.weights}: ${p}`);
        }
      expect(bad).toEqual([]);
      expect(checked).toBeGreaterThan(1000);
    });

  test("the checker itself rejects a shifted foot", () => {
    const m = engine.scanLine(lines[0] ?? "").matches.find((x) => x.feet !== null);
    if (!m?.feet) throw new Error("no aligned match on the first line");
    const shifted = m.feet.map((f, k) => (k === 0 ? { ...f, last: f.last - 1 } : f));
    expect(problem({ ...m, feet: shifted })).not.toBeNull();
  });
});
