// SPDX-License-Identifier: GPL-2.0-only
// Builds data/corpus/pritchett-ghalib.tsv: Pritchett's metre for each of
// Ghalib's ghazals from *A Desertful of Roses* (R2), the catalogue metre
// whose pattern equals her chart's, and the development poem it matches.
// They are the labels of the Ghalib corpus (ADR-033).
//
//   bun run --cwd tools/corpus fetch:pritchett [--cache DIR] [--compare FILE]
//
// Fetches politely: one request every 3 s, named client, pages cached in
// DIR (default ~/.cache/zihaf/pritchett) so a rerun fetches nothing. Her
// pages are not committed. Only development poems are matched: the
// held-out labels are joined at the evaluation run (WP-RES-03) and not written
// here. check-pritchett-text.ts has matched those poems once, printing counts
// only (evaluation protocol §8).
// --compare checks a hand-made table (ghazal, code, …: her G code in the
// second column) against the pages, and reports ghazals it lacks.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readMetres } from "@zihaf/data/catalogue";
import {
  ghazalPage,
  matchEntry,
  parseGhazalPage,
  parseIndexPage,
  parseMetreChart,
  PRITCHETT_CHART,
  PRITCHETT_INDEXES,
  PRITCHETT_SITE,
  pritchettPages,
  readTable,
} from "@zihaf/data/corpus";
import { count, tsvTable, writeAll } from "@zihaf/data/write";

const ROOT = join(import.meta.dir, "..", "..", "..");

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const site = pritchettPages(opt("--cache"));
const page = site.page;

const chart = parseMetreChart(await page(PRITCHETT_CHART));
const metres = readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8"));
const byCode = new Map<string, string>();
for (const [code, pattern] of chart) {
  const hits = metres.filter((m) => m.supersededBy === null && m.pattern === pattern);
  if (hits.length === 1 && hits[0] !== undefined) byCode.set(code, hits[0].id);
}

const entries = [];
for (const p of PRITCHETT_INDEXES) entries.push(...parseIndexPage(await page(p)));
entries.sort((a, b) => a.ghazal - b.ghazal);
for (const [i, e] of entries.entries())
  if (e.ghazal !== i + 1) throw new Error(`index: ghazal ${i + 1} missing or repeated`);

const poems = new Map<string, string[]>();
const dev = readTable(
  "ghalib",
  readFileSync(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"),
  "ghalib.tsv",
);
for (const r of dev) {
  const lines = poems.get(r.poem) ?? [];
  lines[Number(r.n) - 1] = r.text;
  poems.set(r.poem, lines);
}
for (const [k, v] of poems)
  poems.set(
    k,
    v.filter((l) => l !== undefined),
  );

const rows: string[][] = [];
const claimed = new Map<string, number>();
let unmapped = 0;
for (const e of entries) {
  const { code, arshi } = parseGhazalPage(await page(ghazalPage(e.ghazal)));
  const metre = byCode.get(code) ?? "";
  if (metre === "") unmapped++;
  const m = matchEntry(e, poems);
  if (m !== null) {
    const prev = claimed.get(m.poem);
    if (prev !== undefined)
      throw new Error(`poem ${m.poem} matches ghazals ${prev} and ${e.ghazal}`);
    claimed.set(m.poem, e.ghazal);
  }
  rows.push([
    String(e.ghazal),
    code,
    metre,
    arshi,
    e.first,
    m?.poem ?? "",
    m === null ? "" : m.score.toFixed(2),
    PRITCHETT_SITE + ghazalPage(e.ghazal),
  ]);
}

await writeAll(
  join(ROOT, "data", "corpus"),
  new Map([
    [
      "pritchett-ghalib.tsv",
      tsvTable(["ghazal", "code", "metre", "arshi", "first_line", "poem", "score", "url"], rows),
    ],
  ]),
);
console.log(
  `${count(rows.length)} ghazals (${site.fetched()} pages fetched); ${claimed.size} of ${poems.size} development poems matched; ${unmapped} codes without a single catalogue metre`,
);

const compare = opt("--compare");
if (compare !== undefined) {
  const theirs = new Map(
    readFileSync(compare, "utf8")
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => l.split("\t"))
      .map(([g = "", c = ""]) => [g, c]),
  );
  const diff = rows.filter((r) => theirs.has(r[0] ?? "") && theirs.get(r[0] ?? "") !== r[1]);
  const missing = rows.filter((r) => !theirs.has(r[0] ?? "")).map((r) => r[0]);
  const extra = [...theirs.keys()].filter((g) => !rows.some((r) => r[0] === g));
  console.log(
    `compare: ${theirs.size} rows; ${diff.length} differ${diff.length ? ` (${diff.map((d) => `${d[0]} ${d[1]}≠${theirs.get(d[0] ?? "")}`).join(", ")})` : ""}; ${missing.length} missing${missing.length ? ` (${missing.join(", ")})` : ""}; ${extra.length} not hers${extra.length ? ` (${extra.join(", ")})` : ""}`,
  );
}
