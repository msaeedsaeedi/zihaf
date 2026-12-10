// SPDX-License-Identifier: GPL-2.0-only
// Builds the trusted broken set (WP-DAT-05; §7 "Corpora"; BM-ACC-07): from
// 1,000 seeded corruptions of development Ghalib lines, the ones the legacy
// oracle rejects (mode `exact`: no metre) although it accepts the line they
// were made from. Needs Docker (tools/oracle/run.sh).
//
//   bun packages/data/scripts/broken-corpus.ts
//
// Writes data/corpus/broken.tsv. The `checked` column of rows already in the
// file is kept, matched by source line and text (a rebuild renumbers rows):
// it records a person's check (§7) and is never generated.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  carryChecked,
  corrupt,
  lineId,
  readTable,
  type Row,
  tableFile,
} from "../src/corpus/index.ts";
import { runOracle } from "../src/legacy/oracle.ts";
import { count, writeAll } from "../src/write.ts";

const CORPUS = join(import.meta.dir, "..", "..", "..", "data", "corpus");
const SEED = 20261208;
const CANDIDATES = 1000;

const dev = readTable("ghalib", readFileSync(join(CORPUS, "ghalib.tsv"), "utf8"), "ghalib.tsv");
const candidates = corrupt(
  dev.map((r) => ({ id: lineId(r), text: r.text })),
  CANDIDATES,
  SEED,
);
const byId = new Map(dev.map((r) => [lineId(r), r.text]));
const originals = [...new Set(candidates.map((c) => c.from))];

/** Lines the oracle gives at least one metre, without an error. */
async function accepted(lines: readonly string[]): Promise<boolean[]> {
  const out = await runOracle("exact", lines);
  return out.map((o) => o.error === undefined && Array.isArray(o.results) && o.results.length > 0);
}
const fits = new Map(
  (
    await accepted(
      originals.map((id) => {
        const text = byId.get(id);
        if (text === undefined) throw new Error(`broken-corpus: ${id} is not a development line`);
        return text;
      }),
    )
  ).map((ok, i) => [originals[i], ok]),
);
const brokenFits = await accepted(candidates.map((c) => c.text));

const brokenFile = join(CORPUS, "broken.tsv");
const previous = existsSync(brokenFile)
  ? readTable("broken", readFileSync(brokenFile, "utf8"), "broken.tsv", ["checked"])
  : [];
const kept = candidates.flatMap((c, i) =>
  fits.get(c.from) === true && brokenFits[i] === false ? [{ ...c, id: `broken:${i + 1}` }] : [],
);
const checked = carryChecked(previous, kept);
const rows: Row<"broken">[] = kept.map((c, i) => ({
  id: c.id,
  text: c.text,
  from: c.from,
  op: c.op,
  checked: checked[i] ?? "",
}));
await writeAll(CORPUS, new Map([["broken.tsv", tableFile("broken", rows)]]));
console.log(
  `data/corpus/broken.tsv: ${count(rows.length)} of ${count(candidates.length)} candidates (${count(originals.filter((o) => fits.get(o) === true).length)} of ${count(originals.length)} source lines fit; ${count(brokenFits.filter(Boolean).length)} corruptions still fit)`,
);
