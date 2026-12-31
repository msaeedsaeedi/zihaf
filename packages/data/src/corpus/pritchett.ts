// SPDX-License-Identifier: GPL-2.0-only
// Pritchett's metre for each of Ghalib's ghazals, from *A Desertful of Roses*
// (R2): the labels of the Ghalib corpus (ADR-033). Parses her ghazal index pages, ghazal pages and metre chart,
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

/** One verse of a ghazal page: its number, whether she marks it unpublished (`x`), and its two lines, romanized. */
export interface PritchettVerse {
  readonly verse: number;
  readonly unpublished: boolean;
  readonly lines: readonly [string, string];
}

/**
 * The verses of a ghazal page (`NNN/index_NNN.html`): each `{G,V}` heading
 * and the text up to the next heading, its two lines split by `<br>`. A
 * verse page named `G_VVx.html` is one she marks as left out of the divan.
 */
export function parseVerses(html: string): PritchettVerse[] {
  const out: PritchettVerse[] = [];
  // Only `{G,V}` headings: a bracketed `[G,V]` heading quotes a verse of
  // another ghazal (008 quotes 2,1). A verse runs to the next heading of
  // either kind, so a quotation's text never becomes the verse before it.
  const re =
    /class="verse-number">\s*\{\s*<a\s+href="?(?:\.\.\/\d{3}\/)?\d+_(\d+)(x?)\.html"?>[^<]*<\/a>\s*\}([\s\S]*?)(?=class="verse-number"|$)/gu;
  for (const m of html.matchAll(re)) {
    // The text ends at `</p>`, or at `</div>` where she left it unclosed (093).
    const body = /class="verse-text"[^>]*>([\s\S]*?)(?:<\/p>|<\/div>)/u.exec(m[3] ?? "")?.[1];
    const parts = (body ?? "")
      .split(/<br\s*\/?>/u)
      .map(text)
      .filter((l) => l !== "");
    const [a, b] = parts;
    if (a === undefined || b === undefined || parts.length > 2)
      throw new Error(`ghazal page: verse ${m[1]} has not two lines`);
    out.push({ verse: Number(m[1]), unpublished: m[2] === "x", lines: [a, b] });
  }
  if (out.length === 0) throw new Error("ghazal page: no verses");
  // Her HTML is hand-written (004 and 006 leave an href unquoted): every
  // `{…}` heading must have given a verse, or one was lost silently.
  const headings = html.match(/class="verse-number">\s*\{/gu)?.length ?? 0;
  if (headings !== out.length)
    throw new Error(`ghazal page: ${headings} {G,V} headings, ${out.length} verses parsed`);
  return out;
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

/**
 * A line's consonants for comparing its text (not just finding the poem):
 * as {@link romanSkeleton} and {@link urduSkeleton}, with each word's final
 * h dropped, since the two scripts write a final vowel unevenly (تماشہ and
 * tamaashaa, گلہ and gilaa, بہ joined in بروئے and written apart as bah ruu-e).
 */
export function textSkeleton(line: string, script: "roman" | "urdu"): string {
  const skel = script === "roman" ? romanSkeleton : urduSkeleton;
  const words = line.split(script === "roman" ? /[\s-]+/u : /[\s،,؛!?؟۔'"‘’“”]+/u);
  return single(words.map((w) => skel(w).replace(/h$/u, "")).join(""));
}

/** One of our lines beside the line of hers it is closest to. */
export interface TextMatch {
  /** Our line's text. */
  readonly ours: string;
  /** Her closest line, romanized, and where it is (`5.1`: verse 5, first line; `3x.2` for an unpublished verse). */
  readonly hers: string;
  readonly at: string;
  /** {@link similarity} of the two by {@link textSkeleton}; 1 when they agree. */
  readonly score: number;
}

/**
 * Each of our lines beside her closest line in the same ghazal. Lines are
 * compared one by one, not verse by verse, since the two editions order and
 * select verses differently; an earlier line wins a tie.
 */
export function compareText(
  ours: readonly string[],
  verses: readonly PritchettVerse[],
): TextMatch[] {
  const hers = verses.flatMap((v) =>
    v.lines.map((l, i) => ({
      at: `${v.verse}${v.unpublished ? "x" : ""}.${i + 1}`,
      l,
      skel: textSkeleton(l, "roman"),
    })),
  );
  return ours.map((line) => {
    const skel = textSkeleton(line, "urdu");
    let best: TextMatch = { ours: line, hers: "", at: "", score: 0 };
    for (const h of hers) {
      const score = similarity(skel, h.skel);
      if (score > best.score) best = { ours: line, hers: h.l, at: h.at, score };
    }
    return best;
  });
}

/** Her page for each matched development poem, by poem ID: the source a label is cited to (ADR-033). */
export function readLabelPages(tsv: string): Map<string, string> {
  const [head = "", ...rows] = tsv.split("\n").filter(Boolean);
  const columns = head.split("\t");
  const [poemAt, urlAt] = [columns.indexOf("poem"), columns.indexOf("url")];
  if (poemAt < 0 || urlAt < 0) throw new Error("label pages: no poem or url column");
  return new Map(
    rows
      .map((r) => r.split("\t"))
      .filter((c) => (c[poemAt] ?? "") !== "")
      .map((c) => [c[poemAt] ?? "", c[urlAt] ?? ""]),
  );
}

/**
 * The metre label of each development poem (ADR-033), by poem ID, from
 * data/corpus/pritchett-ghalib.tsv. A poem matched to none of her ghazals
 * is absent: it has no label, and none is made up for it (C-08).
 */
export function readMetreLabels(tsv: string): Map<string, string> {
  const [head = "", ...rows] = tsv.split("\n").filter(Boolean);
  const columns = head.split("\t");
  const [poemAt, metreAt] = [columns.indexOf("poem"), columns.indexOf("metre")];
  if (poemAt < 0 || metreAt < 0) throw new Error("metre labels: no poem or metre column");
  const labels = new Map<string, string>();
  for (const r of rows) {
    const cells = r.split("\t");
    const poem = cells[poemAt] ?? "";
    const metre = cells[metreAt] ?? "";
    if (poem === "") continue;
    if (metre === "") throw new Error(`metre labels: ${poem} is matched but has no metre`);
    if (labels.has(poem)) throw new Error(`metre labels: ${poem} is labelled twice`);
    labels.set(poem, metre);
  }
  return labels;
}

/** Her ghazals by number: the poem each is (empty when none is matched) and its metre. */
export function readGhazals(
  tsv: string,
): Map<string, { readonly poem: string; readonly metre: string }> {
  const [header = "", ...rows] = tsv.replace(/\n$/u, "").split("\n");
  const at = ["ghazal", "poem", "metre"].map((h) => header.split("\t").indexOf(h));
  if (at.includes(-1)) throw new Error("pritchett-ghalib.tsv: no ghazal, poem or metre column");
  return new Map(
    rows.map((r) => {
      const cells = r.split("\t");
      const [ghazal = "", poem = "", metre = ""] = at.map((i) => cells[i] ?? "");
      return [ghazal, { poem, metre }] as const;
    }),
  );
}
