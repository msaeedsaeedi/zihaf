// SPDX-License-Identifier: GPL-2.0-only
// Lookup-time readings (issue #86) against the legacy oracle: every word of
// packages/data/test/fixtures/lookup-time.jsonl (written by
// scripts/lookup-time-parity.ts) goes through lookupParity and the
// cross-word rules of a one-word line, as legacy's Scan does, on the lexicon
// built from data/lexicon/. The words are ones legacy's dictionary does not
// find: inflected forms, two keys written as one, random letters.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  crossWordParity,
  LegacyFault,
  type Lexicon,
  type LookedUp,
  lookupParity,
  openLexicon,
  tokeniseParity,
  type Reading,
  type Source,
} from "@zihaf/engine";
import {
  encodeLexicon,
  keyReadings,
  legacyId,
  readLegacyLookups,
  readLexicon,
} from "../src/lexicon/index.ts";
import type { LexRow } from "../src/legacy/migrate.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const rows: LexRow[] = await readLexicon(join(ROOT, "data", "lexicon"));
const byId = new Map(rows.map((r) => [r.id, r]));
const built: Lexicon = openLexicon(encodeLexicon(keyReadings(rows)).bytes);

/**
 * Legacy's own dictionary, as the oracle answered for every lexicon key
 * (data/lexicon/migration/legacy-readings.tsv). With it the port is checked
 * on its own; with the built lexicon, the differences of lookup parity
 * (R-LEX-001) carry through.
 */
function legacyDictionary(): Lexicon {
  const text = readFileSync(
    join(ROOT, "data", "lexicon", "migration", "legacy-readings.tsv"),
    "utf8",
  );
  const map = new Map<string, Reading[]>();
  for (const l of readLegacyLookups(text)) {
    // A key legacy rewrote, did not find, or failed on is not in its
    // dictionary; an empty code is a reading (L-08).
    if (l.word !== l.key || l.ids === "" || l.codes.startsWith("!")) continue;
    const ids = l.ids.split(",").map(Number);
    const codes = l.codes.split("|");
    // An exception row adds its id once and up to three codes
    // (Scansion.cs:1683–1701). Legacy's output does not say which row an
    // extra code came from; this gives them to the first exception. That
    // does not change the ids or codes lookup prints, only which row a code
    // is paired with, which this test does not check.
    const extra = codes.length - ids.length;
    const first = ids.findIndex((n) => n < -1);
    const owner = codes.map((_, k) =>
      extra > 0 && first >= 0 && k > first ? (k <= first + extra ? first : k - extra) : k,
    );
    map.set(
      l.key,
      codes.map((weight, k) => {
        const n = ids[owner[k] ?? k] ?? 0;
        const source: Source = n === -1 ? "alif-final" : n < 0 ? "exception" : "base";
        const id = n === -1 ? "" : n < 0 ? `e:${-n}` : `m:${n}`;
        return { weight, id, source, languages: [], sense: 0, viaParent: false, shadowed: false };
      }),
    );
  }
  const keys = [...map.keys()].sort();
  return {
    keys: keys.length,
    records: [...map.values()].reduce((a, r) => a + r.length, 0),
    find: (key) => (map.has(key) ? keys.indexOf(key) : -1),
    readings: (key) => map.get(key) ?? [],
    keyList: () => keys,
  };
}
const legacyDict = legacyDictionary();

interface Legacy {
  readonly word: string;
  readonly codes: string[];
  readonly ids: number[];
}
interface Case {
  readonly in: string;
  readonly results?: Legacy[];
  readonly error?: string;
}
const cases: Case[] = readFileSync(join(import.meta.dir, "fixtures", "lookup-time.jsonl"), "utf8")
  .replace(/\n$/, "")
  .split("\n")
  .map((l) => JSON.parse(l) as Case);

