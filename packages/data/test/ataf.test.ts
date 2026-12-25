// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-020: و after a long vowel, with the real lexicon and catalogue.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const read = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const engine = createEngine({
  lexicon: encodeLexicon(keyReadings(rows)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(read("catalogue", "metres.tsv")),
        readFeet(read("catalogue", "feet.tsv")),
      ),
    ),
  ) as unknown,
});

describe("R-CRW-020: و after a long vowel", () => {
  // Iqbal; ramal musamman makhbun needs صوفی و as = - - (ṣū-fi-yo).
  test("R-CRW-020: رہ گئے صوفی و ملا کے غلام اے ساقی fits ramal", () => {
    const r = engine.scanLine("رہ گئے صوفی و ملا کے غلام اے ساقی");
    expect(r.level).toBe("fits");
    const m = r.matches[0];
    expect(m?.family).toStartWith("ramal");
  });
});
