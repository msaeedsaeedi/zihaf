// SPDX-License-Identifier: GPL-2.0-only
// Weight parity with the legacy oracle (WP-ENG-03; QR-01; R-WGT-010 to
// R-WGT-070, R-LEX-050, R-G2P-900). Needs Docker for tools/oracle/.
//
//   bun packages/data/scripts/weights-parity.ts [AruuzDB.sql]
//
// 1. Every weighing context of every lexicon reading, taken from the pinned
//    dump (src/legacy/contexts.ts), goes through legacy `assignCode` in the
//    oracle. The results become data/lexicon/migration/legacy-weights.tsv,
//    the reference for lint L-12.
// 2. Seeded random readings and unknown words go through the oracle too.
//    They become the engine's parity fixtures (packages/engine/test/fixtures/
//    weights-*.tsv), which the tests check on every run.
// 3. The port runs on the same inputs, and the lint runs on the lexicon.
//    docs/evidence/weights-parity.md reports both.
//
// The output is deterministic: the same dump and seed give the same files.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { assignCode, csTrim, guessCode, LegacyFault, removeAraab } from "@zihaf/engine";
import { type Context, legacyContexts } from "../src/legacy/contexts.ts";
import { readTables } from "../src/legacy/dump.ts";
import { migrate, TABLES } from "../src/legacy/migrate.ts";
import { loadDump } from "../src/legacy/pinned.ts";
import { legacyWeightsFile, readLegacyWeights } from "../src/lexicon/weights.ts";
import { type LexFile, lintLexicon } from "../src/lexicon/index.ts";
import { count, tsvTable, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const ORACLE = join(ROOT, "tools", "oracle", "run.sh");
const SEED = 20261207;
const ASSIGN_CASES = 12_000;
const GUESS_CASES = 2_500;
const DIRECTED_CASES = 1_000;

/** Runs the oracle in `mode` on `lines`; one parsed JSON object per line. */
async function oracle(
  mode: string,
  lines: readonly string[],
): Promise<{ results?: unknown; error?: string; oracle: string }[]> {
  const p = Bun.spawn(["sh", ORACLE, mode], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  void p.stdin.write(`${lines.join("\n")}\n`);
  await p.stdin.end();
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) throw new Error(`oracle ${mode} failed`);
  const objs = out
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l));
  if (objs.length !== lines.length)
    throw new Error(`oracle ${mode}: ${objs.length} results for ${lines.length} lines`);
  return objs;
}

/** An oracle result as a weight, or `!` and the exception name. */
const outcome = (o: { results?: unknown; error?: string }): string =>
  o.error !== undefined ? `!${o.error.split(":")[0]}` : String(o.results);

/** The port's result in the same form. */
function port(f: () => string): string {
  try {
    return f();
  } catch (e) {
    if (e instanceof LegacyFault) return `!${e.exception}`;
    throw e;
  }
}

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

// Letters the scans test by name come often; the rest stand for "other".
const LETTERS = Array.from("اآیےوہؤنتبرغشھںاییوونن" + "دکمسلجفقپگحعز");
const MARKS = Array.from("\u0651\u0650\u0652\u0656\u0658\u0670\u064B\u064D\u064E\u064F\u0654");
const COMMON = Array.from("\u0650\u0652\u064E\u064F\u0651");

function syllable(maxLetters: number): string {
  const n = 1 + Math.floor(rand() * maxLetters);
  let s = "";
  for (let i = 0; i < n; i++) {
    s += pick(LETTERS);
    const r = rand();
    if (r < 0.25) s += pick(COMMON);
    else if (r < 0.3) s += pick(MARKS);
    if (rand() < 0.03) s += pick(MARKS);
  }
  if (rand() < 0.02) s = pick(MARKS) + s;
  return s;
}

function assignCase(): string[] {
  const parts = Array.from({ length: 1 + Math.floor(rand() * 4) }, () => syllable(6));
  const sep = (): string => (rand() < 0.85 ? "+" : rand() < 0.5 ? " " : "+ ");
  let taqti = parts.reduce((a, p) => (a === "" ? p : a + sep() + p), "");
  if (rand() < 0.05) taqti = ` ${taqti}\u00A0`;
  const letters = removeAraab(parts.join(""));
  const word = rand() < 0.85 ? letters : rand() < 0.5 ? letters.slice(0, 2) : syllable(6);
  const languages = ["عربی", "فارسی", "سنسکرت", "", "عربی "].filter(() => rand() < 0.3);
  return [word, taqti, languages.join("|"), rand() < 0.2 ? "1" : "0"];
}

