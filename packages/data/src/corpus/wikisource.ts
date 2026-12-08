// SPDX-License-Identifier: GPL-2.0-only
// Reads verse out of Urdu Wikisource wikitext (WP-DAT-05; §7 "Corpora").
// Two page shapes occur: the diwan pages of Ghalib, with one `== N۔ ==`
// section per ghazal and `<br>` between the two lines of a couplet, and
// single-poem pages with the text in a `<poem>` block. Typing errors are kept
// on purpose: they are realistic input (App. F, "Real text").

/** One line of verse as typed on the page: spaces collapsed, markup removed. */
export function cleanLine(s: string): string {
  return s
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
      // (نسخہ, نسخۂ); the same filter as the research run (fetch_ghalib.py).
      .filter((l) => !l.startsWith("*") && !/نسخ[ہۂ]/u.test(l))
      // A line wholly in quotes is an editor's marker ("اختتامِ حصہِ غزلیات").
      .filter((l) => !/^["“”«].*["“”»]$/u.test(l))
  );
}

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

/** The numbered ghazals of a diwan page; sections without a number or with fewer than two lines are skipped. */
export function parseDiwanPage(wikitext: string): DiwanSection[] {
  const text = wikitext.replace(/\{\{Header[\s\S]*?\}\}/i, "");
  const parts = text.split(/^==\s*(.+?)\s*==\s*$/mu);
  const out: DiwanSection[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const n = (parts[i] ?? "").replace(/[۰-۹]/gu, (d) => DIGITS[d] ?? d).match(/^(\d+)\D*$/u);
    const lines = verseLines(parts[i + 1] ?? "");
    if (n?.[1] !== undefined && lines.length >= 2)
      out.push({ section: String(Number(n[1])), lines });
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
