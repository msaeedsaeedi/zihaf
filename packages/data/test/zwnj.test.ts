// SPDX-License-Identifier: GPL-2.0-only
// R-TOK-010 (#211): the cross-word rules read a word's last letter and mark,
// and a ZWNJ typed there does not hide them. Lines from Ghalib, on the
// committed lexicon. Each is compared with itself typed without the ZWNJ,
// which must be in a metre, so that "both fail" cannot pass. The parity
// cases and the hamza on he passed before the fix: they guard what worked.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, PROFILES, type Profile } from "@zihaf/engine";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { ROOT, rows } from "./dictionaries.ts";

const table = (name: string): string =>
  readFileSync(join(ROOT, "data", "catalogue", `${name}.tsv`), "utf8");
const catalogue: unknown = JSON.parse(
  JSON.stringify(catalogueArtefact(readMetres(table("metres")), readFeet(table("feet")))),
);
const engine = createEngine({ lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue });

const ZWNJ = "\u200C";
/** The level, and every match with its cost and the readings it uses. */
const scan = (text: string, profile: Profile) => {
  const r = engine.scanLine(text, { profile });
  return { level: r.level, matches: r.matches.map((m) => [m.metreId, m.cost, m.path]) };
};

/** [what the next rule needs to see, the line, the word that gets the ZWNJ]. */
const CASES: readonly (readonly [string, string, string])[] = [
  ["R-CRW-010 izafat, zer", "کاغذی ہے پیرہن ہر پیکرِ تصویر کا", "پیکرِ"],
  ["R-CRW-010 izafat, zer", "لاف فریبِ سادہ دلی", "فریبِ"],
  ["R-CRW-011 izafat, hamza on he", "سینۂ شمشیر سے باہر ہے دم شمشیر کا", "سینۂ"],
  ["R-CRW-020 ataf, the و", "سراپا رہنِ عشق و ناگزیرِ الفتِ ہستی", "و"],
  ["R-CRW-020 ataf, the word before و", "کہ ہیں دکانِ متاعِ نظر در و دیوار", "در"],
  ["R-CRW-030 alif-wasl", "میں نے چاہا تھا کہ اندوہِ وفا سے چھوٹوں", "کہ"],
];

describe("R-TOK-010: a ZWNJ at a word's end changes nothing (#211)", () => {
  for (const [rule, line, word] of CASES) {
    for (const profile of PROFILES) {
      test(`R-TOK-010 ${profile}: ${rule}: ${word} in ${line}`, () => {
        const plain = scan(line, profile);
        expect(plain.level).toBe("fits");
        expect(line.split(" ")).toContain(word);
        const at = (form: string) =>
          line
            .split(" ")
            .map((w) => (w === word ? form : w))
            .join(" ");
        expect(scan(at(`${word}${ZWNJ}`), profile)).toEqual(plain);
        if (/\p{M}$/u.test(word)) {
          // Typed between the last letter and its mark.
          const before = word.replace(/(\p{M}+)$/u, `${ZWNJ}$1`);
          expect(scan(at(before), profile)).toEqual(plain);
        }
      });
    }
  }

  test("R-TOK-010 the word shown keeps its ZWNJ", () => {
    const { words } = engine.scanLine(`پیکرِ${ZWNJ} تصویر`, { profile: "improved" });
    expect(words.map((w) => w.surface)).toEqual([`پیکرِ${ZWNJ}`, "تصویر"]);
  });

  test("R-TOK-010, R-LEX-030: a ZWNJ inside a word still says where to split it", () => {
    const weights = (text: string) =>
      engine.scanLine(text, { profile: "improved" }).words.map((w) => w.readings[0]?.weights);
    // بزم (=-) and فروش (-=-). Typed as one, the first cut that reads is after بز.
    expect(weights(`بزم${ZWNJ}فروش`)).toEqual(["=--=-"]);
    expect(weights("بزمفروش")).toEqual(["===-"]);
  });
});
