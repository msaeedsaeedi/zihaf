// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-15 (#109): the improved profile's lookup sources after the
// lexicon's own rows (R-LEX-001): suffix derivation (R-LEX-020), the
// compound split (R-LEX-030) and the ں variant (R-WGT-050), each a switch
// with a floor cost.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEngine, DEFAULT_CONFIG } from "@zihaf/engine";
import {
  LegacyFault,
  type LookupSwitches,
  lookupImproved,
  lookupParity,
  PROVISIONAL_LOOKUP_COSTS,
  resolveConfig,
  tokenise,
  tokeniseParity,
} from "@zihaf/engine/internal";
import { catalogueArtefact, readFeet, readMetres } from "../src/catalogue/index.ts";
import { encodeLexicon, keyReadings } from "../src/lexicon/index.ts";
import { readTable } from "../src/corpus/model.ts";
import { built, recording, ROOT, rows } from "./dictionaries.ts";

const ALL: LookupSwitches = {
  derived: true,
  compound: true,
  noonVariant: true,
  model: true,
  lists: false,
  loanShort: false,
  finalCluster: false,
  spelling: false,
  hehAspirate: false,
  typedMarks: false,
};
const NONE: LookupSwitches = {
  derived: false,
  compound: false,
  noonVariant: false,
  model: false,
  lists: false,
  loanShort: false,
  finalCluster: false,
  spelling: false,
  hehAspirate: false,
  typedMarks: false,
};
const look = (key: string, sw: LookupSwitches, joins: number[] = []) =>
  lookupImproved(built, { key, joins }, sw).readings;
const has = (key: string): boolean => built.find(key) >= 0 && built.readings(key).length > 0;

describe("R-LEX-001: the improved lookup takes the first source with readings", () => {
  test("a word in the lexicon gets its own rows at no cost, whatever the switches", () => {
    for (const sw of [ALL, NONE]) {
      const r = look("دل", sw);
      expect(r.length).toBeGreaterThan(0);
      expect(
        r.every((x) => x.cost === 0 && x.source !== "derived" && x.source !== "compound"),
      ).toBe(true);
    }
  });

  test("the floor costs are 1 each until WP-ENG-09", () => {
    expect(PROVISIONAL_LOOKUP_COSTS).toEqual({
      derived: 1,
      compound: 1,
      noonVariant: 1,
      model: 1,
      tashdidDropped: 1,
      alifFinal: 1,
      flexUnlisted: 1,
      shortListedLong: 1,
      longListedShort: 1,
      loanFinalShort: 1,
      speltFull: 1,
      hehAspirate: 1,
      unvowelled: 1,
    });
  });
});