function guessCase(): string {
  return syllable(rand() < 0.15 ? 7 : 5);
}

// Directed cases for branches plain random input rarely reaches: ن with
// jazm at each position, words opening with آن (NoonGhunna, R-WGT-050), and
// words padded with ھ and ں, which count as letters for the guesswork but
// are removed before the scans (R-G2P-900).
function noonSyllable(): string {
  const letters = 3 + Math.floor(rand() * 3);
  const at = rand() < 0.3 ? -1 : Math.floor(rand() * (letters - 1));
  let s = at === -1 ? "آن\u0652" : "";
  for (let i = s === "" ? 0 : 2; i < letters; i++) {
    s += i === at ? "ن\u0652" : pick(LETTERS);
    if (i !== at && rand() < 0.3) s += pick(COMMON);
  }
  return s;
}

function directedAssignCase(): string[] {
  const parts = Array.from({ length: 1 + Math.floor(rand() * 2) }, noonSyllable);
  return [removeAraab(parts.join("")), parts.join("+"), "", "0"];
}

function directedGuessCase(): string {
  if (rand() < 0.5) return noonSyllable();
  let s = syllable(3);
  while (removeAraab(s).length < 4) s = (rand() < 0.5 ? "ھ" : "ں") + s;
  return s;
}

// --- Main -------------------------------------------------------------------

const { text } = await loadDump(process.argv[2]);
const tables = readTables(text, TABLES);
const { rows } = migrate(tables);
const kept = new Set(rows.map((r) => r.id));
// Legacy reads homographs in table-ID order; the contexts follow dump order,
// which is the same for the pinned dump. Fail if it ever is not.
const ids = (tables.get("mastertable") ?? []).map((r) => Number(r[0]));
if (ids.some((id, i) => i > 0 && id <= (ids[i - 1] ?? 0)))
  throw new Error("mastertable is not in ascending ID order");
const contexts = legacyContexts(tables, kept);
// Own contexts legacy never reaches: findWord stops at the first table with
// the word, in the order exceptions, mastertable, plurals, variations.
const wordsOf = (prefix: string): Set<string> =>
  new Set(contexts.filter((c) => c.via === "own" && c.id.startsWith(prefix)).map((c) => c.word));
const exceptionWords = new Set(
  (tables.get("exceptions") ?? []).map((r) => csTrim(String(r[1] ?? ""))),
);
const earlier: Record<string, Set<string>[]> = {
  m: [exceptionWords],
  p: [exceptionWords, wordsOf("m:")],
  v: [exceptionWords, wordsOf("m:"), wordsOf("p:")],
};
const shadowed = { m: 0, p: 0, v: 0 } as Record<string, number>;
for (const c of contexts) {
  const t = c.id[0] ?? "";
  if (c.via === "own" && (earlier[t] ?? []).some((ws) => ws.has(c.word)))
    shadowed[t] = (shadowed[t] ?? 0) + 1;
}
const line = (c: Context): string => [c.word, c.taqti, c.languages.join("|"), "0"].join("\t");
for (const c of contexts)
  if (/[\t\n|]/.test(c.word + c.taqti + c.languages.join("")))
    throw new Error(`${c.id}: tab, newline or | in an oracle input`);

console.error(`oracle: ${contexts.length} lexicon contexts`);
const lexOut = (await oracle("assign", contexts.map(line))).map(outcome);
const lexPort = contexts.map((c) =>
  port(() =>
    assignCode({
      word: c.word,
      syllables: c.taqti,
      arabic: c.languages.includes("عربی"),
      persian: c.languages.includes("فارسی"),
      modified: false,
    }),
  ),
);

const assignCases = [
  ...Array.from({ length: ASSIGN_CASES }, assignCase),
  ...Array.from({ length: DIRECTED_CASES }, directedAssignCase),
];
console.error(`oracle: ${assignCases.length} random readings`);
const assignOut = (
  await oracle(
    "assign",
    assignCases.map((c) => c.join("\t")),
  )
).map(outcome);
const assignPort = assignCases.map(([word = "", syllables = "", langs = "", modified]) => {
  const ls = langs === "" ? [] : langs.split("|");
  return port(() =>
    assignCode({
      word,
      syllables,
      arabic: ls.includes("عربی"),
      persian: ls.includes("فارسی"),
      modified: modified === "1",
    }),
  );
});

