// SPDX-License-Identifier: GPL-2.0-only
// R-RNK-061 on the real lexicon and catalogue: a poem held to feet the user
// chose. Checked against pinning the catalogue's own metre of the same feet.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine, OPERATIONS } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const engine: Engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        metres,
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
  .slice(0, 300);

const KHAFIF = ["faailaatun", "mafaailun", "failun"];
const LINE = "دل ناداں تجھے ہوا کیا ہے";

describe("R-RNK-061: a bahr the user gives, as feet", () => {
  test("fits the lines its catalogue twin fits when pinned, in the same way", () => {
    const twins = metres.filter(
      (m) =>
        m.group === "regular" &&
        m.supersededBy === null &&
        !m.pattern.includes("+") &&
        m.variants.join() === "final_short",
    );
    expect(twins.length).toBeGreaterThan(50);
    let fits = 0;
    let not = 0;
    for (const m of twins)
      // A sample for each metre, and the lines the free scan has in it.
      for (const [i, line] of lines.entries()) {
        if (i % 25 !== 0 && !free[i]?.has(m.id)) continue;
        const pinned = engine.scanLine(line, { metre: m.id });
        const own = engine.scanLine(line, { ownFeet: m.feet });
        // The pin takes the metre's other forms too (R-RNK-060); own feet are one form.
        const twin = pinned.matches.filter((x) => x.metreId === m.id);
        const level = pinned.level === "fits" && twin.length === 0 ? "noFit" : pinned.level;
        expect(own.level).toBe(level);
        const of = (r: typeof own.matches): unknown =>
          r.map(({ variant, path, weights, spans, feet, impliedIzafat }) => ({
            variant,
            path,
            weights,
            spans,
            feet,
            impliedIzafat,
          }));
        expect(of(own.matches)).toEqual(of(twin));
        for (const x of own.matches) expect([x.metreId, x.family]).toEqual(["own", "own"]);
        if (own.matches.length > 0) fits++;
        else not++;
      }
    expect(fits).toBeGreaterThan(100);
    expect(not).toBeGreaterThan(100);
  });

  test("feet no metre has are matched as written, and with one extra final short", () => {
    const ownFeet = ["faailaatun", "mafaailun"];
    expect(metres.some((m) => m.feet.join() === ownFeet.join())).toBe(false);
    const r = engine.scanLine("دل ناداں تجھے ہوا", { ownFeet });
    expect(r.level).toBe("fits");
    expect(r.matches[0]?.feet?.map((f) => [f.id, f.first, f.last])).toEqual([
      ["faailaatun", 0, 3],
      ["mafaailun", 4, 7],
    ]);
    expect(engine.scanLine("دل ناداں تجھے دوست", { ownFeet }).matches).toEqual([]);
    expect(engine.scanLine("دل ناداں مرا وہ دوست", { ownFeet }).matches[0]?.variant).toBe(
      "finalShort",
    );
  });

  test("it is the poem's metre, and islah holds a line to it alone", () => {
    const poem = engine.scanPoem([LINE, "یہ نہیں"], { ownFeet: KHAFIF });
    expect(poem.dominant).toEqual({ metreId: "own", family: "own", margin: "clear" });
    expect(poem.outliers).toEqual([1]);
    expect(poem.free).toBeNull();
    const r = engine.islah([LINE, "آخر اس بہت درد کی دوا کیا ہے"], 1, { ownFeet: KHAFIF });
    expect(r).toMatchObject({ basis: "pin", poemMetre: "own", hedged: false });
    expect([...new Set(r.candidates.map((c) => c.metreId))]).toEqual(["own"]);
    expect(r.candidates[0]?.feet?.length).toBe(3);
  });

  test("one bahr after another is each matched by its own feet", () => {
    const other = ["fauulun", "fauulun", "fauulun", "faal"];
    for (const [ownFeet, fits] of [
      [KHAFIF, true],
      [other, false],
      [KHAFIF, true],
    ] as const)
      expect(engine.scanLine(LINE, { ownFeet }).matches.length > 0).toBe(fits);
  });

  test("an unknown foot, a Hindi foot, none, too many, or a pin beside it is an input error", () => {
    for (const o of [
      { ownFeet: ["no-such-foot"] },
      ...["hindi-filun", "hindi-filun-final", "hindi-fa", "zamzama-filun"].map((f) => ({
        ownFeet: ["failun", f],
      })),
      { ownFeet: [] },
      { ownFeet: Array.from({ length: 9 }, () => "failun") },
      { ownFeet: KHAFIF, metre: "khafif-musaddas-makhbun-mahzuf" },
      { ownFeet: KHAFIF, profile: "parity" as const },
    ])
      expect(() => engine.scanLine(LINE, o)).toThrow(RangeError);
    expect(engine.scanLine(LINE, { ownFeet: null })).toEqual(engine.scanLine(LINE));
  });

  test("the feet are part of the configuration hash, and pass through the operations", () => {
    const hash = (ownFeet: string[]): string => engine.scanLine("دل", { ownFeet }).versions.config;
    expect(hash(KHAFIF)).not.toBe(engine.scanLine("دل").versions.config);
    expect(hash(KHAFIF)).not.toBe(hash(KHAFIF.toReversed()));
    expect(OPERATIONS.scanPoem.run(engine, { lines: [LINE], ownFeet: KHAFIF })).toEqual(
      engine.scanPoem([LINE], { ownFeet: KHAFIF }),
    );
    expect(OPERATIONS.islah.run(engine, { lines: [LINE], ownFeet: KHAFIF })).toEqual(
      engine.islah([LINE], undefined, { ownFeet: KHAFIF }),
    );
  });
});

/** The metres each line is in with no bahr chosen. */
const free = lines.map((l) => new Set(engine.scanLine(l).matches.map((m) => m.metreId)));
