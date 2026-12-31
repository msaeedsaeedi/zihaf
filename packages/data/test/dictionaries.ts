// SPDX-License-Identifier: GPL-2.0-only
// Test helper: the two dictionaries the parity tests run lookup on. The
// lexicon built from data/lexicon/, and legacy's own dictionary as the
// oracle answered for every lexicon key. With legacy's, a port is checked on
// its own; with the built one, the differences of lookup parity (R-LEX-001)
// carry through.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Lexicon, openLexicon, type Reading, type Source } from "@zihaf/engine/internal";
import type { LexRow } from "../src/lexicon/model.ts";
import {
  encodeLexicon,
  keyReadings,
  legacyId,
  readLegacyLookups,
  readLexicon,
} from "../src/lexicon/index.ts";

export const ROOT = join(import.meta.dir, "..", "..", "..");
export const rows: LexRow[] = await readLexicon(join(ROOT, "data", "lexicon"));
export const byId = new Map(rows.map((r) => [r.id, r]));
export const built: Lexicon = openLexicon(encodeLexicon(keyReadings(rows)).bytes);

/** Legacy's own dictionary (data/lexicon/migration/legacy-readings.tsv). */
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
        return {
          weight,
          id,
          source,
          languages: [],
          sense: 0,
          viaParent: false,
          shadowed: false,
          parityOnly: false,
          syllables: null,
        };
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
export const legacyDict: Lexicon = legacyDictionary();

/** A key's readings as legacy prints them: legacy id and code, shadowed ones left out. */
export const view = (lex: Lexicon, key: string): string =>
  lex
    .readings(key)
    .filter((r) => !r.shadowed)
    .map((r) => `${legacyId(r, byId) ?? r.id}:${r.weight}`)
    .join(" ");

/** The lexicon, recording each key looked up. */
export const recording = (lex: Lexicon, seen: Set<string>): Lexicon => ({
  ...lex,
  find: (k) => (seen.add(k), lex.find(k)),
  readings: (k) => lex.readings(k),
});