// Unknown words, through the oracle's empty lexicon (mode `guess`), so no
// lookup, derivation or compound split applies. A word ending in zer, hamza
// or ۂ also gets legacy's per-word izafat rule (R-CRW-010, WP-ENG-04) and is
// left out. `---` means no letter-count rule applied (R-G2P-910). The
// generated words hold no character legacy line cleaning changes, so the
// word the oracle scanned is the input, also when the scan threw.
const IZAFAT = /[\u0650\u0654\u06C2]$/u;
const guessWords = [
  ...new Set([
    ...Array.from({ length: GUESS_CASES }, guessCase),
    ...Array.from({ length: DIRECTED_CASES / 2 }, directedGuessCase),
  ]),
];
console.error(`oracle: ${guessWords.length} random unknown words`);
const guessRaw = await oracle("guess", guessWords);
const guesses: [string, string][] = [];
let izafat = 0;
let loneNoon = 0;
guessRaw.forEach((o, i) => {
  const input = guessWords[i] ?? "";
  if (IZAFAT.test(input)) {
    izafat++;
    return;
  }
  // Suffix derivation (R-LEX-020, WP-ENG-02), which legacy tries before
  // guessing, indexes past a lone ن and throws.
  if (removeAraab(input) === "ن") {
    loneNoon++;
    return;
  }
  if (o.error !== undefined) {
    guesses.push([input, outcome(o)]);
    return;
  }
  const ws = o.results as { word: string; codes: string[]; ids: number[] }[];
  const w = ws[0];
  if (ws.length !== 1 || w === undefined || w.word !== input || w.codes.length !== 1)
    throw new Error(`oracle guess: unexpected result for "${input}": ${JSON.stringify(ws)}`);
  guesses.push([input, w.codes[0] === "---" ? "" : (w.codes[0] ?? "")]);
});
guesses.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
const guessPort = guesses.map(([w]) => port(() => guessCode(w)));

// --- Files ------------------------------------------------------------------

const legacy = contexts.map((c, i) => ({ id: c.id, via: c.via, weight: lexOut[i] ?? "" }));
const weightsText = legacyWeightsFile(legacy);
const lexFiles: LexFile[] = [];
const LEX = join(ROOT, "data", "lexicon");
for (const name of (await readdir(LEX)).filter((f) => /^u[0-9A-F]+\.tsv$/.test(f)).sort())
  lexFiles.push({ name, bytes: new Uint8Array(await Bun.file(join(LEX, name)).arrayBuffer()) });
const notes = new Map(
  (await Bun.file(join(LEX, "migration", "parity-notes.tsv")).text())
    .split("\n")
    .slice(1)
    .filter((l) => l !== "")
    .map((l) => l.split("\t") as [string, string]),
);
// Otherwise the row's own note, which says why a link was cut.
const rowNote = new Map(
  rows.filter((r) => r.note !== "").map((r) => [r.id, `row note: ${r.note}`]),
);
const l12 = lintLexicon(lexFiles, [], readLegacyWeights(weightsText)).filter(
  (i) => i.rule === "L-12",
);

const differ = (a: readonly string[], b: readonly string[]): number[] =>
  a.flatMap((x, i) => (x === b[i] ? [] : [i]));
const lexDiff = differ(lexOut, lexPort);
const assignDiff = differ(assignOut, assignPort);
const guessDiff = differ(
  guesses.map((g) => g[1]),
  guessPort,
);
const faults = (xs: readonly string[]): number => xs.filter((x) => x.startsWith("!")).length;

