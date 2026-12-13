// SPDX-License-Identifier: GPL-2.0-only
// The review batches (WP-QA-06, ADR-029, #116), built from development data:
// Ghalib's ghazals with the metre the engine finds, the coverage words
// added to the lexicon unreviewed (n:1–n:96), and the sample of the broken
// set. A candidate is never a label until the expert confirms it (C-08).
import type { Engine } from "@zihaf/engine";
import { type Batch, esc, type Item, ur } from "./batch.ts";
import { engine, type Metre, metres, table } from "./data.ts";

const SAME = "یقین نہیں";

/** Ghalib's development ghazals, in file order. */
function poems(): [string, string[]][] {
  const byPoem = new Map<string, string[]>();
  for (const r of table("data/corpus/ghalib.tsv")) {
    const id = r["poem"] ?? "";
    byPoem.set(id, [...(byPoem.get(id) ?? []), r["text"] ?? ""]);
  }
  return [...byPoem];
}

/**
 * The metre most of the poem's lines fit, and how many fit it. The engine
 * has no poem-level verdict yet (`dominant` is WP-ENG-07), so this counts
 * each line's best match. A tie goes to the metre an earlier line fits.
 * The count covers the whole ghazal, though the sheet prints only the
 * matla, so the matla itself may fit another metre or none.
 */
export function candidateMetre(e: Engine, lines: readonly string[]): { id: string; fits: number } {
  const counts = new Map<string, number>();
  for (const l of e.scanPoem(lines).lines) {
    const id = l.matches[0]?.metreId;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let best = { id: "", fits: 0 };
  for (const [id, n] of counts) if (n > best.fits) best = { id, fits: n };
  return best;
}

const couplet = (a: string, b: string | undefined) =>
  `<div class="sher"><p>${esc(a)}</p><p>${esc(b ?? "")}</p></div>`;

function ghazalItem(
  n: number,
  poem: string,
  lines: string[],
  e: Engine,
  ms: Map<string, Metre>,
): Item {
  const { id, fits } = candidateMetre(e, lines);
  const m = ms.get(id);
  // Only the matla is printed; the count covers the whole ghazal.
  const fit = fits === 1 ? "ایک مصرع اس بحر پر پورا اترا" : `${ur(fits)} مصرعے اس بحر پر پورے اترے`;
  const count =
    lines.length > 2
      ? `یہاں صرف مطلع ہے۔ پوری غزل کے ${ur(lines.length)} مصرعوں میں سے ${fit}۔`
      : fits === 2
        ? "دونوں مصرعے اس بحر پر پورے اترے۔"
        : `دو میں سے ${fit}۔`;
  const guess = m
    ? `<div class="cand"><span class="label">پروگرام کا اندازہ</span> <b>${esc(m.nameUr)}</b> <span class="feet">${m.feet.map(esc).join(" ")}</span>
       <div class="small muted">${count}</div></div>`
    : `<div class="cand"><span class="label">پروگرام اس غزل کی بحر نہیں پہچان سکا۔</span></div>`;
  return {
    code: `G-${String(n).padStart(3, "0")}`,
    ref: poem,
    candidate: id,
    body: `<div class="poem">${couplet(lines[0] ?? "", lines[1])}</div>${guess}`,
    ask: m ? "کیا اس غزل کی بحر یہی ہے؟" : "اس غزل کی بحر کیا ہے؟",
    labels: m
      ? { confirm: "ہاں، یہی ہے", correct: "نہیں۔ درست بحر:", unsure: SAME }
      : { confirm: "", correct: "بحر:", unsure: SAME },
  };
}

/** Ghalib's 200 development ghazals, 40 to a batch: ghalib-1 … ghalib-5. */
export async function ghalib(): Promise<Batch[]> {
  const e = await engine();
  const ms = metres();
  const all = poems();
  const per = 40;
  const batches: Batch[] = [];
  for (let at = 0; at < all.length; at += per) {
    const part = batches.length + 1;
    const total = Math.ceil(all.length / per);
    batches.push({
      id: `ghalib-${part}`,
      title: `غالب کی غزلیں · حصہ ${ur(part)} از ${ur(total)}`,
      about: [
        "اس حصے میں دیوانِ غالب کی غزلیں ہیں، ہر غزل کا مطلع۔ ہر غزل کے ساتھ وہ بحر لکھی ہے جس پر پروگرام کے خیال میں غزل کے زیادہ تر مصرعے پورے اترتے ہیں۔",
        "بتائیے کہ غزل کی بحر یہی ہے یا کوئی اور۔ اگر کوئی اور ہے تو اس کا نام لکھ دیجیے۔",
      ],
      perPage: 3,
      fixWidth: 46,
      items: all
        .slice(at, at + per)
        .map(([poem, lines], i) => ghazalItem(at + i + 1, poem, lines, e, ms)),
    });
  }
  return batches;
}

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

/** The sample of the broken set (every 30th line): is each really out of metre? */
export function broken(): Batch {
  const rows = table("data/corpus/review/broken.tsv").filter((r) => r["sample"] === "yes");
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
      ref: r["id"] ?? "",
      candidate: "broken",
      body: `<div class="line-big">${marked(r["broken"] ?? "", r["original"] ?? "")}</div>
        <div class="small muted">اصل مصرع: ${marked(r["original"] ?? "", r["broken"] ?? "")}</div>`,
      ask: "کیا یہ مصرع بحر سے خارج ہے؟",
      labels: { confirm: "ہاں، خارج ہے", correct: "نہیں، موزوں ہے۔ بحر:", unsure: SAME },
    })),
  };
}