/** What the engine predicts the oracle prints for a one-word line. */
function predict(lex: Lexicon, word: string): string {
  let l: LookedUp;
  try {
    l = lookupParity(lex, word);
    const [w] = crossWordParity([{ ...l, ids: l.ids.map(() => 0) }]);
    const ids = l.ids.map((id) =>
      id === "" ? "-1" : (legacyId({ id, source: "base" }, byId) ?? `?${id}`),
    );
    return `${w?.word} ${ids.join(",")} ${w?.readings.map((r) => r.code).join("|")}`;
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}
const legacy = (c: Case): string => {
  if (c.error !== undefined) return `!${c.error}`;
  const [w] = c.results ?? [];
  return `${w?.word} ${w?.ids.join(",")} ${w?.codes.join("|")}`;
};

/**
 * The word lookup gets: the input after the engine's line cleaning
 * (R-NRM-900), as Scan gets it from Lines. A line it does not clean to one
 * word is shown as such, so the comparison fails.
 */
const token = (c: Case): string => {
  const ts = tokeniseParity(c.in);
  return ts.length === 1 ? (ts[0]?.text ?? "") : `<${ts.length} tokens>`;
};

describe("R-LEX-020 R-LEX-030 R-G2P-900 R-G2P-910: lookup-time readings", () => {
  const one = cases.filter((c) => c.error !== undefined || c.results?.length === 1);

  /**
   * The words where legacy throws on a stem's vowelled form (R-LEX-020): the
   * article and a one-letter stem (و، م، ت) whose `muarrab` legacy cuts by
   * two (:1918–2190). The lexicon artefact keeps no vowelled forms.
   */
  const MUARRAB = ["التئیں", "المتی", "الوئیں", "الوئے"];
  const shortMuarrab = (c: Case): boolean => MUARRAB.includes(c.in);

  test("on legacy's own dictionary, every word gets legacy's readings", () => {
    const bad = one.filter((c) => legacy(c) !== predict(legacyDict, token(c)));
    const rest = bad
      .filter((c) => !shortMuarrab(c))
      .map((c) => `${c.in}\n  legacy ${legacy(c)}\n  engine ${predict(legacyDict, token(c))}`);
    expect(rest).toEqual([]);
    // Exactly those words differ, each as described: legacy throws, and the
    // port finds a stem whose vowelled form in the rows has one letter.
    expect(bad.map((c) => c.in).sort()).toEqual(MUARRAB);
    for (const c of bad) {
      expect(c.error).toBe("ArgumentOutOfRangeException");
      const ids = lookupParity(legacyDict, token(c)).ids;
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect(Array.from(byId.get(id)?.muarrab ?? "").length).toBe(1);
    }
  });

  test("on the built lexicon, every other difference is one of lookup parity's", () => {
    // The keys the port reads, and whether either dictionary reads one differently.
    const view = (lex: Lexicon, key: string): string =>
      lex
        .readings(key)
        .filter((r) => !r.shadowed)
        .map((r) => `${legacyId(r, byId) ?? r.id}:${r.weight}`)
        .join(" ");
    const recording = (lex: Lexicon, seen: Set<string>): Lexicon => ({
      ...lex,
      find: (k) => (seen.add(k), lex.find(k)),
      readings: (k) => lex.readings(k),
    });
    const unexplained: string[] = [];
    let explained = 0;
    for (const c of one) {
      const want = legacy(c);
      const seen = new Set<string>();
      const got = predict(recording(built, seen), token(c));
      if (got === want) continue;
      if (shortMuarrab(c)) continue;
      const ownDict = predict(legacyDict, token(c)) === want;
      const dictDiffers = [...seen].some((k) => view(built, k) !== view(legacyDict, k));
      if (ownDict && dictDiffers) explained++;
      else unexplained.push(`${c.in}\n  legacy ${want}\n  engine ${got}`);
    }
    expect(unexplained).toEqual([]);
    console.log(`${one.length} words, ${explained} differ through the dictionary`);
    expect(explained).toBeLessThan(one.length / 50);
  });
});