const report: string[] = [
  "# Weight parity",
  "",
  "Generated by `packages/data/scripts/weights-parity.ts` (WP-ENG-03). Do not edit by hand; run the script again. Oracle `aruuz@058fcd6+driver@3`, modes `assign` and `guess`.",
  "",
  "The port (`packages/engine/src/weights/legacy.ts`) is checked against legacy `assignCode` and the unknown-word guesswork run unchanged in the oracle. The legacy code indexes strings without bounds checks; where it throws, the port must throw the same exception.",
  "",
  "| Input set | Cases | Legacy threw | Port agrees |",
  "|---|---:|---:|---:|",
  `| Lexicon readings in each weighing context (pinned dump) | ${count(contexts.length)} | ${count(faults(lexOut))} | ${count(contexts.length - lexDiff.length)} |`,
  `| Random readings, seed ${SEED} | ${count(assignCases.length)} | ${count(faults(assignOut))} | ${count(assignCases.length - assignDiff.length)} |`,
  `| Random unknown words, seed ${SEED} | ${count(guesses.length)} | ${count(faults(guesses.map((g) => g[1])))} | ${count(guesses.length - guessDiff.length)} |`,
  "",
  `Random unknown words: ${count(guessWords.length)} generated, scanned against an empty lexicon (oracle mode \`guess\`); ${count(izafat)} end in zer, hamza or ۂ, which legacy's per-word izafat rule changes (R-CRW-010, WP-ENG-04), and ${count(loneNoon)} are a lone ن, on which legacy's suffix derivation (R-LEX-020, WP-ENG-02) throws before any guessing; both were left out.`,
  "",
  "## Contexts",
  "",
  `A reading is weighed with the word the reader typed and the languages found so far, so one row can weigh differently by how it is reached (\`packages/data/src/legacy/contexts.ts\`). ${count(contexts.filter((c) => c.via === "own").length)} contexts are rows reached by their own word; ${count(contexts.filter((c) => c.via === "parent").length)} are variations reached through the first base row of their parent's word. Legacy looks a word up in exceptions, then base rows, then plurals, then variations, and stops at the first table that has it, so some own contexts are never reached in legacy: ${count(shadowed.m ?? 0)} base rows, ${count(shadowed.p ?? 0)} plurals and ${count(shadowed.v ?? 0)} variations. They are kept, because the engine reads every row by its own word.`,
  "",
  "## L-12 on the lexicon",
  "",
  `\`data/lexicon/migration/legacy-weights.tsv\` keeps the oracle's weight for each context. Lint L-12 weighs the lexicon as it is now with the port and warns where the result differs. On the migrated lexicon it warns ${count(l12.length)} times:`,
  "",
  "| Reading | Warning | Migration parity note |",
  "|---|---|---|",
  ...l12.map(
    (i) =>
      `| \`${i.id}\` | ${i.message.replaceAll("|", "\\|")} | ${(notes.get(i.id) ?? rowNote.get(i.id) ?? "none: needs a look").replaceAll("|", "\\|").replaceAll("<", "&lt;")} |`,
  ),
  "",
];
if (lexDiff.length + assignDiff.length + guessDiff.length > 0) {
  report.push("## Disagreements", "", "| Set | Input | Legacy | Port |", "|---|---|---|---|");
  for (const i of lexDiff.slice(0, 50))
    report.push(
      `| lexicon | ${contexts[i]?.id} \`${line(contexts[i] as Context)}\` | ${lexOut[i]} | ${lexPort[i]} |`,
    );
  for (const i of assignDiff.slice(0, 50))
    report.push(
      `| random | \`${assignCases[i]?.join(" ⇥ ")}\` | ${assignOut[i]} | ${assignPort[i]} |`,
    );
  for (const i of guessDiff.slice(0, 50))
    report.push(`| unknown | \`${guesses[i]?.[0]}\` | ${guesses[i]?.[1]} | ${guessPort[i]} |`);
  report.push("");
}

await writeAll(
  ROOT,
  new Map([
    ["data/lexicon/migration/legacy-weights.tsv", weightsText],
    [
      "packages/engine/test/fixtures/weights-assign.tsv",
      tsvTable(
        ["word", "syllables", "languages", "modified", "legacy"],
        assignCases.map((c, i) => [...c, assignOut[i] ?? ""]),
      ),
    ],
    ["packages/engine/test/fixtures/weights-guess.tsv", tsvTable(["word", "legacy"], guesses)],
    ["docs/evidence/weights-parity.md", report.join("\n")],
  ]),
);
console.error(
  `lexicon ${lexDiff.length}, random ${assignDiff.length}, unknown ${guessDiff.length} disagreements; L-12 ${l12.length} warnings`,
);
if (lexDiff.length + assignDiff.length + guessDiff.length > 0) process.exit(1);
