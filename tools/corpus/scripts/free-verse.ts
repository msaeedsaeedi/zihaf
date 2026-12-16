// SPDX-License-Identifier: GPL-2.0-only
// How R-POEM-030 does on real free verse (FR-TAQ-10, ADR-035): nazms of
// Miraji and Tasadduq Husain Khalid, two of the form's first poets, against
// prose, mixed verse and poems in a metre.
//
//   bun run --cwd tools/corpus report:free-verse [--cache DIR] [--report]
//
// Reads the Wikisource revisions pinned in free-verse-pages.tsv, kept in DIR
// (default ~/.cache/zihaf/free-verse), so a rerun fetches nothing. Their text
// is not committed: Khalid is not yet in the public domain in India (C-05).
// --report writes docs/evidence/free-verse.md, with figures and titles only;
// otherwise the report goes to standard output.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { catalogueArtefact, readFeet, readMetres } from "@zihaf/data/catalogue";
import { readTable } from "@zihaf/data/corpus";
import { trainG2p, trainingWords } from "@zihaf/data/g2p";
import { encodeLexicon, keyReadings, readLexicon } from "@zihaf/data/lexicon";
import { count, writeAll } from "@zihaf/data/write";
import { createEngine, type LineResult, type PoemResult } from "@zihaf/engine";

const ROOT = join(import.meta.dir, "..", "..", "..");
const API = "https://ur.wikisource.org/w/api.php";
const args = process.argv.slice(2);
const cacheAt = args.indexOf("--cache");
const CACHE =
  cacheAt < 0
    ? join(homedir(), ".cache", "zihaf", "free-verse")
    : (args[cacheAt + 1] ?? "free-verse");

interface Page {
  readonly kind: string;
  readonly poet: string;
  readonly revision: string;
  readonly title: string;
}
const pages = readFileSync(join(import.meta.dir, "..", "free-verse-pages.tsv"), "utf8")
  .trimEnd()
  .split("\n")
  .slice(1)
  .map((row): Page => {
    const [kind = "", poet = "", , revision = "", title = ""] = row.split("\t");
    if (!/^\d+$/.test(revision) || title === "") throw new Error(`pages: bad row ${row}`);
    return { kind, poet, revision, title };
  });

const file = (revision: string): string => join(CACHE, `${revision}.txt`);
async function fetchMissing(): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  const missing = pages.filter((p) => !existsSync(file(p.revision))).map((p) => p.revision);
  for (let i = 0; i < missing.length; i += 20) {
    await Bun.sleep(3000);
    const r = await fetch(API, {
      method: "POST",
      headers: { "User-Agent": "zihaf-corpus/1.0" },
      body: new URLSearchParams({
        action: "query",
        prop: "revisions",
        rvprop: "ids|content",
        rvslots: "main",
        revids: missing.slice(i, i + 20).join("|"),
        format: "json",
        formatversion: "2",
        maxlag: "5",
      }),
    });
    if (!r.ok) throw new Error(`Wikisource: ${r.status}; run again later`);
    const got = (await r.json()) as {
      query?: {
        pages?: {
          revisions?: { revid: number; slots: { main: { content: string } } }[];
        }[];
      };
    };
    for (const p of got.query?.pages ?? [])
      for (const v of p.revisions ?? []) writeFileSync(file(String(v.revid)), v.slots.main.content);
  }
}
await fetchMissing();

