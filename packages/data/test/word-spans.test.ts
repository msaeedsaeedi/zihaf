// SPDX-License-Identifier: GPL-2.0-only
// R-MTR-070 on the real lexicon and catalogue: each match says which of
// its weights each word gives, so a view can put words over their
// syllables. Checked against the words' own readings, not the engine's
// bookkeeping: a word no cross-word rule touched gives exactly its chosen
// reading's weights.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, type Engine } from "@zihaf/engine";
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
  .slice(0, 2000);

describe("R-MTR-070 FR-TAQ-06: spans with a fixed reading", () => {
  test("parity: a chosen reading's span carries its own rules", () => {
    let checked = 0;
    // The first line has a word whose ninth reading (alif-wasl, R-CRW-030)
    // has the first's weights but rules of its own.
    for (const line of ["کیس اس رنگ ہوتے ہیں محسوس", ...lines.slice(0, 600)]) {
      const free = engine.scanLine(line, { profile: "parity" });
      free.words.forEach((w, word) =>
        w.readings.forEach((r, reading) => {
          if (reading === 0 || r.weights !== w.readings[0]?.weights) return;
          const fixed = engine.scanLine(line, { profile: "parity" }, [{ word, reading }]);
          for (const m of fixed.matches) {
            if (!m.spans) continue;
            checked++;
            expect(m.spans[word]?.rules).toEqual(r.rules);
          }
        }),
      );
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("R-MTR-070: the weights each word gives", () => {
  for (const profile of ["improved", "parity"] as const)
    test(`${profile}: spans tile the weights, one per word, and match the readings`, () => {
      let plain = 0;
      let crossed = 0;
      for (const line of lines) {
        const r = engine.scanLine(line, { profile });
        for (const m of r.matches) {
          if (m.path === null || m.weights === null) {
            expect(m.spans).toBeNull();
            continue;
          }
          const spans = m.spans ?? [];
          expect(spans.length).toBe(r.words.length);
          let at = 0;
          spans.forEach((s, w) => {
            expect(s.start).toBe(at);
            expect(s.end).toBeGreaterThanOrEqual(s.start);
            at = s.end;
            const k = m.path?.[w] ?? -1;
            if (k < 0) {
              expect(s.end).toBe(s.start);
              return;
            }
            const reading = r.words[w]?.readings[k]?.weights ?? "";
            const got = m.weights?.slice(s.start, s.end) ?? "";
            // Parity keeps an empty reading for a و joined to the word before (R-CRW-020).
            if (reading === "") {
              expect(got).toBe("");
              return;
            }
            // Izafat and ataf leave the reading as it is up to its last
            // weight and end it flexible: the last weight becomes x, or -x
            // (R-CRW-010, R-CRW-011, R-CRW-020). A two-letter word is xx.
            if (s.rules.some((x) => /^R-CRW-01[01]$|^R-CRW-020$/.test(x)) && got !== "xx") {
              crossed++;
              expect(got.endsWith("x")).toBe(true);
              expect(got.slice(0, reading.length - 1)).toBe(reading.slice(0, -1));
              expect([reading.length, reading.length + 1]).toContain(got.length);
              return;
            }
            if (s.rules.some((x) => x.startsWith("R-CRW-"))) return;
            plain++;
            expect(got).toBe(reading);
          });
          expect(at).toBe(m.weights.length);
        }
      }
      expect(plain).toBeGreaterThan(1000);
      expect(crossed).toBeGreaterThan(10);
    });
});
