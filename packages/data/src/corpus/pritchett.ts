// SPDX-License-Identifier: GPL-2.0-only
// Pritchett's metre for each of Ghalib's ghazals, from *A Desertful of Roses*
// (R2), used as a cited cross-check of the expert's labels, never as truth
// (ADR-029). Parses her ghazal index pages, ghazal pages and metre chart,
// and matches her ghazals to the development poems of data/corpus/ghalib.tsv
// by the consonants of the first verse: her text is romanized, ours is in
// Urdu script, and Wikisource numbers the ghazals differently from her.

/** One ghazal of her index: number and first verse, romanized. */
export interface PritchettEntry {
  readonly ghazal: number;
  readonly first: string;
  readonly second: string;
}

const text = (html: string): string =>
  html
    .replace(/<[^>]+>/gu, " ")
    .replace(/&nbsp;/gu, " ")
    .replace(/&amp;/gu, "&")
    .replace(/&gt;/gu, ">")
    .replace(/&lt;/gu, "<")
    .replace(/\s+/gu, " ")
    .trim();

/**
 * Entries of one index page (`ghazindex_*.html`): `{NNN}` and the verse up
 * to the next rule (`<hr>`) or entry, its two lines split by `<br>`. Her
 * HTML is hand-written, so the markup between varies (split `<em>`s).
 */
