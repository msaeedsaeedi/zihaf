// SPDX-License-Identifier: GPL-2.0-only
// #207: what the catalogue takes from Pritchett and Khaliq's handbook (§6.1;
// docs/evidence/prosody-answers.md, B1 to B4), checked against its list of
// metres as copied here from the page, not against the catalogue's own notes.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type EngineArtefacts } from "@zihaf/engine";
import { decodeCatalogue } from "@zihaf/engine/internal";
import { catalogueArtefact, type Metre, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings, readLexicon } from "../src/lexicon/index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (f: string): string => readFileSync(join(ROOT, "data", "catalogue", f), "utf8");
const METRES = readMetres(read("metres.tsv"));
const byId = (id: string): Metre => {
  const m = METRES.find((x) => x.id === id);
  if (m === undefined) throw new Error(`no metre ${id}`);
  return m;
};
const READINGS = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
/** The entries the improved profile uses. */
const CURRENT = METRES.filter((m) => m.supersededBy === null);

/**
 * The handbook's list, number and weights, `//` its caesura. #6 is left out:
 * it is marked "Very rare", and its flexible form is the zamzama metre.
 */
const HANDBOOK: ReadonlyMap<number, string> = new Map([
  [1, "===/=-=/-=="],
  [2, "==/-==+==/-=="],
  [3, "==-=/==-=/==-=/==-="],
  [4, "==-/=-==+==-/=-=="],
  [5, "==-/=-=-/-==-/=-="],
  [7, "==-/-===+==-/-==="],
  [8, "==-/-==-/-==-/-=="],
  [9, "==-/-=-=/-=="],
  [10, "=-==/=-==/=-==/=-="],
  [11, "=-==/=-==/=-="],
  [12, "=-=/=-=/=-=/=-=/=-=/=-=/=-=/=-="],
  [13, "=-=/=-=/=-=/="],
  [14, "=-==/-=-=/=="],
  [15, "=-==/-=-=/--="],
  [16, "=-==/--==/=="],
  [17, "=-==/--==/--="],
  [18, "=-==/--==/--==/=="],
  [19, "=-==/--==/--==/--="],
  [20, "=-=/-===+=-=/-==="],
  [21, "=-=/-=-=+=-=/-=-="],
  [22, "=--=/=-=+=--=/=-="],
  [23, "=--=/=-=-/=--=/="],
  [24, "=--=/=--=/=-="],
  [25, "=--=/-=-=+=--=/-=-="],
  [26, "-===/-===/-===/-==="],
  [27, "-===/-===/-=="],
  [28, "-==/-==/-==/-=="],
  [29, "-==/-==/-==/-="],
  [30, "-=-/==/-=-/==/-=-/==/-=-/=="],
  [31, "-=-/==/-=-/==/-=-/=="],
  [32, "-=-=/-=-=/-=-=/-=-="],
  [33, "-=-=/--==/-=-=/=="],
  [34, "-=-=/--==/-=-=/--="],
  [35, "-=-=/--==/-=-=/--=="],
  [36, "--=-/=-==+--=-/=-=="],
  [37, "--=-=/--=-=/--=-=/--=-="],
]);
/** "Properly long, but may be replaced with a short": the first syllable of #14 to #19. */
const FIRST_MAY_BE_SHORT = [14, 15, 16, 17, 18, 19];
const bare = (p: string): string => p.replace(/[/+]/g, "");

