// SPDX-License-Identifier: GPL-2.0-only
// Cross-word parity with the legacy oracle (WP-ENG-04; QR-01; R-CRW-010,
// R-CRW-011, R-CRW-020, R-CRW-030, R-CRW-040). Needs Docker for tools/oracle/.
//
//   bun run --cwd tools/oracle parity:crossword
//
// Seeded random lines of words with given readings go through the oracle in
// mode `crossword`, which runs only the legacy cross-word rules. The inputs
// and legacy's results become the engine's parity fixture
// (packages/engine/test/fixtures/crossword.jsonl), which the tests check on
// every run. The output is deterministic: the same seed gives the same file.

import { join } from "node:path";
import { removeAraab } from "@zihaf/engine/internal";
import { runOracle } from "../src/oracle.ts";
import { count, writeAll } from "@zihaf/data/write";

const ROOT = join(import.meta.dir, "..", "..", "..");
const SEED = 20261210;
const CASES = 4_000;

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

// The rules test these letters by name; the rest stand for "a consonant".
const VOWELS = Array.from("اییےوہؤ");
const CONSONANTS = Array.from("دلمنبرکسغشت");
const LETTERS = [...VOWELS, ...CONSONANTS];
const ZER = "ِ";
const ZABAR = "َ";
const PESH = "ُ";
const HAMZA = "ٔ";
const MARKS = [ZER, ZABAR, PESH, HAMZA, "ْ", "ّ"];

function letters(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += pick(LETTERS);
    if (rand() < 0.15) s += pick(MARKS);
  }
  return s;
}

/** A word that reaches the rules: the endings and openings they test. */
function word(): string {
  const r = rand();
  if (r < 0.12) return "و";
  let w: string;
  const s = rand();
  if (s < 0.15) w = `ال${letters(int(1, 4))}`;
  else if (s < 0.3) w = `${pick(["ا", "آ"])}${letters(int(0, 4))}`;
  else w = letters(rand() < 0.3 ? 2 : int(1, 6));
  const e = rand();
  if (e < 0.15) w += ZER;
  else if (e < 0.22) w += HAMZA;
  else if (e < 0.25) w = rand() < 0.5 ? `${w}ۂ` : "ۂ";
  else if (e < 0.4) w += pick([ZABAR, PESH]);
  else if (e < 0.5) w = `${w}${pick(VOWELS)}`;
  // A word of marks only has no letters left once they are removed.
  if (rand() < 0.005) w = pick(MARKS);
  return w;
}

function code(): string {
  // Empty codes are rare in legacy (ataf leaves them), and make it throw.
  if (rand() < 0.01) return "";
  let c = "";
  for (let i = int(1, 5); i > 0; i--) c += pick(["=", "=", "-", "-", "x"]);
  return c;
}

function wordField(): string {
  const w = word();
  const bare = removeAraab(w).length;
  // Derivation can leave a length other than the letter count (R-LEX-020).
  const length = rand() < 0.9 ? bare : int(1, 5);
  // Legacy guesswork adds -1; only given readings have no ID.
  const ids = rand() < 0.1 ? "" : rand() < 0.3 ? "-1" : String(int(1, 99_999));
  // The oracle reads an empty field as no codes, so one code is never empty.
  const n = int(1, 3);
  const codes = Array.from({ length: n }, () => (n === 1 ? code() || "=" : code())).join(",");
  return `${w}|${length}|${ids}|${codes}`;
}

const lines = Array.from({ length: CASES }, () =>
  Array.from({ length: int(2, 5) }, wordField).join("\t"),
);

// --- Oracle -----------------------------------------------------------------

const out = await runOracle("crossword", lines);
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
  new Map([["packages/engine/test/fixtures/crossword.jsonl", `${fixture.join("\n")}\n`]]),
);
console.log(`${count(lines.length)} lines, ${count(errors)} with a legacy exception`);
