// SPDX-License-Identifier: GPL-2.0-only
// Matcher parity with the legacy oracle (WP-ENG-05; QR-01; R-MTR-001..004,
// R-MTR-010, R-MTR-030). Needs Docker for tools/oracle/.
//
//   bun packages/data/scripts/metre-parity.ts
//
// Seeded lines of words with given readings go through the oracle in mode
// `metre`, which runs the legacy cross-word rules and then findMeter. Most
// lines are built from a catalogue pattern and then disturbed, so that many
// match and many nearly match; the rest are random. The inputs and legacy's
// reading paths become the engine's parity fixture
// (packages/engine/test/fixtures/metre.jsonl). The same seed gives the same
// file.

import { join } from "node:path";
import { readMetres } from "../src/catalogue/index.ts";
import { runOracle } from "../src/legacy/oracle.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const SEED = 20261211;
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

// --- Catalogue --------------------------------------------------------------

// Regular and rubai metres: the fixed patterns this matcher covers. Hindi and
// zamzama lines (R-MTR-020, WP-ENG-06) still appear in the oracle's answers.
const metres = readMetres(await Bun.file(join(ROOT, "data", "catalogue", "metres.tsv")).text())
  .filter((m) => m.group === "regular" || m.group === "rubai")
  .map((m) => m.pattern.replaceAll("/", ""));
const caesural = metres.filter((p) => p.includes("+"));

// --- Words ------------------------------------------------------------------

// Plain consonant words: no cross-word rule applies to them.
const PLAIN = ["دل", "کم", "بس", "تب", "سر", "شب", "رنگ", "غم", "مست", "نظر"];
// Words the cross-word rules act on: ataf, the article, alif-wasl, izafat.
const ACTIVE = ["و", "الدل", "اب", "آج", "دلِ", "غمِ", "شبٔ"];

const weight = (): string => pick(["=", "=", "-", "-", "x"]);
const randomCode = (n: number): string => Array.from({ length: n }, weight).join("");

/** One word: its text and readings; `code` is put among some others. */
function wordField(code: string, active: number): string {
  const w = rand() < active ? pick(ACTIVE) : pick(PLAIN);
  const codes = [code];
  for (let k = int(0, 2); k > 0; k--) {
    const n = Math.max(1, code.length + int(-1, 1));
    codes.splice(int(0, codes.length), 0, rand() < 0.02 ? "" : randomCode(n));
  }
  // The oracle reads an empty field as no codes: one code is never empty.
  if (codes.length === 1 && codes[0] === "") codes[0] = "=";
  const ids = rand() < 0.2 ? "-1" : String(int(1, 99_999));
  return `${w}|${w.length}|${ids}|${codes.join(",")}`;
}

/** Cut `s` into words of 1 to 4 syllables, sometimes ending one at `at`. */
function cut(s: string, at: number): string[] {
  const words: string[] = [];
  let i = 0;
  while (i < s.length) {
    let n = Math.min(int(1, 4), s.length - i);
    // A word of two or more syllables ending one past the caesura is the
    // case legacy's caesura check looks at (R-MTR-010, parity).
    if (at > 1 && i < at - 1 && i + n > at - 1 && rand() < 0.5) n = at - i;
    words.push(s.slice(i, i + n));
    i += n;
  }
  return words;
}

function metreLine(): string {
  const p = rand() < 0.3 ? pick(caesural) : pick(metres);
  const c = p.indexOf("+");
  const shortAtCaesura = c >= 0 && rand() < 0.4;
  let s = p.replace("+", shortAtCaesura ? "-" : "");
  if (rand() < 0.4) s += rand() < 0.2 ? "x" : "-";
  const ws = Array.from(s, (w) => (rand() < 0.12 ? "x" : w));
  if (rand() < 0.3) {
    const k = int(0, ws.length - 1);
    ws[k] = ws[k] === "=" ? "-" : "=";
  }
  if (rand() < 0.1) ws.splice(int(0, ws.length - 1), 1);
  const at = c >= 0 ? c + 1 : -1;
  const active = rand() < 0.3 ? 0.25 : 0;
  return cut(ws.join(""), at)
    .map((code) => wordField(rand() < 0.01 ? "" : code, active))
    .join("\t");
}

function randomLine(): string {
  return Array.from({ length: int(2, 7) }, () => wordField(randomCode(int(1, 4)), 0.2)).join("\t");
}

const lines = Array.from({ length: CASES }, () => (rand() < 0.8 ? metreLine() : randomLine()));

// --- Oracle -----------------------------------------------------------------

const out = await runOracle("metre", lines);
const fixture = out.map((o, i) =>
  JSON.stringify(
    o.error !== undefined
      ? { in: lines[i], error: o.error.split(":")[0] }
      : { in: lines[i], results: o.results },
  ),
);
const errors = out.filter((o) => o.error !== undefined).length;
const matched = out.filter((o) => Array.isArray(o.results) && o.results.length > 0).length;
await writeAll(
  ROOT,
  new Map([["packages/engine/test/fixtures/metre.jsonl", `${fixture.join("\n")}\n`]]),
);
console.log(
  `${count(lines.length)} lines, ${count(matched)} with a match, ${count(errors)} with a legacy exception`,
);
