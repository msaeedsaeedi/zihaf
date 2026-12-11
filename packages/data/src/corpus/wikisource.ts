// SPDX-License-Identifier: GPL-2.0-only
// Reads verse out of Urdu Wikisource wikitext (WP-DAT-05; §7 "Corpora").
// Two page shapes occur: the diwan pages of Ghalib, with one `== N۔ ==`
// section per ghazal and `<br>` between the two lines of a couplet, and
// single-poem pages with the text in a `<poem>` block. Typing errors are kept
// on purpose: they are realistic input (App. F, "Real text").

/**
 * One line of verse as typed on the page: spaces collapsed, markup and
 * tatweel removed. Tatweel (U+0640) only stretches a letter; the engine
 * removes it too (R-NRM-030), but a corpus line keeps no character a reader
 * cannot see (#119).
 */
export function cleanLine(s: string): string {
  return s
    .replace(/\u0640/gu, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/[\s‏‎]+/gu, " ")
    .trim();
}

/** An Arabic-script letter (not a digit, mark or punctuation). */
const URDU_LETTER = /[\u0621-\u064a\u0671-\u06d3\u06d5\u06fa-\u06ff]/u;

/** Lines of a text block: one per line, editorial lines dropped. */
function verseLines(block: string): string[] {
  const body = block
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "")
    .replace(/\{\{[\s\S]*?\}\}/g, "")
    .replace(/<br\s*\/?\s*>?/gi, "\n");
  return (
    body
      .split("\n")
      .map(cleanLine)
      .filter((l) => !/^[{|[=]/.test(l))
      // Headings (غزل, ق, مطلع ثانی), separators (۔۔۔) and dates have fewer
      // than three Urdu words; no line of verse does.
      .filter((l) => l.split(" ").filter((w) => URDU_LETTER.test(w)).length >= 3)
      // Editorial notes (variant readings) start with * or name a manuscript
      // (نسخہ, نسخۂ, or نسخوں in the plural: ghalib:40:235, #119); the
      // research run (fetch_ghalib.py, in git at 7f0c65a) had the first two. نسخے alone is not
      // matched: verse uses it (nazir:7400).
      .filter((l) => !l.startsWith("*") && !/نسخ[ہۂ]|نسخوں/u.test(l))
      // A line wholly in quotes is an editor's marker ("اختتامِ حصہِ غزلیات").
      .filter((l) => !/^["“”«].*["“”»]$/u.test(l))
      // An editor's note ("نوٹ: …"), or a heading made only of heading words
      // ("غزل (مطلع ثانی)"), which the word count above lets through.
      .filter(
        (l) =>
          !/^نوٹ\s*:/u.test(l) &&
          !l.split(" ").every((w) => HEADING_WORDS.has(w.replace(/[()]/gu, ""))),
      )
      // A footnote mark inside a line (جانا*, غلطیدنِ*بسمل) stands between words.
      .map((l) => l.replace(/\*+/gu, " ").replace(/ {2,}/gu, " ").trim())
  );
}

const HEADING_WORDS = new Set([
  "غزل",
  "قطعہ",
  "رباعی",
  "مطلع",
  "مقطع",
  "ثانی",
  "ثالث",
  "دیگر",
  "فرد",
  "ق",
  "",
]);

/** Marks a section whose text was cut by a pasted heading. */
const DAMAGED = "\u0000damaged";

const DIGITS: Record<string, string> = {
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

export interface DiwanSection {
  /** The section's number, in ASCII digits ("== 12۔ ==" gives "12"). */
  readonly section: string;
  readonly lines: readonly string[];
}

/**
 * The numbered ghazals of a diwan page. Skipped: sections without a number or
 * with fewer than two lines, a section cut by a pasted heading, and a repeat
 * of a section number already on the page.
 */
export function parseDiwanPage(wikitext: string): DiwanSection[] {
  const text = wikitext
    .replace(/\{\{Header[\s\S]*?\}\}/i, "")
    // A heading glued to the end of a verse is a paste into the middle of a
    // poem (ردیف ے, revision 142: ghazal 163 inside 167). The poem it cuts is
    // incomplete, so it is dropped; the pasted copy repeats a section number.
    .replace(/^(.*\S)[^\S\n]*(==[^=\n]+==)[^\S\n]*$/gmu, `$1\n${DAMAGED}\n$2`);
  const parts = text.split(/^==\s*(.+?)\s*==\s*$/mu);
  const out: DiwanSection[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < parts.length; i += 2) {
    const n = (parts[i] ?? "").replace(/[۰-۹]/gu, (d) => DIGITS[d] ?? d).match(/^(\d+)\D*$/u);
    if (n?.[1] === undefined) continue;
    const section = String(Number(n[1]));
    const body = parts[i + 1] ?? "";
    const repeat = seen.has(section);
    seen.add(section);
    if (repeat || body.includes(DAMAGED)) continue;
    const lines = verseLines(body);
    if (lines.length >= 2) out.push({ section, lines });
  }
  return out;
}

export interface PoemPage {
  /** The `author` field of the page header, or "" if none. */
  readonly author: string;
  readonly lines: readonly string[];
}

/** The verse of a single-poem page (every `<poem>` block), or undefined if it has none. */
export function parsePoemPage(wikitext: string): PoemPage | undefined {
  const blocks = [...wikitext.matchAll(/<poem[^>]*>([\s\S]*?)<\/poem>/giu)].map((m) => m[1] ?? "");
  if (blocks.length === 0) return undefined;
  const author = /\|\s*author\s*=\s*([^|\n}]*)/iu.exec(wikitext)?.[1]?.trim() ?? "";
  const lines = blocks.flatMap(verseLines);
  return lines.length === 0 ? undefined : { author: cleanLine(author), lines };
}
