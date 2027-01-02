// SPDX-License-Identifier: GPL-2.0-only
// The review batches (WP-QA-06, ADR-029, #116), built from development data:
// the coverage words added to the lexicon unreviewed (n:1–n:96), and the
// sample of the broken set. Ghalib's metres are not asked: their labels are
// Pritchett's (ADR-033). A candidate is never a label until the expert confirms it (C-08).
import { type Batch, esc, type Item, ur } from "./batch.ts";
import { table } from "./data.ts";

const SAME = "یقین نہیں";

const ORIGIN: Record<string, string> = { hindi: "ہندی", persian: "فارسی", arabic: "عربی" };

/** Arabic diacritics (zabar … sukun, khari zabar): not letters. */
const MARKS = /[\u064b-\u0652\u0670]/g;
const bare = (s: string) => s.replace(MARKS, "");

/** A syllable's letters, each with the diacritics that follow it. */
const letters = (s: string) => s.match(/.[\u064b-\u0652\u0670]*/gu) ?? [];

/**
 * The written syllables matched to the weights as taqti counts them. A
 * written syllable that is long and closed after a long vowel (موش, نام,
 * آگ) weighs 21 in taqti, its last letter the extra short: it becomes two
 * cells, split before that letter. Null unless exactly one matching
 * exists, so the sheet never shows a split the data does not settle.
 */
export function taqtiCells(parts: readonly string[], weights: string): [string, string][] | null {
  const fits = (part: string, w: string): boolean => {
    const n = bare(part).length;
    const long = n >= 2 || bare(part) === "آ";
    if (w === "1") return n === 1 && bare(part) !== "آ";
    if (w === "2") return long;
    return n >= 3 || (n === 2 && bare(part).startsWith("آ"));
  };
  const found: [string, string][][] = [];
  const walk = (i: number, j: number, acc: [string, string][]) => {
    if (found.length > 1) return;
    if (i === parts.length) {
      if (j === weights.length) found.push(acc);
      return;
    }
    const part = parts[i] ?? "";
    const w = weights[j];
    if (w !== undefined && fits(part, w)) walk(i + 1, j + 1, [...acc, [part, w]]);
    if (weights.slice(j, j + 2) === "21" && fits(part, "21")) {
      const ls = letters(part);
      walk(i + 1, j + 2, [...acc, [ls.slice(0, -1).join(""), "2"], [ls.at(-1) ?? "", "1"]]);
    }
  };
  walk(0, 0, []);
  return found.length === 1 ? (found[0] ?? null) : null;
}

/** A word's syllables, each in a cell with its weight under it, first on the right. */
function syllables(split: string | undefined, vazn: string): string {
  const cells = split === undefined ? null : taqtiCells(split.split("+"), vazn);
  if (!cells) return `<b>${ur(vazn)}</b>`;
  return `<span class="syl">${cells
    .map(([p, w]) => `<span><b>${esc(p)}</b><i>${ur(w)}</i></span>`)
    .join("")}</span>`;
}

/**
 * The coverage words added to the lexicon from two dictionaries, not yet
 * reviewed (n:1–n:96). One question per word: no word's senses differ in
 * weight, so the expert need not tell senses apart, and no English gloss
 * is needed. Its syllables are shown when every sense splits the same way,
 * vowel marks aside.
 */
