// SPDX-License-Identifier: GPL-2.0-only
// FR-TAQ-06 on the real lexicon and catalogue: fixing a word's reading keeps
// only that reading for the word, in both profiles. Checked against the
// unfixed scan, not against the engine's own filtering: a fixed scan's
// metres are among the unfixed scan's, every unfixed match that used the
// reading survives, and each match reads the word with the chosen weights.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  ) as unknown,
});
const lines = readTable(
  "differential",
  readFileSync(join(ROOT, "data", "corpus", "differential.tsv"), "utf8"),
  "differential.tsv",
)
  .map((r) => r.text)
  .slice(0, 400);

describe("FR-TAQ-06: a fixed reading", () => {
  for (const profile of ["improved", "parity"] as const)
    test(`${profile}: keeps only the chosen reading, and loses no match that used it`, () => {
      let fixes = 0;
      let changed = 0;
      for (const line of lines) {
        const free = engine.scanLine(line, { profile });
        if (free.level !== "fits") continue;
        free.words.forEach((w, word) => {
          if (w.readings.length < 2) return;
          w.readings.forEach((r, reading) => {
            fixes++;
            const fixed = engine.scanLine(line, { profile }, [{ word, reading }]);
            expect(fixed.diagnostics.filter((d) => d.code === "inp.no_such_reading")).toEqual([]);
            expect(fixed.words).toEqual(free.words);
            const freeIds = new Set(free.matches.map((m) => m.metreId));
            const ids = new Set(fixed.matches.map((m) => m.metreId));
            for (const m of fixed.matches) {
              expect(freeIds.has(m.metreId)).toBe(true);
              // Parity's Hindi and zamzama matches keep no path (R-MTR-020);
              // their matcher reads the same filtered lattice.
              if (m.path === null) continue;
              // The chosen reading itself, not another with the same weights.
              expect(m.path[word]).toBe(reading);
            }
            for (const m of free.matches)
              if (m.path && w.readings[m.path[word] ?? -1]?.weights === r.weights)
                expect(ids.has(m.metreId)).toBe(true);
            if (ids.size !== freeIds.size) changed++;
          });
        });
      }
      expect(fixes).toBeGreaterThan(100);
      // The choice changes the result on some lines (FR-TAQ-06's criterion).
      expect(changed).toBeGreaterThan(0);
    });

  test("a fix is reported on a line that is not checked too", () => {
    // An unknown word leaves the line unchecked; the bad fix is still named.
    const r = engine.scanLine("ززکیٔ دل", { profile: "improved" }, [{ word: 1, reading: 9 }]);
    expect(r.level).toBe("notChecked");
    expect(r.diagnostics.map((d) => d.code)).toContain("inp.no_such_reading");
  });

  test("a word fixed twice keeps the first fix and is reported", () => {
    const line =
      lines.find((l) => engine.scanLine(l).words.some((w) => w.readings.length >= 2)) ?? "";
    const word = engine.scanLine(line).words.findIndex((w) => w.readings.length >= 2);
    const r = engine.scanLine(line, {}, [
      { word, reading: 1 },
      { word, reading: 0 },
    ]);
    expect(r.diagnostics.map((d) => d.code)).toContain("inp.fixed_twice");
    expect(r.matches).toEqual(engine.scanLine(line, {}, [{ word, reading: 1 }]).matches);
  });

  test("a fix that names no reading is an error, and is ignored", () => {
    const line = lines[0] ?? "";
    const free = engine.scanLine(line);
    for (const bad of [
      { word: 0, reading: 99 },
      { word: 99, reading: 0 },
      { word: 0, reading: -1 },
      { word: 0, reading: 0.5 },
    ]) {
      const r = engine.scanLine(line, {}, [bad]);
      expect(r.diagnostics.find((d) => d.code === "inp.no_such_reading")?.severity).toBe("error");
      expect(r.matches).toEqual(free.matches);
    }
  });

  test("scanPoem applies each fix to its own line", () => {
    const at = lines.findIndex(
      (l, i) => i > 0 && engine.scanLine(l).words.some((w) => w.readings.length >= 2),
    );
    const two = [lines[0] ?? "", lines[at] ?? ""];
    const free = engine.scanPoem(two);
    const word = free.lines[1]?.words.findIndex((w) => w.readings.length >= 2) ?? -1;
    const fixes = [{ line: 1, word, reading: 1 }];
    const r = OPERATIONS.scanPoem.run(engine, { lines: two, fixed: fixes });
    expect(r.lines[0]).toEqual(free.lines[0]);
    expect(r.lines[1]).toEqual(engine.scanLine(two[1] ?? "", {}, [{ word, reading: 1 }]));
  });
});