describe("R-MTR-050 OQ-14: frequency classes from the handbook", () => {
  const common = new Set([...HANDBOOK.values()].map(bare));
  for (const n of FIRST_MAY_BE_SHORT) common.add(`-${bare(HANDBOOK.get(n) ?? "").slice(1)}`);
  // #12: "Sometimes used with only four feet".
  common.add("=-=".repeat(4));

  test("a regular metre is common exactly when the handbook has it", () => {
    for (const m of CURRENT.filter((x) => x.group === "regular"))
      expect([m.id, m.frequency]).toEqual([m.id, common.has(bare(m.pattern)) ? "common" : "rare"]);
  });
  test("rubai and Mir's metre are common, zamzama is rare, nothing is occasional", () => {
    for (const m of CURRENT.filter((x) => x.group !== "regular"))
      expect([m.id, m.frequency]).toEqual([m.id, m.group === "zamzama" ? "rare" : "common"]);
  });
  test("every metre of the handbook is there, with its caesura", () => {
    for (const [n, p] of HANDBOOK) {
      const hits = CURRENT.filter((m) => bare(m.pattern) === bare(p));
      expect([n, hits.length]).toEqual([n, 1]);
      const m = hits[0] as Metre;
      const at = p.includes("+") ? bare(p.slice(0, p.indexOf("+"))).length : -1;
      const has = m.pattern.includes("+")
        ? bare(m.pattern.slice(0, m.pattern.indexOf("+"))).length
        : -1;
      expect([n, has, m.variants.includes("caesura_short")]).toEqual([n, at, at >= 0]);
    }
  });
});

describe("R-MTR-020: every line ends in a long", () => {
  test("no Hindi or zamzama pattern lets its last long split", () => {
    const special = CURRENT.filter((m) => m.group === "hindi" || m.group === "zamzama");
    expect(special).toHaveLength(11);
    expect(special.filter((m) => !m.pattern.endsWith("=")).map((m) => m.id)).toEqual([]);
    expect(byId("hindi-mutaqarib-murabba-mahzuf").pattern).toBe("=(=)/==");
    // Four feet, as its name and its longer sisters have them.
    expect(byId("zamzama-mutadarik-murabba-muzaaf").pattern).toBe("(=)=/(=)=/(=)=/(=)=");
  });
});

describe("R-MTR-040: one pattern, one name", () => {
  test("مضارع مثمن اخرب stands; legacy's other entry is superseded and its name an alias", () => {
    const old = byId("ramal-musamman-mashkul-musakkan");
    const now = byId("muzare-musamman-akhrab");
    expect(old.supersededBy).toBe(now.id);
    expect(now.aliases).toContain(old.nameUr);
    expect(now.pattern).toBe(old.pattern);
    expect(METRES.filter((m) => m.supersededBy !== null)).toHaveLength(1);
  });
});

describe("#207: the engine on the changed entries", () => {
  const artefact = decodeCatalogue(
    JSON.parse(JSON.stringify(catalogueArtefact(METRES, readFeet(read("feet.tsv"))))),
  );
  const engine = createEngine({
    lexicon: encodeLexicon(READINGS).bytes,
    catalogue: artefact,
  } satisfies EngineArtefacts);
  const OLD = "ramal-musamman-mashkul-musakkan";
  const NOW = "muzare-musamman-akhrab";

  test("metres() lists the current entries; metre() still names a superseded one", () => {
    const ids = engine.metres().map((m) => m.id);
    expect(ids).toHaveLength(154);
    expect(ids).not.toContain(OLD);
    expect(ids).toContain(NOW);
    expect(engine.metre(OLD)?.supersededBy).toBe(NOW);
    expect(engine.metre(NOW)?.supersededBy).toBeNull();
  });
  test("FR-ISL-04: a pin on the superseded entry means the one that stands", () => {
    const of = (metre: string) =>
      engine.traceImproved("دل", { metre })?.catalogue.metres.map((m) => m.id);
    expect(of(OLD)).toEqual([NOW]);
    expect(of(NOW)).toEqual([NOW]);
  });
  test("a metre legacy lacks cannot be pinned in the parity profile", () => {
    const metre = "mutadarik-musamman-muzaaf-salim";
    expect(() => engine.scanLine("دل", { metre, profile: "parity" })).toThrow(RangeError);
    expect(() => engine.scanLine("دل", { metre, profile: "improved" })).not.toThrow();
    expect(() => engine.scanLine("دل", { metre: OLD, profile: "parity" })).not.toThrow();
  });
});
