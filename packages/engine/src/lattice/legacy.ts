// SPDX-License-Identifier: GPL-2.0-only
// Parity profile: the legacy cross-word rules (WP-ENG-04; R-CRW-010, R-CRW-011,
// R-CRW-020, R-CRW-030, R-CRW-040). A line-by-line translation of
// `Scansion.cs` at upstream commit 058fcd6, the end of `Scan` (:3749–4002):
// the Arabic article, izafat, ataf and alif-wasl, in that order, each over
// the whole line before the next starts. Legacy changes the readings in
// place; so does this port, on copies. Where C# would throw, the port throws
// a LegacyFault with the same exception name (test/lattice.test.ts compares
// both with the oracle, mode `crossword`).

import { at, isVowelPlusH, LegacyFault, removeAraab, removeFrom } from "../weights/legacy.ts";

const ZER = "ِ";
const ZABAR = "َ";
const PESH = "ُ";
const HAMZA = "ٔ";
const HEH_GOAL_HAMZA = "ۂ";

/** One reading of a word: its weight code and the rules that produced it. */
export interface WordCode {
  readonly code: string;
  readonly rules: readonly string[];
}

/** What the cross-word rules read from a legacy `Words` object. */
export interface LegacyWord {
  /** The word as `Lines` leaves it (R-NRM-900), marks included. */
  readonly word: string;
  /**
   * Legacy `Words.length`: the letter count without marks, or for a derived
   * word the value derivation set (R-LEX-020). Izafat reads it (R-CRW-010).
   */
  readonly length: number;
  /** Lexicon row IDs; legacy guesswork adds -1, so only given readings have none. */
  readonly ids: readonly number[];
  readonly readings: readonly WordCode[];
}

/** A word after the cross-word rules. */
export interface CrossWordResult {
  readonly word: string;
  readonly readings: readonly WordCode[];
  /** Alif-wasl readings (legacy `taqtiWordGraft`), added after the others. */
  readonly graft: readonly WordCode[];
  /**
   * For each reading, then each graft, the input reading it came from: the
   * ی-final izafat adds a reading (R-CRW-011) and alif-wasl one per reading
   * (R-CRW-030), so positions alone do not say.
   */
  readonly origin: readonly number[];
}

interface Mutable {
  word: string;
  length: number;
  ids: readonly number[];
  code: string[];
  rules: string[][];
  graft: WordCode[];
  origin: number[];
  graftOrigin: number[];
}

const last = (s: string): string => at(s, s.length - 1);
const dropLast = (s: string): string => removeFrom(s, s.length - 1);

/** isIzafat (Scansion.cs:253): the word ends in zer, hamza or ۂ. */
function isIzafat(word: string): boolean {
  const c = last(word);
  return c === ZER || c === HAMZA || c === HEH_GOAL_HAMZA;
}

/** isConsonantPlusConsonant (Scansion.cs:266): neither of the first two letters is ا ی ے ہ. */
function isConsonantPlusConsonant(word: string): boolean {
  const weak = (c: string): boolean => c === "ا" || c === "ی" || c === "ے" || c === "ہ";
  return !weak(at(word, 1)) && !weak(at(word, 0));
}

/** R-CRW-011 when the word ends in a long vowel, else R-CRW-010. */
export function izafatRule(word: string): string {
  const bare = removeAraab(word);
  const c = bare[bare.length - 1];
  return c === "ا" || c === "و" || c === "ی" || c === "ے" || c === "ہ" || c === HEH_GOAL_HAMZA
    ? "R-CRW-011"
    : "R-CRW-010";
}

function tag(rules: string[], id: string): string[] {
  return rules.includes(id) ? rules : [...rules, id];
}

/** Arabic article (Scansion.cs:3749–3817), R-CRW-040. */
function article(words: Mutable[]): void {
  for (let i = 0; i < words.length - 1; i++) {
    const wrd = words[i] as Mutable;
    const nwrd = words[i + 1] as Mutable;
    if (nwrd.word.length <= 1) continue;
    // Evaluated in the C# order, so a fault is the same one.
    if (at(nwrd.word, 0) !== "ا" || at(nwrd.word, 1) !== "ل") continue;
    const end = last(wrd.word);
    if (end !== PESH && end !== ZABAR) continue;
    const stripped = removeAraab(wrd.word);
    for (let k = 0; k < wrd.code.length; k++) {
      const code = wrd.code[k] as string;
      let next = code;
      if (isVowelPlusH(at(stripped, stripped.length - 1))) {
        const e = last(code);
        if (e === "=" || e === "x" || e === "-") next = `${dropLast(code)}=`;
      } else if (stripped.length === 2) {
        const tail = isConsonantPlusConsonant(wrd.word) ? "==" : "=";
        next = `${dropLast(code)}${tail}`;
      } else {
        const e = last(code);
        if (e === "=" || e === "x") next = `${dropLast(code)}-=`;
        else if (e === "-") next = `${dropLast(code)}=`;
      }
      wrd.code[k] = next;
      wrd.rules[k] = tag(wrd.rules[k] ?? [], "R-CRW-040");
    }
    for (let k = 0; k < nwrd.code.length; k++) {
      const code = nwrd.code[k] as string;
      // C# Remove(0, 1) on an empty string.
      if (code.length < 1) throw new LegacyFault("ArgumentOutOfRangeException");
      nwrd.code[k] = code.slice(1);
      nwrd.rules[k] = tag(nwrd.rules[k] ?? [], "R-CRW-040");
    }
  }
}

