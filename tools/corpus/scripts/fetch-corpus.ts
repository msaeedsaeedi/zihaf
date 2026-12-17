// SPDX-License-Identifier: GPL-2.0-only
// Builds the text corpora from Urdu Wikisource (WP-DAT-05; §7 "Corpora";
// C-05): Ghalib's ghazals, split by poem into development and held-out test
// parts, and the differential set of other classical poets. Also converts
// the spot-check set (docs/evidence/r4-testset.json).
//
//   bun run --cwd tools/corpus fetch            refetch the revisions pinned in data/corpus/sources.tsv
//   bun run --cwd tools/corpus fetch --update   fetch the current revisions and pin them
//
// Writes data/corpus/{sources,ghalib,differential,spot-check}.tsv and
// data/corpus/test/{ghalib.tsv,hashes.txt}, with the corrections of
// data/corpus/corrections.tsv applied to Ghalib's development lines.
// Labels are not touched.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  applyCorrections,
  readCorrections,
  lineHash,
  lineKey,
  parseDiwanPage,
  parsePoemPage,
  readTable,
  type Row,
  splitOf,
  tableFile,
  WIKISOURCE_LICENCE,
} from "@zihaf/data/corpus";
import { count, writeAll } from "@zihaf/data/write";

const ROOT = join(import.meta.dir, "..", "..", "..");
const CORPUS = join(ROOT, "data", "corpus");
const API = "https://ur.wikisource.org/w/api.php";
const DIWAN = "دیوان غالب/غزلیات/";

/**
 * Poets of the differential set: classical, all dead before 1915, so in the
 * public domain in Pakistan and India (C-05). `author` is their Wikisource
 * author page; a page counts only if its header names the same author.
 */
const POETS = [
  { slug: "mir", author: "میر تقی میر" },
  { slug: "dagh", author: "داغ دہلوی" },
  { slug: "atish", author: "حیدر علی آتش" },
  { slug: "nazir", author: "نظیر اکبر آبادی" },
  { slug: "zauq", author: "محمد ابراہیم ذوق" },
  { slug: "momin", author: "مومن خان مومن" },
  { slug: "sauda", author: "مرزا محمد رفیع سودا" },
  { slug: "dard", author: "خواجہ میر درد" },
  { slug: "nasikh", author: "بخش ناسخ" },
  { slug: "amir", author: "امیر مینائی" },
] as const;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** One API call, politely spaced; retries when the server asks to slow down. */
async function api(params: Record<string, string>): Promise<unknown> {
  // POST: fifty Urdu titles overflow a URL.
  const body = new URLSearchParams({ ...params, format: "json", formatversion: "2", maxlag: "5" });
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sleep(2000);
    const res = await fetch(API, {
      method: "POST",
      body,
      headers: { "User-Agent": "zihaf-corpus/1 (data script)" },
    });
    if (res.status === 429 || res.status === 503) {
      await sleep(20_000 * attempt);
      continue;
    }
    if (!res.ok)
      throw new Error(`wikisource: HTTP ${res.status} for ${body.toString().slice(0, 200)}`);
    const reply = (await res.json()) as { error?: { code: string } };
    if (reply.error?.code === "maxlag") {
      await sleep(10_000 * attempt);
      continue;
    }
    if (reply.error !== undefined) throw new Error(`wikisource: ${JSON.stringify(reply.error)}`);
    return reply;
  }
  throw new Error("wikisource: still rate-limited after 6 attempts");
}

interface Page {
  readonly pageid: number;
  readonly title: string;
  readonly revid: number;
  readonly text: string;
}

interface RevisionsReply {
  query?: {
    pages?: {
      pageid?: number;
      title: string;
      missing?: boolean;
      revisions?: { revid: number; slots: { main: { content: string } } }[];
    }[];
  };
}

