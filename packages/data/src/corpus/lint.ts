// SPDX-License-Identifier: GPL-2.0-only
// Corpus lint (WP-DAT-05; §7 "Corpora", "Development and test split"; C-05).
//
//   L-30  every table parses: header, columns, no empty required cell
//   L-31  line and row IDs are unique, and a poem's lines are numbered 1..n
//   L-32  every line cites a pinned Wikisource page, and every page is cited
//   L-33  the split: a held-out poem hashes to the test part, a development
//         poem hashes to development unless it holds a spot-check line, and
//         no poem is in both parts
//   L-34  the hash list is exactly the held-out lines, and no other corpus
//         line is one of them (a leak)
//   L-35  a broken line names a development line and differs from it, and its
//         check, if any, is a known verdict
//   L-36  a correction names a development line, of a known kind, and the
//         line has its corrected text (the corpus was rebuilt after it)

import { verdictOf } from "./broken.ts";
import { CORRECTION_KINDS } from "./corrections.ts";
import { lineId, readTable, type Row } from "./model.ts";
import { lineHash, lineKey, splitOf } from "./split.ts";

export interface CorpusFiles {
  readonly sources: string;
  readonly ghalib: string;
  readonly differential: string;
  readonly spotCheck: string;
  readonly broken: string;
  readonly testGhalib: string;
  readonly testHashes: string;
  readonly corrections: string;
}

export interface CorpusFinding {
  readonly rule: string;
  readonly file: string;
  readonly message: string;
}

export function lintCorpus(f: CorpusFiles): CorpusFinding[] {
  const out: CorpusFinding[] = [];
  const err = (rule: string, file: string, message: string): void => {
    out.push({ rule, file, message });
  };
  const parse = <T extends Parameters<typeof readTable>[0]>(
    table: T,
    text: string,
    file: string,
    optional: Parameters<typeof readTable<T>>[3] = [],
  ): Row<T>[] => {
    try {
      return readTable(table, text, file, optional);
    } catch (e) {
      err("L-30", file, (e as Error).message);
      return [];
    }
  };
  const sources = parse("sources", f.sources, "sources.tsv");
  const dev = parse("ghalib", f.ghalib, "ghalib.tsv");
  const diff = parse("differential", f.differential, "differential.tsv");
  const spot = parse("spotCheck", f.spotCheck, "spot-check.tsv", ["metre", "source"]);
  const broken = parse("broken", f.broken, "broken.tsv", ["checked"]);
  const test = parse("ghalib", f.testGhalib, "test/ghalib.tsv");
  const corrections = parse("corrections", f.corrections, "corrections.tsv", ["checked"]);

  // L-31
  const numbered = (rows: readonly { poem: string; n: string }[], file: string): void => {
    const next = new Map<string, number>();
    for (const r of rows) {
      const want = (next.get(r.poem) ?? 0) + 1;
      if (r.n !== String(want)) err("L-31", file, `${r.poem}: line ${r.n}, expected ${want}`);
      next.set(r.poem, Number(r.n));
    }
  };
  numbered(dev, "ghalib.tsv");
  numbered(test, "test/ghalib.tsv");
  numbered(diff, "differential.tsv");
  const unique = (ids: readonly string[], file: string): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) err("L-31", file, `${id} listed twice`);
      seen.add(id);
    }
  };
  unique(
    sources.map((s) => s.source),
    "sources.tsv",
  );
  unique(
    spot.map((s) => s.id),
    "spot-check.tsv",
  );
  unique(
    broken.map((b) => b.id),
    "broken.tsv",
  );

  // L-32
  const known = new Set(sources.map((s) => s.source));
  const cited = new Set<string>();
  for (const [rows, file] of [
    [dev, "ghalib.tsv"],
    [test, "test/ghalib.tsv"],
    [diff, "differential.tsv"],
  ] as const)
    for (const r of rows) {
      cited.add(r.source);
      if (!known.has(r.source))
        err("L-32", file, `${lineId(r)}: source ${r.source} not in sources.tsv`);
    }
  for (const s of sources) {
    if (!/^ws:\d+$/u.test(s.source) || !/^\d+$/u.test(s.revision))
      err(
        "L-32",
        "sources.tsv",
        `${s.source}: not a pinned Wikisource page (ws:<page id>, revision)`,
      );
    if (!cited.has(s.source)) err("L-32", "sources.tsv", `${s.source}: cited by no line`);
  }

  // L-33
  const spotKeys = new Set(spot.map((s) => lineKey(s.text)));
  const devPoems = new Set(dev.map((r) => r.poem));
  const pinned = new Set(dev.filter((r) => spotKeys.has(lineKey(r.text))).map((r) => r.poem));
  for (const p of devPoems)
    if (splitOf(p) === "test" && !pinned.has(p))
      err("L-33", "ghalib.tsv", `${p} hashes to the test part and holds no spot-check line`);
  for (const p of new Set(test.map((r) => r.poem))) {
    if (splitOf(p) !== "test") err("L-33", "test/ghalib.tsv", `${p} hashes to development`);
    if (devPoems.has(p)) err("L-33", "test/ghalib.tsv", `${p} is in both parts`);
  }

  // L-34
  const listed = f.testHashes
    .replace(/\n$/u, "")
    .split("\n")
    .filter((h) => h !== "");
  const want = [...new Set(test.map((r) => lineHash(r.text)))].sort();
  if (listed.join("\n") !== want.join("\n"))
    err(
      "L-34",
      "test/hashes.txt",
      "is not the sorted hash list of test/ghalib.tsv: rerun fetch-corpus.ts",
    );
  const heldOut = new Set(listed);
  for (const [texts, file] of [
    [dev.map((r) => [lineId(r), r.text] as const), "ghalib.tsv"],
    [diff.map((r) => [lineId(r), r.text] as const), "differential.tsv"],
    [spot.map((r) => [r.id, r.text] as const), "spot-check.tsv"],
    [broken.map((r) => [r.id, r.text] as const), "broken.tsv"],
    [corrections.map((r) => [r.line, r.wikisource] as const), "corrections.tsv"],
    [corrections.map((r) => [r.line, r.corrected] as const), "corrections.tsv"],
  ] as const)
    for (const [id, text] of texts)
      if (heldOut.has(lineHash(text))) err("L-34", file, `${id} is a held-out line`);

  // L-35
  const devText = new Map(dev.map((r) => [lineId(r), r.text]));
  for (const b of broken) {
    if (!["drop", "add", "replace"].includes(b.op))
      err("L-35", "broken.tsv", `${b.id}: unknown op ${b.op}`);
    if (verdictOf(b.checked) === undefined)
      err("L-35", "broken.tsv", `${b.id}: unknown verdict ${b.checked}`);
    const from = devText.get(b.from);
    if (from === undefined)
      err("L-35", "broken.tsv", `${b.id}: ${b.from} is not a development line`);
    else if (lineKey(from) === lineKey(b.text))
      err("L-35", "broken.tsv", `${b.id}: same as ${b.from}`);
  }

  // L-36
  for (const c of corrections) {
    if (!(CORRECTION_KINDS as readonly string[]).includes(c.kind))
      err("L-36", "corrections.tsv", `${c.line}: unknown kind ${c.kind}`);
    const text = devText.get(c.line);
    if (text === undefined) err("L-36", "corrections.tsv", `${c.line} is not a development line`);
    else if (text !== c.corrected)
      err(
        "L-36",
        "corrections.tsv",
        `${c.line} is not corrected in ghalib.tsv: rerun fetch-corpus.ts`,
      );
  }
  return out;
}