/** Izafat (Scansion.cs:3822–3890), R-CRW-010 and R-CRW-011. */
function izafat(words: Mutable[]): void {
  for (const wrd of words) {
    if (!isIzafat(wrd.word)) continue;
    const rule = izafatRule(wrd.word);
    if (wrd.ids.length > 0) {
      const count = wrd.code.length;
      for (let k = 0; k < count; k++) {
        const tWord = removeAraab(wrd.word);
        const code = wrd.code[k] as string;
        const rules = tag(wrd.rules[k] ?? [], rule);
        if (wrd.length === 2) {
          // Arabic monosyllables, handbook §3.2 in the legacy comment.
          wrd.code[k] = "xx";
          wrd.rules[k] = tag(wrd.rules[k] ?? [], "R-CRW-010");
          continue;
        }
        const e = last(code);
        if (e === "=" || e === "x") {
          const t = last(tWord);
          if (t === "ا" || t === "و") {
            wrd.code[k] = `${dropLast(code)}=x`;
          } else if (t === "ی") {
            wrd.code.push(`${code}x`);
            wrd.rules.push(rules);
            wrd.origin.push(wrd.origin[k] ?? k);
            wrd.code[k] = `${dropLast(code)}-x`;
          } else {
            wrd.code[k] = `${dropLast(code)}-x`;
          }
          wrd.rules[k] = rules;
        } else if (e === "-") {
          wrd.code[k] = `${dropLast(code)}x`;
          wrd.rules[k] = rules;
        }
      }
    } else {
      for (let k = 0; k < wrd.code.length; k++) {
        const code = wrd.code[k] as string;
        const e = last(code);
        if (e === "=" || e === "x") wrd.code[k] = `${dropLast(code)}-x`;
        else if (e === "-") wrd.code[k] = `${dropLast(code)}x`;
        else continue;
        wrd.rules[k] = tag(wrd.rules[k] ?? [], rule);
      }
    }
  }
}

/** Ataf (Scansion.cs:3894–3967), R-CRW-020. */
function ataf(words: Mutable[]): void {
  for (let i = 1; i < words.length; i++) {
    const wrd = words[i] as Mutable;
    const pwrd = words[i - 1] as Mutable;
    if (wrd.word !== "و") continue;
    const stripped = removeAraab(pwrd.word);
    const length = stripped.length;
    const join = (k: number, code: string): void => {
      pwrd.code[k] = code;
      pwrd.rules[k] = tag(pwrd.rules[k] ?? [], "R-CRW-020");
      for (let j = 0; j < wrd.code.length; j++) {
        wrd.code[j] = "";
        wrd.rules[j] = tag(wrd.rules[j] ?? [], "R-CRW-020");
      }
    };
    for (let k = 0; k < pwrd.code.length; k++) {
      const code = pwrd.code[k] as string;
      const s = at(stripped, length - 1);
      if (isVowelPlusH(s)) {
        // After ا or ی, legacy leaves both words as they are.
        if (s === "ا" || s === "ی") continue;
      } else if (length === 2 && isConsonantPlusConsonant(removeAraab(pwrd.word))) {
        join(k, "xx");
        continue;
      }
      const e = last(code);
      if (e === "=" || e === "x") join(k, `${dropLast(code)}-x`);
      else if (e === "-") join(k, `${dropLast(code)}x`);
    }
  }
}

/** Alif-wasl (Scansion.cs:3971–4002), R-CRW-030: extra readings, none replaced. */
function alifWasl(words: Mutable[]): void {
  for (let i = 1; i < words.length; i++) {
    const wrd = words[i] as Mutable;
    const prev = words[i - 1] as Mutable;
    const first = at(wrd.word, 0);
    if (first !== "ا" && first !== "آ") continue;
    const bare = removeAraab(prev.word);
    if (isVowelPlusH(at(bare, bare.length - 1))) continue;
    for (let k = 0; k < prev.code.length; k++) {
      const code = prev.code[k] as string;
      const rules = tag(prev.rules[k] ?? [], "R-CRW-030");
      const e = last(code);
      if (e === "=") prev.graft.push({ code: `${dropLast(code)}-`, rules });
      else if (e === "-") prev.graft.push({ code: dropLast(code), rules });
      else continue;
      prev.graftOrigin.push(prev.origin[k] ?? k);
    }
  }
}

/**
 * The legacy cross-word rules on one line's words, in legacy order. Throws a
 * LegacyFault where the legacy code throws.
 */
export function crossWordParity(line: readonly LegacyWord[]): CrossWordResult[] {
  const words: Mutable[] = line.map((w) => ({
    word: w.word,
    length: w.length,
    ids: w.ids,
    code: w.readings.map((r) => r.code),
    rules: w.readings.map((r) => [...r.rules]),
    graft: [],
    origin: w.readings.map((_, k) => k),
    graftOrigin: [],
  }));
  article(words);
  izafat(words);
  ataf(words);
  alifWasl(words);
  return words.map((w) => ({
    word: w.word,
    readings: w.code.map((code, k) => ({ code, rules: w.rules[k] ?? [] })),
    graft: w.graft,
    origin: [...w.origin, ...w.graftOrigin],
  }));
}
