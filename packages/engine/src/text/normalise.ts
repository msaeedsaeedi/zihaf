// SPDX-License-Identifier: GPL-2.0-only
// Stage 1: normalisation (architecture document §6; rules R-NRM-*, App. C).
//
// The output keeps diacritics in place (stage 2 detaches them) and keeps a
// map from every output code unit back to the input, so the UI can
// highlight the original text. Normalisation is total, idempotent and its
// map is monotone (property tests in test/normalise.test.ts).

import type { Diagnostic } from "./diagnostic.ts";

export interface Normalised {
  readonly text: string;
  /** For each UTF-16 unit of `text`, the half-open input range it came from. */
  readonly from: readonly number[];
  readonly to: readonly number[];
  readonly diagnostics: readonly Diagnostic[];
}

/** Characters removed outright, with the rule that removes them. */
const REMOVED: ReadonlyMap<number, string> = new Map([
  [0x0640, "R-NRM-030"], // tatweel
  [0x200b, "R-NRM-031"], // zero-width space
  [0x200d, "R-NRM-031"], // zero-width joiner
  [0xfeff, "R-NRM-031"], // byte-order mark
  [0x200e, "R-NRM-032"], // left-to-right mark
  [0x200f, "R-NRM-032"], // right-to-left mark
  [0x061c, "R-NRM-032"], // Arabic letter mark
  [0x0610, "R-NRM-033"], // honorific signs U+0610–U+0614
  [0x0611, "R-NRM-033"],
  [0x0612, "R-NRM-033"],
  [0x0613, "R-NRM-033"],
  [0x0614, "R-NRM-033"],
  [0xfdfa, "R-NRM-034"], // honorific ligatures; a token of only these vanishes
  [0xfdfd, "R-NRM-034"],
]);

/** Letter-form mapping applied after NFC (App. C). */
const LETTER: ReadonlyMap<string, string> = new Map([
  ["\u064A", "\u06CC"], // R-NRM-010 Arabic yeh → Farsi yeh
  ["\u0649", "\u06CC"], // R-NRM-011 alef maksura → Farsi yeh
  ["\u0643", "\u06A9"], // R-NRM-012 Arabic kaf → keheh
  ["\u0647", "\u06C1"], // R-NRM-013 heh → heh goal
  ["\u06C0", "\u06C2"], // R-NRM-014 heh with yeh above → heh goal with hamza
  ["\u0629", "\u06C3"], // R-NRM-015 teh marbuta → Urdu teh marbuta goal
]);

const HAMZA_ABOVE = "\u0654";
const FARSI_YEH = "\u06CC";
const YEH_HAMZA = "\u0626";

/** Letters after which ه may stand for the aspirate ھ (R-NRM-013). */
const ASPIRABLE = new Set("بپتٹجچدڈرڑکگلمن");

const MARK = /\p{M}/u;
/** Whether a character is a mark. The letters of Urdu text need no regular expression. */
function isMark(ch: string): boolean {
  const c = ch.charCodeAt(0);
  if (c < 0x0300 || (c >= 0x0620 && c <= 0x064a) || (c >= 0x0671 && c <= 0x06d5)) return false;
  return MARK.test(ch);
}

/** Digits U+0660–0669 → U+06F0–06F9 (R-NRM-020). */
function digit(ch: string): string {
  const c = ch.charCodeAt(0);
  return c >= 0x0660 && c <= 0x0669 ? String.fromCharCode(c + 0x90) : ch;
}

/**
 * Normalise one cluster (a base character and the marks after it) to its
 * fixed point: NFC, letter forms, ی + hamza above → ئ (R-NRM-016), NFC.
 */
function cluster(s: string): string {
  // One ASCII or Arabic-block character alone: NFC leaves it as it is.
  if (s.length === 1 && (s < "\u0080" || (s >= "\u0600" && s <= "\u06ff")))
    return digit(LETTER.get(s) ?? s);
  let prev = "";
  let cur = s;
  while (cur !== prev) {
    prev = cur;
    let t = cur.normalize("NFC");
    t = Array.from(t, (ch) => digit(LETTER.get(ch) ?? ch)).join("");
    if (t.startsWith(FARSI_YEH) && t.includes(HAMZA_ABOVE)) {
      const i = t.indexOf(HAMZA_ABOVE);
      t = YEH_HAMZA + t.slice(1, i) + t.slice(i + 1);
    }
    cur = t.normalize("NFC");
  }
  return cur;
}

export function normalise(input: string): Normalised {
  const diagnostics: Diagnostic[] = [];

  // Remove characters first, so a mark after a removed tatweel joins the
  // letter before it, as it will on a second pass (idempotence).
  const kept: { ch: string; from: number; to: number }[] = [];
  for (let i = 0; i < input.length;) {
    const cp = input.codePointAt(i) ?? 0;
    const ch = String.fromCodePoint(cp);
    if (!REMOVED.has(cp)) kept.push({ ch, from: i, to: i + ch.length });
    i += ch.length;
  }

  let text = "";
  const from: number[] = [];
  const to: number[] = [];
  let lastBase = "";
  for (let i = 0; i < kept.length;) {
    let j = i + 1;
    while (j < kept.length && isMark(kept[j]?.ch ?? "")) j++;
    let raw = "";
    for (let k = i; k < j; k++) raw += kept[k]?.ch ?? "";
    const out = cluster(raw);
    const start = kept[i]?.from ?? 0;
    const end = kept[j - 1]?.to ?? start;
    if (raw.startsWith("\u0647") && ASPIRABLE.has(lastBase)) {
      diagnostics.push({ code: "nrm.heh_aspirate", rule: "R-NRM-013", from: start, to: end });
    }
    // Every unit of the cluster maps to the whole input cluster: NFC may
    // reorder or compose inside it, never across clusters.
    for (let k = 0; k < out.length; k++) {
      from.push(start);
      to.push(end);
    }
    text += out;
    if (!isMark(raw[0] ?? "")) lastBase = String.fromCodePoint(out.codePointAt(0) ?? 0);
    i = j;
  }
  return { text, from, to, diagnostics };
}