describe("R-LEX-020: suffix derivation in the improved profile, at lex.derived", () => {
  // The oracle fixture's words (lookup-time.jsonl) that the parity port
  // derives and that have no row of their own. The parity port is checked
  // against legacy on them; the improved profile runs the same derivation on
  // every row it reads, shadowed ones included.
  const derivedByParity = readFileSync(
    join(import.meta.dir, "fixtures", "lookup-time.jsonl"),
    "utf8",
  )
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as { in: string; results?: unknown[] })
    .filter((c) => c.results !== undefined && built.find(c.in) < 0)
    .flatMap((c) => {
      try {
        const p = lookupParity(built, c.in);
        return p.readings.every((r) => r.rules.includes("R-LEX-020"))
          ? [{ word: c.in, codes: [...new Set(p.readings.map((r) => r.code))] }]
          : [];
      } catch {
        return [];
      }
    });

  // R-LEX-026 reads verb forms first; this holds the rest to legacy's derivation.
  const verbForm = (word: string): boolean =>
    look(word, { ...NONE, derived: true }).some((r) => r.rules.includes("R-LEX-026"));

  test("it gives legacy's readings, plus any from rows legacy does not see", () => {
    let same = 0;
    let more = 0;
    const other: string[] = [];
    const nouns = derivedByParity.filter((c) => !verbForm(c.word));
    for (const { word, codes } of nouns) {
      const got = look(word, { ...NONE, derived: true });
      expect(got.every((r) => r.source === "derived" && r.cost === 1)).toBe(true);
      expect(got.every((r) => r.rules.includes("R-LEX-020") && r.ids.length > 0)).toBe(true);
      const weights = got.map((r) => r.weight);
      if (JSON.stringify(weights) === JSON.stringify(codes)) same++;
      else if (codes.every((c) => weights.includes(c))) more++;
      else other.push(`${word} ${codes.join(",")} → ${weights.join(",")}`);
    }
    // منگوای reads منگوانا's sourced row (n:155) beside the 2015 one.
    expect([derivedByParity.length, nouns.length, same, more]).toEqual([3236, 2701, 2672, 22]);
    // The row of جھنجھلا from a published source (sourced-weights.test.ts): its ن is
    // nasal (Platts p. 407), where legacy counted it. جہدوں's 2015 row is
    // superseded by its sourced one (n:144, ADR-049), whose weight the stem gives;
    // so is عوضوں's (n:194, #280). گرینڈ and خاوند have their نْ corrected (R-WGT-050, #305).
    // ڈانٹھ has a sourced row (n:217, #305).
    expect(other).toEqual([
      "الگرینڈ =-== → =-=-",
      "خاوندیں =-x → ==x",
      "ڈانٹھنا ==x → =-x",
      "عوضوںات -==- → =-=-",
      "جھنجھلااں =-=- → =-x",
      "جہدوںتی -==x → ==x",
      "جھنجھلاا ==x → =x",
    ]);
  });

  test("off, the same words are unknown", () => {
    for (const { word } of derivedByParity.slice(0, 200))
      expect(look(word, { ...NONE, compound: true }).some((r) => r.source === "derived")).toBe(
        false,
      );
  });

  test("a word of the lexicon is not derived again", () => {
    expect(has("لیتا")).toBe(false);
    expect(look("لیتا", ALL).map((r) => r.source)).toEqual(["derived"]);
  });
});

describe("R-LEX-030: the compound split in the improved profile, at lex.compound", () => {
  test("two known words typed without a space get their joined readings", () => {
    // ہے and کس are both in the lexicon; ہےکس is not.
    expect([has("ہے"), has("کس"), has("ہےکس")]).toEqual([true, true, false]);
    const got = look("ہےکس", { ...NONE, compound: true });
    const want = look("ہے", NONE).flatMap((a) => look("کس", NONE).map((b) => a.weight + b.weight));
    expect(got.map((r) => r.weight)).toEqual(want);
    expect(got.every((r) => r.source === "compound" && r.cost === 1)).toBe(true);
    expect(got.every((r) => r.rules.at(-1) === "R-LEX-030")).toBe(true);
    // Off, nothing.
    expect(look("ہےکس", { ...NONE, derived: true })).toEqual([]);
  });

  test("R-TOK-010: a ZWNJ boundary is tried before the cuts from the left", () => {
    // سرخانہ cuts as سر + خانہ and as سرخا + نہ; the first cut from the left
    // wins unless a ZWNJ marks the other.
    const at = (joins: number[]) =>
      look("سرخانہ", { ...NONE, compound: true }, joins).map((r) => r.ids.length);
    const left = look("سرخانہ", { ...NONE, compound: true });
    const zwnj = look("سرخانہ", { ...NONE, compound: true }, [4]);
    const parts = (a: string, b: string) =>
      look(a, NONE).flatMap((x) => look(b, NONE).map((y) => x.weight + y.weight));
    expect(left.map((r) => r.weight)).toEqual(parts("سر", "خانہ"));
    expect(zwnj.map((r) => r.weight)).toEqual(parts("سرخا", "نہ"));
    expect(at([4]).length).toBeGreaterThan(0);
  });

  test("one reading per joined weight, with the rows of every pair that makes it", () => {
    // آشنا + مفرد: two pairs of part readings join to one weight.
    const w = "آشنامفرد";
    expect(has(w)).toBe(false);
    const got = look(w, { ...NONE, compound: true });
    const pairs = look("آشنا", NONE).flatMap((a) =>
      look("مفرد", NONE).map((b) => ({ weight: a.weight + b.weight, ids: [...a.ids, ...b.ids] })),
    );
    const weights = [...new Set(pairs.map((p) => p.weight))];
    expect(pairs.length).toBeGreaterThan(weights.length);
    expect(got.map((r) => r.weight)).toEqual(weights);
    for (const r of got)
      expect([...r.ids].sort()).toEqual(
        [...new Set(pairs.filter((p) => p.weight === r.weight).flatMap((p) => p.ids))].sort(),
      );
  });

  test("no part is shorter than two letters", () => {
    // و (one letter) is in the lexicon, so a cut after it would be found.
    expect(has("و")).toBe(true);
    const w = "ودل";
    expect(has(w)).toBe(false);
    expect(look(w, { ...NONE, compound: true })).toEqual([]);
  });

  test("the second part may derive, at both costs", () => {
    // دل + لیتا: لیتا derives (R-LEX-020).
    const got = look("دللیتا", { ...NONE, compound: true, derived: true });
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((r) => r.cost === 2 && r.rules.includes("R-LEX-020"))).toBe(true);
    expect(look("دللیتا", { ...NONE, compound: true })).toEqual([]);
  });
});

