// SPDX-License-Identifier: GPL-2.0-only
// Lookup parity with the legacy oracle (WP-ENG-02; QR-01; R-LEX-001,
// R-LEX-060). Needs Docker for tools/oracle/ and takes about 20 minutes.
//
//   bun packages/data/scripts/lexicon-parity.ts
//
// Every lexicon key without a space (legacy splits a line on spaces, so it
// can never look up a multi-word key) goes to the oracle in mode `words`,
// one key per line, on the pinned dump. The answers become
// data/lexicon/migration/legacy-readings.tsv, which the data tests compare
// with the built lexicon on every run.

import { join } from "node:path";
import { runOracle } from "../src/legacy/oracle.ts";
import { keyReadings, legacyKeys, readLexicon } from "../src/lexicon/index.ts";
import { type LegacyLookup, legacyLookupsFile } from "../src/lexicon/lookup-parity.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const LEX = join(ROOT, "data", "lexicon");
// The oracle opens a MySQL connection per lookup; four engine containers
// share the one database.
const PARALLEL = 4;

interface Word {
  readonly word: string;
  readonly codes: readonly string[];
  readonly ids: readonly number[];
}

const rows = await readLexicon(LEX);
// Only keys in legacy's dictionary: a ں variant or an n:-only key is
// shadowed, and legacy weighs it by another path (R-LEX-020, heuristics).
const keys = legacyKeys(keyReadings(rows));
const size = Math.ceil(keys.length / PARALLEL);
const chunks = Array.from({ length: PARALLEL }, (_, i) => keys.slice(i * size, (i + 1) * size));
console.log(`${count(keys.length)} keys, ${PARALLEL} oracle runs`);
const answers = (await Promise.all(chunks.map((c) => runOracle("words", c)))).flat();

const lookups: LegacyLookup[] = keys.map((key, i) => {
  const a = answers[i];
  if (a === undefined) throw new Error(`no answer for ${key}`);
  if (a.error !== undefined)
    return { key, word: "", ids: "", codes: `!${a.error.split(":")[0] ?? ""}` };
  const ws = a.results as Word[];
  // One key is one token unless the legacy line cleaning splits or drops it.
  const first = ws.length === 1 ? ws[0] : undefined;
  return {
    key,
    word: ws.map((w) => w.word).join(" "),
    ids: first === undefined ? "" : first.ids.join(","),
    codes: first === undefined ? "" : first.codes.join("|"),
  };
});

await writeAll(
  ROOT,
  new Map([["data/lexicon/migration/legacy-readings.tsv", legacyLookupsFile(lookups)]]),
);
console.log("wrote data/lexicon/migration/legacy-readings.tsv");