export function coverage(): Batch {
  const rows = table("data/lexicon/review/coverage.tsv").filter((r) =>
    /^added as n:\d+/.test(r["note"] ?? ""),
  );
  const words = new Map<string, Record<string, string>[]>();
  for (const r of rows) {
    const k = `${r["key"] ?? ""}\t${r["vazn"] ?? ""}`;
    words.set(k, [...(words.get(k) ?? []), r]);
  }
  return {
    id: "words",
    title: "الفاظ کے اوزان",
    about: [
      `اس حصے میں وہ الفاظ ہیں جو دیوانِ غالب میں آتے ہیں اور جن کا وزن ہم نے دو لغات سے لیا ہے۔ ہر لفظ کے ہجے الگ الگ خانوں میں ہیں، اور ہر ہجے کے نیچے اس کا وزن: <b>${ur(2)}</b> ہجائے بلند، <b>${ur(1)}</b> ہجائے کوتاہ۔`,
      "بتائیے کہ وزن درست ہے یا نہیں؛ نہیں تو درست وزن لکھ دیجیے، اسی طرح ہندسوں میں۔",
    ],
    perPage: 6,
    fixWidth: 24,
    items: [...words.values()].map((senses, i): Item => {
      const first = senses[0] ?? {};
      const splits = new Set(senses.map((r) => r["syllables"]));
      // Senses that differ only in a vowel mark (سَہی, سُہی) share their split, shown without marks.
      const bareSplits = new Set(senses.map((r) => bare(r["syllables"] ?? "")));
      const split =
        splits.size === 1
          ? first["syllables"]
          : bareSplits.size === 1
            ? [...bareSplits][0]
            : undefined;
      const origins = [...new Set(senses.map((r) => ORIGIN[r["language"] ?? ""]).filter(Boolean))];
      const ids = senses.map((r) => /^added as (n:\d+)/.exec(r["note"] ?? "")?.[1] ?? "");
      return {
        code: `W-${String(i + 1).padStart(3, "0")}`,
        ref: ids.join(" "),
        candidate: first["vazn"] ?? "",
        body: `<div class="word"><span class="key">${esc(first["key"] ?? "")}</span>
          <span class="muted small">${origins.join("، ")}</span>
          <span class="cand inline"><span class="label">وزن</span> ${syllables(split, first["vazn"] ?? "")}</span></div>`,
        ask: "کیا وزن یہی ہے؟",
        labels: { confirm: "ہاں", correct: "نہیں۔ درست وزن:", unsure: SAME },
      };
    }),
  };
}

/**
 * A line with the words that do not line up with the other line marked:
 * what was changed, added or removed. Words are aligned by their longest
 * common subsequence, so a repeated or moved word is marked too, not
 * taken as kept because it appears somewhere on the other line.
 */
export function marked(line: string, other: string): string {
  const a = line.split(/\s+/);
  const b = other.split(/\s+/);
  // lcs[i][j]: the common subsequence length of a[i..] and b[j..].
  const lcs = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i]![j] =
        a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const out: string[] = [];
  for (let i = 0, j = 0; i < a.length;) {
    if (j < b.length && a[i] === b[j]) {
      out.push(esc(a[i]!));
      i++;
      j++;
    } else if (j < b.length && lcs[i]![j + 1]! >= lcs[i + 1]![j]!) j++;
    else out.push(`<mark>${esc(a[i++]!)}</mark>`);
  }
  return out.join(" ");
}

/**
 * The rows of the broken set a person has checked (every 30th), each with
 * the development line it was made from.
 */
export function brokenSample(): { id: string; broken: string; original: string }[] {
  const lines = new Map(
    table("data/corpus/ghalib.tsv").map((r) => [`${r["poem"]}:${r["n"]}`, r["text"] ?? ""]),
  );
  return table("data/corpus/broken.tsv")
    .filter((r) => r["checked"] !== "")
    .map((r) => {
      const original = lines.get(r["from"] ?? "");
      if (original === undefined) throw new Error(`${r["id"]}: no line ${r["from"]}`);
      return { id: r["id"] ?? "", broken: r["text"] ?? "", original };
    });
}

/** The sample of the broken set: is each line really out of metre? */
export function broken(): Batch {
  const rows = brokenSample();
  return {
    id: "broken",
    title: "بگاڑے ہوئے مصرعے",
    about: [
      "پروگرام کو جانچنے کے لیے ہم نے غالب کے کچھ مصرعوں میں ایک لفظ بدل کر، بڑھا کر یا ہٹا کر انھیں بحر سے خارج کرنے کی کوشش کی ہے۔ اصل مصرع نیچے ہے؛ بدلا یا بڑھایا گیا لفظ اوپر نشان زد ہے، ہٹایا گیا نیچے۔",
      "بتائیے کہ بدلا ہوا مصرع واقعی بحر سے خارج ہے، یا اب بھی کسی بحر میں موزوں ہے۔",
    ],
    perPage: 4,
    fixWidth: 46,
    items: rows.map((r, i): Item => ({
      code: `B-${String(i + 1).padStart(3, "0")}`,
      ref: r.id,
      candidate: "broken",
      body: `<div class="line-big">${marked(r.broken, r.original)}</div>
        <div class="small muted">اصل مصرع: ${marked(r.original, r.broken)}</div>`,
      ask: "کیا یہ مصرع بحر سے خارج ہے؟",
      labels: { confirm: "ہاں، خارج ہے", correct: "نہیں، موزوں ہے۔ بحر:", unsure: SAME },
    })),
  };
}