const clean = (s: string): string => s.replace(/\s+/g, " ").trim();
/** A poem page's lines: the poem block without its markup. */
function verse(p: Page): string[] {
  const text = readFileSync(file(p.revision), "utf8");
  const block = /<poem>(.*?)<\/poem>/su.exec(text)?.[1] ?? text;
  return block
    .replace(/\{\{.*?\}\}|\[\[.*?\]\]|<[^>]+>|__\w+__/gsu, " ")
    .split("\n")
    .map((l) => clean(l.replace(/'{2,}/g, "").replace(/^[:*]+/, "")))
    .filter((l) => l !== "" && !/^[|={}]/.test(l));
}
/** A prose page's sentences of three to fourteen words, verse and notes left out. */
function sentences(p: Page): string[] {
  return readFileSync(file(p.revision), "utf8")
    .replace(/<poem>.*?<\/poem>|\{\{.*?\}\}|<ref.*?<\/ref>|<[^>]+>|\[\[[^\]]*\]\]/gsu, " ")
    .replace(/[A-Za-z0-9'=*#|:;()«»"“”‘’[\]]+/gu, " ")
    .split(/[\n۔؟!،؛]/u)
    .map(clean)
    .filter((s) => {
      const n = s.split(" ").length;
      return n >= 3 && n <= 14;
    });
}

const data = (...p: string[]): string => readFileSync(join(ROOT, "data", ...p), "utf8");
const readings = keyReadings(await readLexicon(join(ROOT, "data", "lexicon")));
const engine = createEngine({
  lexicon: encodeLexicon(readings).bytes,
  g2p: trainG2p(trainingWords(readings)).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(data("catalogue", "metres.tsv")),
        readFeet(data("catalogue", "feet.tsv")),
      ),
    ),
  ) as unknown,
});
const kept = new Map<string, LineResult>();
const scan = (lines: readonly string[]): PoemResult =>
  engine.poemOf(
    lines.map((l) => {
      const r = kept.get(l) ?? engine.scanLine(l);
      kept.set(l, r);
      return r;
    }),
  );

// Development lines only: the held-out part is not read (ADR-027).
const classical = new Map<string, string[]>();
for (const name of ["ghalib", "differential"] as const)
  for (const r of readTable(name, data("corpus", `${name}.tsv`), `${name}.tsv`))
    classical.set(r.poem, [...(classical.get(r.poem) ?? []), r.text]);
const poems = [...classical.values()];
const of = (kind: string): Page[] => pages.filter((p) => p.kind === kind);
const nazms = of("nazm").map((p) => ({ p, lines: verse(p) }));
const prose = of("prose").flatMap(sentences);

let seed = 20261216;
const below = (n: number): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return Math.floor((seed / 0x80000000) * n);
};
const pick = <T>(xs: readonly T[]): T => {
  const x = xs[below(xs.length)];
  if (x === undefined) throw new Error("nothing to pick from");
  return x;
};
const made = (n: number, size: number, line: () => string): string[][] =>
  Array.from({ length: n }, () => Array.from({ length: size }, line));
const runs = (lines: readonly string[], size: number): string[][] =>
  Array.from({ length: Math.floor(lines.length / size) }, (_, i) =>
    lines.slice(i * size, (i + 1) * size),
  );
const fragment = (words: number) => (): string => {
  const w = pick(prose).split(" ");
  const n = Math.min(words, w.length);
  const from = below(w.length - n + 1);
  return w.slice(from, from + n).join(" ");
};
const share = (xs: readonly (readonly string[])[]): string => {
  const free = xs.filter((x) => scan(x).free !== null).length;
  return `${count(free)} of ${count(xs.length)} (${((100 * free) / xs.length).toFixed(1)}%)`;
};

const SIZES = [4, 6, 8, 16];
const table = (name: string, sets: (size: number) => string[][]): string =>
  `| ${name} | ${SIZES.map((s) => share(sets(s))).join(" | ")} |`;

const results = nazms.map(({ p, lines }) => ({ p, lines, r: scan(lines) }));
const summary = (poet: string): string => {
  const mine = results.filter(({ p }) => p.poet === poet);
  const free = mine.filter(({ r }) => r.free);
  const fixed = mine.filter(({ r }) => r.dominant);
  const lines = free.reduce((n, x) => n + x.lines.length, 0);
  const fit = free.reduce((n, x) => n + (x.r.free?.lines.filter((l) => l).length ?? 0), 0);
  return `| ${poet} | ${mine.length} | ${free.length} | ${fixed.length} | ${mine.length - free.length - fixed.length} | ${count(fit)} of ${count(lines)} (${((100 * fit) / lines).toFixed(1)}%) |`;
};
/** A poem with one word, at random, gone from each of `n` lines at random. */
const damaged = (lines: readonly string[], n: number): string[] => {
  const hit = new Set<number>();
  while (hit.size < n) hit.add(below(lines.length));
  return lines.map((l, i) => {
    const w = l.split(" ");
    return hit.has(i) ? w.toSpliced(below(w.length), 1).join(" ") : l;
  });
};
const DAMAGE = [2, 4, 5, 6, 8];
const damage = (size: number): string => {
  const sets = poems.filter((p) => p.length >= size).map((p) => p.slice(0, size));
  return `| ${size} lines | ${DAMAGE.map((n) => (n > size ? "–" : share(sets.map((p) => damaged(p, n))))).join(" | ")} |`;
};
const git = (...a: string[]): string =>
  Bun.spawnSync(["git", ...a], { cwd: ROOT })
    .stdout.toString()
    .trim();