/** Pages with their content, by title (current revision) or by pinned revision ID. */
async function pages(key: "titles" | "revids", values: readonly string[]): Promise<Page[]> {
  const out: Page[] = [];
  // One revision's content per page per call; 50 is the API's limit.
  for (let i = 0; i < values.length; i += 50) {
    const r = (await api({
      action: "query",
      prop: "revisions",
      rvprop: "ids|content",
      rvslots: "main",
      [key]: values.slice(i, i + 50).join("|"),
    })) as RevisionsReply;
    for (const p of r.query?.pages ?? []) {
      const rev = p.revisions?.[0];
      if (p.missing === true || rev === undefined || p.pageid === undefined)
        throw new Error(`wikisource: no content for ${p.title}`);
      out.push({
        pageid: p.pageid,
        title: p.title,
        revid: rev.revid,
        text: rev.slots.main.content,
      });
    }
  }
  return out;
}

/** Every main-namespace title a page links to. */
async function links(title: string): Promise<string[]> {
  const out: string[] = [];
  let cont: Record<string, string> = {};
  for (;;) {
    const r = (await api({
      action: "query",
      prop: "links",
      titles: title,
      plnamespace: "0",
      pllimit: "max",
      ...cont,
    })) as {
      query?: { pages?: { links?: { title: string }[] }[] };
      continue?: Record<string, string>;
    };
    out.push(...(r.query?.pages?.[0]?.links ?? []).map((l) => l.title));
    if (r.continue === undefined) return out;
    cont = r.continue;
  }
}

async function diwanTitles(): Promise<string[]> {
  const r = (await api({
    action: "query",
    list: "allpages",
    apprefix: DIWAN,
    aplimit: "max",
  })) as { query: { allpages: { title: string }[] } };
  return r.query.allpages.map((p) => p.title);
}

// Which pages: pinned revisions unless --update.
const update = process.argv.includes("--update");
const pinnedFile = join(CORPUS, "sources.tsv");
let fetched: Page[];
if (!update) {
  if (!existsSync(pinnedFile))
    throw new Error("no data/corpus/sources.tsv to refetch: run with --update");
  const pinned = readTable("sources", readFileSync(pinnedFile, "utf8"), "sources.tsv");
  fetched = await pages(
    "revids",
    pinned.map((s) => s.revision),
  );
} else {
  const titles = new Set(await diwanTitles());
  for (const p of POETS) for (const t of await links(`مصنف:${p.author}`)) titles.add(t);
  fetched = await pages("titles", [...titles]);
}

// The spot-check set (App. F, "Tool spot checks"): expected metres are the
// research run's, unverified until a published source gives them (ADR-036).
const spotJson = JSON.parse(
  readFileSync(join(ROOT, "docs", "evidence", "r4-testset.json"), "utf8"),
) as { id: string; cat: string; text: string; meter?: string; src?: string }[];
const spot: Row<"spotCheck">[] = spotJson.map((s) => ({
  id: s.id,
  group: s.cat,
  text: lineKey(s.text),
  metre: s.meter ?? "",
  source: s.src ?? "",
}));
const spotKeys = new Set(spot.map((s) => lineKey(s.text)));

const used = new Map<number, Page>();
const ghalib: Row<"ghalib">[] = [];
const differential: Row<"differential">[] = [];
for (const page of [...fetched].sort((a, b) => a.pageid - b.pageid)) {
  if (page.title.startsWith(DIWAN)) {
    for (const s of parseDiwanPage(page.text)) {
      const poem = `ghalib:${page.pageid}:${s.section}`;
      s.lines.forEach((text, k) =>
        ghalib.push({ poem, n: String(k + 1), text, source: `ws:${page.pageid}` }),
      );
      if (s.lines.length > 0) used.set(page.pageid, page);
    }
    continue;
  }
  const poem = parsePoemPage(page.text);
  // Headers vary: the takhallus mark (ؔ), extra spaces.
  const name = (a: string): string =>
    a
      .replace(/\u0614/gu, "")
      .replace(/\s+/gu, " ")
      .trim();
  const poet = POETS.find((p) => poem !== undefined && name(poem.author) === name(p.author));
  if (poem === undefined || poet === undefined) continue;
  used.set(page.pageid, page);
  poem.lines.forEach((text, k) =>
    differential.push({
      poem: `${poet.slug}:${page.pageid}`,
      n: String(k + 1),
      poet: poet.slug,
      text,
      source: `ws:${page.pageid}`,
    }),
  );
}

