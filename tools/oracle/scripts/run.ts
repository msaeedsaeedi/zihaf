// SPDX-License-Identifier: GPL-2.0-only
// The oracle from the command line: lines on standard input, JSON lines on
// standard output (`poem` prints one JSON object for the whole poem).
//
//   bun run --cwd tools/oracle run exact < lines.txt > out.jsonl
//   bun run --cwd tools/oracle run fuzzy 99 < lines.txt > out.jsonl
//   bun run --cwd tools/oracle run assign < readings.tsv > out.jsonl
//   bun run --cwd tools/oracle down          stop and remove the database
//
// Modes: exact, fuzzy, poem, scan, words, guess (empty lexicon); assign,
// crossword and metre read readings and need no database.
import { compose, MODES, type Mode, runRaw } from "../src/oracle.ts";

const mode = process.argv[2];
if (mode === "down") {
  compose(["down", "-v"]);
} else if (MODES.includes(mode as Mode)) {
  process.stdout.write(await runRaw(mode as Mode, await Bun.stdin.text(), process.argv.slice(3)));
} else {
  console.error(`usage: run <${MODES.join("|")}> < input, or down`);
  process.exit(2);
}
