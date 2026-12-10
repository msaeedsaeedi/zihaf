// SPDX-License-Identifier: GPL-2.0-only
// Whole-line parity with the legacy oracle (WP-ENG-06; MS-2). Needs Docker
// for tools/oracle/ and takes about ten minutes.
//
//   bun packages/data/scripts/scan-parity.ts
//
// Every line of Mir Taqi Mir in data/corpus/differential.tsv and the
// spot-check set (data/corpus/spot-check.tsv) goes to the oracle in mode
// `scan`: legacy's line cleaning, lookup, cross-word rules and findMeter on
// the raw line. The corpora are public domain (C-05). The answers become
// packages/data/test/fixtures/scan.jsonl.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runOracle } from "../src/legacy/oracle.ts";
import { count, writeAll } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const CORPUS = join(ROOT, "data", "corpus");
const PARALLEL = 4;

/** Rows of a corpus TSV as objects keyed by its header. */
function rows(file: string): Record<string, string>[] {
  const [head = "", ...lines] = readFileSync(join(CORPUS, file), "utf8")
    .replace(/\n$/, "")
    .split("\n");
  const cols = head.split("\t");
  return lines.map((l) => {
    const f = l.split("\t");
    return Object.fromEntries(cols.map((c, i) => [c, f[i] ?? ""]));
  });
}

const inputs = [
  ...rows("spot-check.tsv").map((r) => ({ id: `spot:${r["id"]}`, text: r["text"] ?? "" })),
  ...rows("differential.tsv")
    .filter((r) => r["poet"] === "mir")
    .map((r) => ({ id: `${r["poem"]}:${r["n"]}`, text: r["text"] ?? "" })),
];

const lines = inputs.map((i) => i.text);
const size = Math.ceil(lines.length / PARALLEL);
const chunks = Array.from({ length: PARALLEL }, (_, i) => lines.slice(i * size, (i + 1) * size));
console.log(`${count(lines.length)} lines, ${PARALLEL} oracle runs`);
const out = (await Promise.all(chunks.map((c) => runOracle("scan", c)))).flat();
const fixture = out.map((o, i) =>
  JSON.stringify(
    o.error !== undefined
      ? { id: inputs[i]?.id, in: lines[i], error: o.error.split(":")[0] }
      : { id: inputs[i]?.id, in: lines[i], results: o.results },
  ),
);
const errors = out.filter((o) => o.error !== undefined).length;
await writeAll(
  ROOT,
  new Map([["packages/data/test/fixtures/scan.jsonl", `${fixture.join("\n")}\n`]]),
);
console.log(`${count(lines.length)} lines, ${count(errors)} with a legacy exception`);
