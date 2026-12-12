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
            if (s.rules.some((x) => x.startsWith("R-CRW-"))) {
              crossed++;
              return;
            }
            plain++;
            expect(m.weights?.slice(s.start, s.end)).toBe(r.words[w]?.readings[k]?.weights);
          });
          expect(at).toBe(m.weights.length);
        }
      }
      expect(plain).toBeGreaterThan(1000);
      expect(crossed).toBeGreaterThan(10);
    });
});