const dirty = git("status", "--porcelain", "--untracked-files=no") === "" ? "" : " with changes";

const report = `# Free verse

Generated by \`bun run --cwd tools/corpus report:free-verse --report\` (\`tools/corpus/scripts/free-verse.ts\`); do not edit by hand. The rule is R-POEM-030; the decision and what it was chosen from are in ADR-035.

Commit \`${git("rev-parse", "--short", "HEAD")}\`${dirty}.

## Nazms

${nazms.length} nazms of Miraji (d. 1949) and Tasadduq Husain Khalid (d. 1971), every nazm that Urdu Wikisource's pages on the two list, at the revisions pinned in \`tools/corpus/free-verse-pages.tsv\`. Their text is not committed (C-05). **They carry no labels**: no source names each poem's foot, and some of them are in a fixed metre, so the table shows how often the engine finds one foot or metre, not how often it is right. A line that fits may rest on a guess for a word the lexicon does not have. The rule was set on these poems, so this is not a held-out result.

| Poet | Nazms | Free verse | One metre | Neither | Lines that fit, in the free verse |
|---|--:|--:|--:|--:|--:|
${summary("miraji")}
${summary("khalid")}

| Poet | Nazm | Lines | Foot or metre | Fit it | Break a foot at the end |
|---|---|--:|---|--:|--:|
${results
  .map(({ p, lines, r }) => {
    const fit = r.free
      ? r.free.lines.filter((l) => l).length
      : r.dominant
        ? lines.length - r.outliers.length - r.lines.filter((l) => l.level === "notChecked").length
        : null;
    const broken = r.free ? r.free.lines.filter((l) => l?.endsInFoot).length : null;
    return `| ${p.poet} | ${p.title} | ${lines.length} | ${r.free ? `free: \`${r.free.footId}\`` : r.dominant ? `\`${r.dominant.metreId}\`` : "–"} | ${fit ?? "–"} | ${broken ?? "–"} |`;
  })
  .join("\n")}

## Text that is not free verse

How often each is called free verse, by the number of lines. Prose is ${count(prose.length)} sentences of three to fourteen words from ${of("prose").length} essays, a sentence to a line. Mixed verse takes each line from a poem picked at random from the ${count(poems.length)} development and differential poems, 400 times for each size; the fragments are 200 times each.

| Lines | ${SIZES.join(" | ")} |
|---|${SIZES.map(() => "--:").join("|")}|
${[
  table("Prose sentences", (s) => runs(prose, s)),
  ...[1, 2, 3, 4, 5].map((w) =>
    table(`Prose, ${w} word${w === 1 ? "" : "s"} a line`, (s) => made(200, s, fragment(w))),
  ),
  table("Mixed verse", (s) => made(400, s, () => pick(pick(poems)))),
  table("Runs of the nazms, for comparison", (s) => nazms.flatMap((n) => runs(n.lines, s))),
].join("\n")}

Whole poems in a metre: ${share(poems)} of the classical poems and ${share(of("ghazal").map(verse))} of Miraji's ghazals are called free verse.

Classical poems with faults, where free verse would hide them: the first lines of each poem long enough, with one word gone at random from some of the lines.

| Poem | ${DAMAGE.map((n) => `${n} lines damaged`).join(" | ")} |
|---|${DAMAGE.map(() => "--:").join("|")}|
${[8, 10, 14, 20].map(damage).join("\n")}
`;
if (args.includes("--report"))
  await writeAll(join(ROOT, "docs", "evidence"), new Map([["free-verse.md", report]]));
else console.log(report);
