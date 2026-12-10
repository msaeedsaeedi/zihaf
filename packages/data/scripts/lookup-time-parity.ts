// SPDX-License-Identifier: GPL-2.0-only
// Lookup-time readings parity with the legacy oracle (issue #86; R-LEX-020,
// R-LEX-030, R-G2P-900, R-G2P-910). Needs Docker for tools/oracle/ and takes
// a few minutes.
//
//   bun packages/data/scripts/lookup-time-parity.ts
//
// Words that legacy's dictionary lookup does not find, so its later sources
// run: inflected forms of lexicon keys (one family per suffix rule of
// Scansion.cs:1871–3146), two keys written as one word (the compound split),
// and random letter strings (guesswork). Each goes to the oracle in mode
// `words` as a one-word line. The inputs are made from the public lexicon
// and a fixed seed, never from the private inputdata lines (C-05). The
// answers become packages/data/test/fixtures/lookup-time.jsonl.

import { join } from "node:path";
import { guessCode, LegacyFault } from "@zihaf/engine";
import { runOracle } from "../src/legacy/oracle.ts";
import { keyReadings, legacyKeys, readLexicon } from "../src/lexicon/index.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const SEED = 20261212;
const CASES = 6_000;
const PARALLEL = 4;

// --- Seeded inputs (mulberry32) ---------------------------------------------

let state = SEED;
function rand(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
const int = (lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));

const keys = legacyKeys(keyReadings(await readLexicon(join(ROOT, "data", "lexicon"))));
const known = new Set(keys);
const verbs = keys.filter((k) => k.endsWith("نا") && k.length > 3);
const LETTERS = Array.from("اآبپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھءیےئؤ");

/** Suffixes the derivation rules strip, in Scansion.cs order. */
const SUFFIXES = [
  "ں",
  "ئے",
  "تا",
  "تے",
  "تی",
  "تیں",
  "نا",
  "نے",
  "نی",
  "ئیں",
  "ا",
  "ے",
  "ی",
  "و",
  "ہ",
  "ؤ",
  "ات",
  "یات",
  "اں",
  "وں",
  "یں",
  "ؤں",
  "ان",
  "ئی",
];

function inflected(): string {
  const r = rand();
  // A verb stem with a participle or infinitive ending (the نا forms).
  if (r < 0.25)
    return (
      pick(verbs).slice(0, -2) +
      pick(["تا", "تے", "تی", "تیں", "ئے", "ئیں", "ا", "ے", "ی", "ؤں", "اں", "وں"])
    );
  const k = pick(keys);
  // A noun ending dropped before the plural (رستہ → رستوں, نظریہ → نظریات).
  if (r < 0.45 && /[ہا]$/.test(k))
    return k.slice(0, -1) + pick(["وں", "ات", "یات", "یں", "ے", "ؤں"]);
  // A final ن written ں.
  if (r < 0.5 && k.endsWith("ن")) return `${k.slice(0, -1)}ں`;
  // The Arabic article.
  if (r < 0.55) return `ال${k}`;
  return k + pick(SUFFIXES);
}

function compound(): string {
  return pick(keys) + pick(keys);
}

function unknown(): string {
  return Array.from({ length: int(1, 8) }, () => pick(LETTERS)).join("");
}

const words = new Set<string>();
while (words.size < CASES) {
  const r = rand();
  const w = r < 0.6 ? inflected() : r < 0.8 ? compound() : unknown();
  // Words the dictionary finds are covered by legacy-readings.tsv.
  if (!known.has(w) && !w.includes(" ")) words.add(w);
}
// Added after the first 6,000, which keep their order: two keys of five
// letters together (the split starts above four letters, R-LEX-030), and
// split words written with a vowel mark (legacy returns the halves bare).
const MARKS = ["\u064E", "\u0650", "\u064F"];
const short = keys.filter((k) => k.length === 2 || k.length === 3);
const extra = new Set<string>();
while (extra.size < 300) {
  const a = pick(short);
  const b = pick(short.filter((k) => k.length === 5 - a.length));
  if (!known.has(a + b) && !words.has(a + b)) extra.add(a + b);
}
while (extra.size < 600) {
  const w = compound();
  const i = int(1, w.length - 1);
  extra.add(w.slice(0, i) + pick(MARKS) + w.slice(i));
}
// Then five-letter words that split only because a typed mark leaves the
// letter-count scan without a code (R-G2P-900, then R-LEX-030). The engine
// only picks the inputs; the oracle gives the answers.
/** The scan sets no code; a word it fails on is left out. */
function scansToNothing(word: string): boolean {
  try {
    return guessCode(word) === "";
  } catch (e) {
    if (e instanceof LegacyFault) return false;
    throw e;
  }
}
const SCAN_MARKS = [...MARKS, "\u0652", "\u0651"];
const fives = [...short].sort();
let tries = 0;
while (extra.size < 700 && tries++ < 200_000) {
  const a = pick(fives);
  const b = pick(fives);
  if (a.length + b.length !== 5) continue;
  const i = int(1, 5);
  const word = (a + b).slice(0, i) + pick(SCAN_MARKS) + (a + b).slice(i);
  if (scansToNothing(word)) extra.add(word);
}
const lines = [...words, ...extra];

// --- Oracle -----------------------------------------------------------------

const size = Math.ceil(lines.length / PARALLEL);
const chunks = Array.from({ length: PARALLEL }, (_, i) => lines.slice(i * size, (i + 1) * size));
console.log(`${count(lines.length)} words, ${PARALLEL} oracle runs`);
const out = (await Promise.all(chunks.map((c) => runOracle("words", c)))).flat();
const fixture = out.map((o, i) =>
  JSON.stringify(
    o.error !== undefined
      ? { in: lines[i], error: o.error.split(":")[0] }
      : { in: lines[i], results: o.results },
  ),
);
const errors = out.filter((o) => o.error !== undefined).length;
await writeAll(
  ROOT,
  new Map([["packages/data/test/fixtures/lookup-time.jsonl", `${fixture.join("\n")}\n`]]),
);
console.log(`${count(lines.length)} words, ${count(errors)} with a legacy exception`);