export function parseIndexPage(html: string): PritchettEntry[] {
  const out: PritchettEntry[] = [];
  const re =
    /\{\s*<a\s+href="(\d{3})\/index_\d{3}\.html">\d{3}<\/a>\s*\}([\s\S]*?)(?=<hr|\{\s*<a\s+href="\d{3}\/|$)/gu;
  for (const m of html.matchAll(re)) {
    const parts = (m[2] ?? "")
      .split(/<br\s*\/?>/u)
      .map(text)
      .filter((l) => l !== "");
    const [first, second] = parts;
    if (first === undefined || second === undefined || parts.length > 2)
      throw new Error(`index: ghazal ${m[1]} has not two lines`);
    out.push({ ghazal: Number(m[1]), first, second });
  }
  return out;
}

/** The metre code (`G1`…) and Arshi's number from a ghazal page (`NNN/index_NNN.html`). */
export function parseGhazalPage(html: string): { readonly code: string; readonly arshi: string } {
  const code = /meter:\s*(G\d+)/u.exec(html)?.[1];
  if (code === undefined) throw new Error("ghazal page: no metre code");
  return { code, arshi: /Arshi #\s*(\d+)/u.exec(html)?.[1] ?? "" };
}

/** Her metre chart (`about/txt_meters.html`): code → pattern in catalogue notation, `+` at a quasi-caesura. */
export function parseMetreChart(html: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /<td[^>]*>\s*(G\d+)\s*(?:<br\s*\/?>)?\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/gu;
  for (const m of html.matchAll(re)) {
    const cell = text(m[2] ?? "");
    if (/^[=\-/\s]+$/u.test(cell))
      out.set(m[1] ?? "", cell.replace(/\s+/gu, "").replace(/\/\//gu, "+"));
  }
  return out;
}

/**
 * The consonants of a romanized line in her scheme (`;x` خ, `;G` غ, `;N`
 * ں, `.s` ص, `((` ع, `))` ء; `ch` چ, `sh` ش, `zh` ژ; aspiration written `h`).
 * Letters that Urdu script writes alike after the merge below share one
 * symbol; vowels, و and ی are dropped, since both scripts write them
 * unevenly.
 */
export function romanSkeleton(s: string): string {
  const t = s
    .replace(/;x/gu, "X")
    .replace(/\(\(|\)\)/gu, "")
    .replace(/[.;]/gu, "")
    .toLowerCase()
    .replace(/x/gu, "X")
    .replace(/zh/gu, "z")
    .replace(/sh/gu, "S")
    .replace(/ch/gu, "C");
  return single(t.replace(/[^bptdrszhnmlkqgfjcSCX]/gu, ""));
}

const URDU: Readonly<Record<string, string>> = {
  ب: "b",
  پ: "p",
  ت: "t",
  ٹ: "t",
  ط: "t",
  ث: "s",
  س: "s",
  ص: "s",
  ج: "j",
  چ: "C",
  ح: "h",
  خ: "X",
  د: "d",
  ڈ: "d",
  ذ: "z",
  ر: "r",
  ڑ: "r",
  ز: "z",
  ژ: "z",
  ض: "z",
  ظ: "z",
  ش: "S",
  غ: "g",
  ف: "f",
  ق: "q",
  ک: "k",
  ك: "k",
  گ: "g",
  ل: "l",
  م: "m",
  ن: "n",
  ں: "n",
  ہ: "h",
  ھ: "h",
  ه: "h",
  ۂ: "h",
  // Tā marbūṭa is read t (rahmat).
  ۃ: "t",
  ة: "t",
};

/**
 * A doubled consonant as one: she writes a geminate twice (`mudda((aa`),
 * Urdu script once with a diacritic (مدعا), and adjacent equal letters
 * across words then merge alike on both sides.
 */
const single = (s: string): string => s.replace(/(.)\1+/gu, "$1");

/** The consonants of an Urdu-script line, in the same symbols as {@link romanSkeleton}. */
export function urduSkeleton(s: string): string {
  let out = "";
  for (const ch of s) out += URDU[ch] ?? "";
  return single(out);
}

/** 1 − edit distance / longer length; 1 for equal strings. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++)
      cur[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = cur;
  }
  return 1 - (prev[n] ?? 0) / Math.max(a.length, n);
}

/** A match accepted only with this score and this lead over the next poem. */
export const MATCH_MIN = 0.8;
export const MATCH_LEAD = 0.1;

export interface Match {
  readonly poem: string;
  readonly score: number;
  readonly runnerUp: number;
}

/**
 * The development poem whose two consecutive lines best match the entry's
 * first verse, by consonants in order or by sorted word consonants, if the score is at least {@link MATCH_MIN} and leads the
 * next poem by {@link MATCH_LEAD}; otherwise null. Poems are given as their
 * lines in order.
 */
export function matchEntry(
  entry: PritchettEntry,
  poems: ReadonlyMap<string, readonly string[]>,
): Match | null {
  const verse = `${entry.first} ${entry.second}`;
  const target = romanSkeleton(verse);
  const targetWords = sortedWords(verse.split(/\s+/u).map(romanSkeleton));
  const scores: { poem: string; score: number }[] = [];
  for (const [poem, lines] of poems) {
    let best = 0;
    for (let i = 0; i + 1 < lines.length; i++) {
      const pair = `${lines[i]} ${lines[i + 1]}`;
      best = Math.max(
        best,
        similarity(target, urduSkeleton(pair)),
        similarity(targetWords, sortedWords(pair.split(/[\s،,؛!?؟]+/u).map(urduSkeleton))),
      );
    }
    scores.push({ poem, score: best });
  }
  scores.sort((x, y) => y.score - x.score || (x.poem < y.poem ? -1 : 1));
  const [top, next] = scores;
  if (top === undefined || top.score < MATCH_MIN) return null;
  const runnerUp = next?.score ?? 0;
  return top.score - runnerUp >= MATCH_LEAD ? { poem: top.poem, score: top.score, runnerUp } : null;
}

/**
 * Word skeletons sorted and joined, so a verse whose words two editions
 * order differently still matches (ghazal 200: Wikisource has چشمِ بتاں
 * محوِ تغافل where Pritchett has ma;hv-e ta;Gaaful chashm-e butaa;N).
 */
const sortedWords = (words: readonly string[]): string =>
  words
    .filter((w) => w !== "")
    .toSorted()
    .join(" ");
