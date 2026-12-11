// SPDX-License-Identifier: GPL-2.0-only
// Checks the Ghalib corpus text against Pritchett's (R2, #119): each line of
// every poem matched to one of her ghazals, beside her closest line by
// consonants, with the engine's verdict on our line and whether it fits her
// metre. A line that differs from hers and fails her metre is likely a
// typing error in the Wikisource text; one that differs and fits is likely
// an edition variant or a spelling. Her text is evidence for a person to
// check, never a correction by itself (C-08).
//
//   bun packages/data/scripts/check-pritchett-text.ts [--lines FILE] [--out SHEET] [--ids-only] [--cache DIR]
//
// --lines names the corpus table (default data/corpus/ghalib.tsv); --out
// writes the differing lines to a review sheet (TSV), else they go to
// standard output. --ids-only prints counts, line IDs, scores and verdicts
// and never text: for the held-out part, whose text no agent reads (§7).
// Her pages come from the cache fetch-pritchett.ts fills.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { engineAt } from "../src/behaviour.ts";
import {
  compareText,
  ghazalPage,
  matchEntry,
  parseGhazalPage,
  parseIndexPage,
  parseMetreChart,
  parseVerses,
  PRITCHETT_CHART,
  PRITCHETT_INDEXES,
  PRITCHETT_SITE,
  pritchettPages,
  readTable,
} from "../src/corpus/index.ts";
import { readMetres } from "../src/catalogue/index.ts";
import { tsvTable } from "../src/write.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const idsOnly = args.includes("--ids-only");
const linesFile = opt("--lines") ?? join(ROOT, "data", "corpus", "ghalib.tsv");
const out = opt("--out");
if (idsOnly && out !== undefined) throw new Error("--ids-only writes no sheet");
const { page } = pritchettPages(opt("--cache"));

// Lines by poem, in order.
const poems = new Map<string, { n: string; text: string }[]>();
for (const r of readTable("ghalib", readFileSync(linesFile, "utf8"), linesFile)) {
  const lines = poems.get(r.poem) ?? [];
  lines.push({ n: r.n, text: r.text });
  poems.set(r.poem, lines);
}
for (const lines of poems.values()) lines.sort((a, b) => Number(a.n) - Number(b.n));
const texts = new Map([...poems].map(([k, v]) => [k, v.map((l) => l.text)]));

// Her metre codes as catalogue metres, as fetch-pritchett.ts maps them.
const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const byCode = new Map<string, string>();
for (const [code, pattern] of parseMetreChart(await page(PRITCHETT_CHART))) {
  const hits = metres.filter((m) => m.pattern === pattern);
  if (hits.length === 1 && hits[0] !== undefined) byCode.set(code, hits[0].id);
}

const entries = [];
for (const p of PRITCHETT_INDEXES) entries.push(...parseIndexPage(await page(p)));
entries.sort((a, b) => a.ghazal - b.ghazal);

const engine = await engineAt(ROOT);
const header = [
  "line",
  "score",
  "her_line",
  "ours",
  "hers",
  "level",
  "her_metre",
  "fits_hers",
  "url",
];
const rows: string[][] = [];
let matched = 0;
let compared = 0;
for (const e of entries) {
  const m = matchEntry(e, texts);
  if (m === null) continue;
  matched++;
  const html = await page(ghazalPage(e.ghazal));
  const metre = byCode.get(parseGhazalPage(html).code) ?? "";
  const lines = poems.get(m.poem) ?? [];
  const found = compareText(
    lines.map((l) => l.text),
    parseVerses(html),
  );
  for (const [i, f] of found.entries()) {
    compared++;
    if (f.score >= 1) continue;
    const r = engine.scanLine(f.ours, { profile: "parity" });
    const fits = metre === "" ? "" : r.matches.some((x) => x.metreId === metre) ? "yes" : "no";
    rows.push([
      `${m.poem}:${lines[i]?.n ?? ""}`,
      f.score.toFixed(2),
      f.at === "" ? "" : `${e.ghazal},${f.at}`,
      f.ours,
      f.hers,
      r.level,
      metre,
      fits,
      PRITCHETT_SITE + ghazalPage(e.ghazal),
    ]);
  }
}
// Most likely errors first: lines that fail her metre, then by score.
const rank = (r: readonly string[]): number => (r[7] === "no" ? 0 : r[7] === "" ? 1 : 2);
rows.sort(
  (a, b) =>
    rank(a) - rank(b) || Number(a[1]) - Number(b[1]) || (a[0] ?? "").localeCompare(b[0] ?? ""),
);

const summary = `${matched} poems matched to her ghazals; ${compared} lines compared; ${rows.length} differ, ${rows.filter((r) => r[7] === "no").length} of them outside her metre`;
if (idsOnly) {
  console.log(summary);
  for (const r of rows) console.log([r[0], r[1], r[5], r[7]].join("\t"));
} else if (out !== undefined) {
  writeFileSync(
    out,
    tsvTable(
      [...header, "verdict", "note"],
      rows.map((r) => [...r, "", ""]),
    ),
  );
  console.log(`${summary}; sheet ${out}`);
} else {
  console.log(summary);
  console.log(tsvTable(header, rows));
}
