// SPDX-License-Identifier: GPL-2.0-only
// A pinned metre (#135, FR-ISL-04) on the real lexicon and catalogue,
// checked against the unpinned scan: a line keeps the matches the unpinned scan
// gives it in the metre's family (in the parity profile, in the metre alone),
// and a pinned scan lists no other.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const familyOf = new Map(metres.map((m) => [m.id, m.family]));
const artefact = JSON.parse(
  JSON.stringify(
    catalogueArtefact(
      metres,
      readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
    ),
  ),
) as unknown;
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: artefact,
});
const lines = readTable(
  "differential",
  readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
  "differential.tsv",
)
  .map((r) => r.text)
  .slice(0, 300);

describe("R-RNK-060 FR-ISL-04: a pinned metre", () => {
  for (const profile of ["improved", "parity"] as const)
    test(`${profile}: a line fits the pin if and only if the unpinned scan matches what the pin takes`, () => {
      let fits = 0;
      let noFit = 0;
      for (const line of lines) {
        const free = engine.scanLine(line, { profile });
        if (free.level === "notChecked") continue;
        const held = (m: { metreId: string; family: string }, id: string): boolean =>
          profile === "parity" ? m.metreId === id : m.family === familyOf.get(id);
        // The line's own first metre, and one it does not match.
        const own = free.matches[0]?.metreId;
        const other = engine
          .metres()
          .find((m) =>
            profile === "parity"
              ? !free.matches.some((x) => x.metreId === m.id)
              : !free.matches.some((x) => x.family === familyOf.get(m.id)),
          );
        for (const id of [own, other?.id]) {
          if (id === undefined) continue;
          const pinned = engine.scanLine(line, { profile, metre: id });
          const want = free.matches.filter((m) => held(m, id));
          expect(pinned.matches).toEqual(want);
          expect(pinned.level).toBe(want.length > 0 ? "fits" : "noFit");
          if (want.length > 0) fits++;
          else noFit++;
        }
      }
      expect(fits).toBeGreaterThan(50);
      expect(noFit).toBeGreaterThan(50);
    });

  // Two of Ghalib's misras in خفیف: the first can only close with فعلن, the second
  // only with فِعْلن. One poem may have both endings (handbook §6.1, #14 and #15).
  test("lines in two forms of the pinned metre both fit, and another metre's does not", () => {
    const [light, heavy] = ["درد مِنّت کشِ دوا نہ ہوا", "موت کا ایک دن معین ہے"];
    const other = "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے";
    const formsOf = (line: string): string[] =>
      engine
        .scanLine(line)
        .matches.filter((m) => m.family === "khafif-musaddas-makhbun-mahzuf")
        .map((m) => m.metreId);
    const [a = "", b = ""] = [formsOf(light)[0], formsOf(heavy)[0]];
    expect(formsOf(light)).not.toContain(b);
    expect(formsOf(heavy)).not.toContain(a);
    for (const metre of [a, b]) {
      const r = engine.scanPoem([light, heavy, other], { metre });
      expect(r.dominant?.metreId).toBe(metre);
      expect(r.outliers).toEqual([2]);
    }
    // The parity profile keeps to the metre itself, as legacy has it.
    expect(engine.scanLine(heavy, { profile: "parity", metre: a }).matches).toEqual([]);
    expect(engine.scanLine(light, { profile: "parity", metre: b }).matches).toEqual([]);
  });

  test("the pin overrides the metre groups", () => {
    const line = lines.find((l) => engine.scanLine(l).matches[0]?.metreId) ?? "";
    const id = engine.scanLine(line).matches[0]?.metreId ?? "";
    const group = engine.metre(id)?.group;
    const others = (["regular", "rubai", "hindi", "zamzama"] as const).filter((g) => g !== group);
    expect(engine.scanLine(line, { metre: id, metreGroups: others }).level).toBe("fits");
    // Even an empty list: with a pin the groups are not used.
    expect(engine.scanLine(line, { metre: id, metreGroups: [] }).level).toBe("fits");
    expect(() => engine.scanLine(line, { metreGroups: [] })).toThrow(RangeError);
  });

  test("an unknown metre ID is an input error", () => {
    expect(() => engine.scanLine("دل", { metre: "no-such-metre" })).toThrow(RangeError);
    expect(() =>
      OPERATIONS.scanPoem.run(engine, { lines: ["دل"], metre: "no-such-metre" }),
    ).toThrow(RangeError);
    expect(() =>
      createEngine(
        { lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue: artefact },
        { metre: "no-such-metre" },
      ),
    ).toThrow(RangeError);
  });

  test("the pin is part of the configuration hash", () => {
    const id = engine.metres()[0]?.id ?? "";
    expect(engine.scanLine("دل", { metre: id }).versions.config).not.toBe(
      engine.scanLine("دل").versions.config,
    );
  });
});