// At most PER_POET lines per poet, whole poems in hash order, so that the
// set stays within 10–20k lines (§7) and no poet dominates it.
const PER_POET = 3500;
const capped: Row<"differential">[] = [];
for (const p of POETS) {
  const mine = differential.filter((r) => r.poet === p.slug);
  const order = [...new Set(mine.map((r) => r.poem))].sort((a, b) =>
    lineHash(a) < lineHash(b) ? -1 : 1,
  );
  const keep = new Set<string>();
  let n = 0;
  for (const poem of order) {
    if (n >= PER_POET) break;
    keep.add(poem);
    n += mine.filter((r) => r.poem === poem).length;
  }
  capped.push(...mine.filter((r) => keep.has(r.poem)));
}

// A Ghalib poem with a spot-check line stays in development: the spot-check
// set is read by tests, and the held-out part must not be (§7).
const forcedDev = new Set(ghalib.filter((r) => spotKeys.has(lineKey(r.text))).map((r) => r.poem));
const isTest = (poem: string): boolean => !forcedDev.has(poem) && splitOf(poem) === "test";

// Typing errors in development lines that Pritchett's text shows, corrected
// in a reviewed table (#119, ADR-030). Held-out lines stay as typed (eval
// protocol §2.2); the lint rejects a correction for one (L-36).
const corrections = readCorrections(
  readFileSync(join(CORPUS, "corrections.tsv"), "utf8"),
  "corrections.tsv",
);
for (const c of corrections) {
  if (isTest(c.line.replace(/:\d+$/u, "")))
    throw new Error(`corrections.tsv: ${c.line} is a held-out line`);
}
const corrected = applyCorrections(ghalib, corrections);
// The split keeps a poem in development by its spot-check lines as typed;
// the lint (L-33) checks that on the corrected text. They agree unless a
// correction removes a poem's only spot-check line.
const pinnedAfter = new Set(
  corrected.filter((r) => spotKeys.has(lineKey(r.text))).map((r) => r.poem),
);
for (const p of forcedDev)
  if (!pinnedAfter.has(p))
    throw new Error(`corrections.tsv: corrects the only spot-check line of ${p}`);
const dev = corrected.filter((r) => !isTest(r.poem));
const test = corrected.filter((r) => isTest(r.poem));
const hashes = [...new Set(test.map((r) => lineHash(r.text)))].sort();

const cappedSources = new Set([...ghalib, ...capped].map((r) => r.source));
const sources: Row<"sources">[] = [...used.values()]
  .filter((p) => cappedSources.has(`ws:${p.pageid}`))
  .sort((a, b) => a.pageid - b.pageid)
  .map((p) => ({
    source: `ws:${p.pageid}`,
    title: p.title,
    revision: String(p.revid),
    licence: WIKISOURCE_LICENCE,
  }));

await writeAll(
  CORPUS,
  new Map([
    ["sources.tsv", tableFile("sources", sources)],
    ["ghalib.tsv", tableFile("ghalib", dev)],
    ["differential.tsv", tableFile("differential", capped)],
    ["spot-check.tsv", tableFile("spotCheck", spot)],
    ["test/ghalib.tsv", tableFile("ghalib", test)],
    ["test/hashes.txt", `${hashes.join("\n")}\n`],
  ]),
);

const poems = (rows: readonly { poem: string }[]): number => new Set(rows.map((r) => r.poem)).size;
console.log(
  `data/corpus: ${count(sources.length)} pages; Ghalib ${count(poems(dev))} poems (${count(dev.length)} lines) development, ${count(poems(test))} (${count(test.length)}) held out, ${count(forcedDev.size)} kept in development for the spot-check set; differential ${count(capped.length)} lines (${POETS.map((p) => `${p.slug} ${count(capped.filter((r) => r.poet === p.slug).length)}`).join(", ")}); spot-check ${spot.length}`,
);