describe("R-WGT-050: the ں variant of a ن entry costs lex.noon_variant", () => {
  // A key whose only rows are the ں variant built from a ن entry.
  const key = built
    .keyList()
    .find(
      (k) =>
        built.readings(k).length > 0 && built.readings(k).every((r) => r.source === "noon-ghunna"),
    );

  test("on, it is read at its cost; off, the word goes to derivation", () => {
    expect(key).toBeDefined();
    const k = key ?? "";
    const on = look(k, { ...NONE, noonVariant: true });
    expect(on.length).toBeGreaterThan(0);
    expect(on.every((r) => r.cost === 1 && r.rules.includes("R-WGT-050"))).toBe(true);
    expect(look(k, NONE)).toEqual([]);
    expect(look(k, { ...NONE, derived: true }).every((r) => r.source === "derived")).toBe(true);
  });
});

describe("WP-ENG-15: the switches are engine configuration", () => {
  const catalogue: unknown = JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  );
  const engine = createEngine({ lexicon: encodeLexicon(keyReadings(rows)).bytes, catalogue });

  test("all three are on by default, and a non-boolean is refused", () => {
    expect([
      DEFAULT_CONFIG.lookupDerived,
      DEFAULT_CONFIG.lookupCompound,
      DEFAULT_CONFIG.lookupNoonVariant,
    ]).toEqual([true, true, true]);
    expect(() =>
      resolveConfig(DEFAULT_CONFIG, { lookupDerived: "yes" as unknown as boolean }),
    ).toThrow("lookupDerived must be true or false");
  });

  test("a derived word is shown with its source and cost, and off it is unknown", () => {
    const on = engine.scanLine("لیتا رہا");
    expect(on.words[0]?.readings.map((r) => [r.source, r.cost, r.rules])).toEqual([
      ["derived", 1, ["R-LEX-020"]],
    ]);
    const off = engine.scanLine("لیتا رہا", { lookupDerived: false });
    expect(off.level).toBe("notChecked");
    expect(off.diagnostics.map((d) => d.code)).toContain("lex.unknown_word");
    // Each switch changes the configuration hash.
    expect(on.versions.config).not.toBe(off.versions.config);
  });
});

describe("R-LEX-001: what a line can look up (#146)", () => {
  // The artefact leaves out keys with a space. That is safe only while no
  // profile looks one up, so this fails if a lookup ever joins two words.
  test("no lookup in development verse has a space, in either profile", () => {
    const seen = new Set<string>();
    const lex = recording(built, seen);
    const on = {
      derived: true,
      compound: true,
      noonVariant: true,
      model: false,
      lists: false,
      loanShort: false,
      finalCluster: false,
      spelling: false,
      hehAspirate: false,
      typedMarks: false,
    };
    const text = readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8");
    for (const { text: line } of readTable("ghalib", text, "ghalib.tsv")) {
      for (const t of tokenise(line).tokens)
        lookupImproved(lex, { key: t.key, joins: t.joins, followed: true }, on);
      for (const t of tokeniseParity(line))
        try {
          lookupParity(lex, t.text);
        } catch (e) {
          if (!(e instanceof LegacyFault)) throw e;
        }
    }
    expect(seen.size).toBeGreaterThan(5_000);
    expect([...seen].filter((k) => /\s/u.test(k))).toEqual([]);
  });
});
