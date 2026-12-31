// SPDX-License-Identifier: GPL-2.0-only
// Lookup-time readings in the parity profile (issue #86): what legacy gives a
// word its dictionary lookup does not find. R-LEX-001 steps (5)–(6): suffix
// derivation (R-LEX-020, Scansion.cs:1871–3146 and its helpers :1517–1662,
// :3165–3182), then letter-count guesswork (R-G2P-900), the compound split
// (R-LEX-030, :3183–3260) and `---` (R-G2P-910), in Scan's order
// (:3630–3735).
//
// Legacy's dictionary is the lexicon artefact's readings that are not
// shadowed (R-LEX-001 steps (1)–(4)). Every string index and Remove goes
// through the helpers that throw where C# would, so a word that makes legacy
// fail fails here too (LegacyFault). Legacy's `muarrab` and `taqti` lists are
// not ported: no code depends on them. Its language check at the end of
// derivation (:3098–3112) is not either: derivation marks the word modified
// first (:1878), so the check never holds and a final long is always made
// flexible.

import type { WordCode } from "../lattice/legacy.ts";
import {
  at,
  LegacyFault,
  guessCode,
  isVowelPlusH,
  lengthTwoScan,
  remove,
  removeAraab,
  removeFrom,
} from "../weights/legacy.ts";
import type { Source } from "./format.ts";
import type { Lexicon } from "./read.ts";

/** A word as legacy's lookup leaves it, for the cross-word rules. */
export interface LookedUp {
  /** The word; a compound comes back as its two halves without marks (:3236). */
  readonly word: string;
  /** Legacy `Words.length`: 0 after derivation or a split, tried or made, as legacy sets it. */
  readonly length: number;
  /**
   * Lexicon reading IDs in legacy's order, one per legacy id (an exception
   * row once, however many codes it has); "" where legacy adds -1.
   */
  readonly ids: readonly string[];
  readonly readings: readonly WordCode[];
  /** For each reading, the lexicon rows it came from (provenance; empty for guesswork). */
  readonly from: readonly (readonly Entry[])[];
}

/** A lexicon row a reading came from. */
export interface Entry {
  readonly id: string;
  readonly source: Source;
  /** The row's languages. */
  readonly languages: readonly string[];
  /** The row's letters under each weight (R-WGT-090), or null. */
  readonly syllables: readonly string[] | null;
}

const DERIVED = ["R-LEX-020"];
const GUESSED = ["R-G2P-900"];
const SPLIT = ["R-LEX-030"];
const UNKNOWN = ["R-G2P-910"];

/** Legacy `Words`, the parts lookup reads and writes. */
interface Words {
  /** The form last searched (findWord leaves `word` as it was). */
  word: string;
  ids: string[];
  codes: string[];
  rules: string[][];
  /** Rows per code. */
  from: Entry[][];
  /** Found by derivation, which leaves legacy's length at 0. */
  derived?: boolean;
}

const last = (s: string): string => at(s, s.length - 1);
const endsWith = (s: string, ...cs: string[]): boolean =>
  cs.every((c, i) => at(s, s.length - cs.length + i) === c);

/**
 * findWord (:1663–1837): the readings legacy's dictionary has for a word,
 * without the rule of :1843–1866 that wordCode adds (R-LEX-060).
 */
function findWord(lex: Lexicon, word: string, withAlif = false): Words {
  const key = removeAraab(word);
  const out: Words = { word, ids: [], codes: [], rules: [], from: [] };
  if (lex.find(key) < 0) return out;
  let prev = "";
  for (const r of lex.readings(key)) {
    if (r.shadowed || (r.source === "alif-final" && !withAlif)) continue;
    out.codes.push(r.weight);
    out.rules.push(r.source === "alif-final" ? ["R-LEX-060"] : []);
    out.from.push([
      {
        id: r.id,
        source: r.source,
        languages: r.languages,
        get syllables() {
          return r.syllables;
        },
      },
    ]);
    // An exception row's id once for all its codes (:1683–1701).
    const id = r.source === "alif-final" ? "" : r.id;
    if (!(r.source === "exception" && id === prev)) out.ids.push(id);
    prev = r.source === "exception" ? id : "";
  }
  return out;
}

/** The first of `forms` the dictionary finds, or the last one tried. */
function firstFound(lex: Lexicon, forms: readonly string[]): Words {
  let w: Words = { word: "", ids: [], codes: [], rules: [], from: [] };
  for (const f of forms) {
    w = findWord(lex, f);
    if (w.ids.length > 0) break;
  }
  return w;
}

/** The plural helpers drop the Arabic article first (:1522). */
function stem(word: string): string {
  const s = removeAraab(word);
  return at(s, 0) === "ا" && at(s, 1) === "ل" ? remove(s, 0, 2) : s;
}

/** pluralForm (:1517). */
function pluralForm(lex: Lexicon, word: string, len: number): Words {
  const s = stem(word);
  const form1 = remove(s, s.length - len, len);
  return firstFound(lex, [form1, `${form1}نا`]);
}

/** pluralFormAat (:1555). form4 drops only the ی; form5 is never set. */
function pluralFormAat(lex: Lexicon, word: string): Words {
  const s = stem(word);
  const n = s.length;
  const form1 = remove(s, n - 2, 2);
  const form3 = remove(s, n - 2, 1);
  const form4 = remove(s, n - 3, 1);
  const w = firstFound(lex, [form1, `${form1}ہ`, form3]);
  if (w.ids.length > 0) return w;
  if (at(s, n - 1) === "ت" && at(s, n - 2) === "ا" && at(s, n - 3) === "ی")
    return firstFound(lex, [form4, ""]);
  return w;
}

/** pluralFormAan (:1599). */
function pluralFormAan(lex: Lexicon, word: string): Words {
  const s = stem(word);
  const form1 = remove(s, s.length - 2, 2);
  return firstFound(lex, [form1, `${form1}ہ`, `${form1}ا`, `${form1}نا`]);
}

/** pluralFormYe (:1638). */
function pluralFormYe(lex: Lexicon, word: string): Words {
  const s = stem(word);
  const form2 = remove(s, s.length - 2, 2);
  return firstFound(lex, [`${form2}نا`, form2]);
}

/** pluralFormPostfixAan (:3165). */
function pluralFormPostfixAan(lex: Lexicon, word: string): Words {
  const s = stem(word);
  return findWord(lex, remove(s, s.length - 2, 2));
}

/** A stem found as itself takes a flexible syllable for the suffix (:1912 and others). */
const addFlexible = (c: string): string =>
  `${last(c) === "x" ? `${remove(c, c.length - 1, 1)}=` : c}x`;

/**
 * Suffix derivation (R-LEX-020, :1871–3146) of a word the dictionary does
 * not find. Returns the found stem's ids and the derived codes, or no ids.
 */
function derive(lex: Lexicon, word: string): Words {
  const stripped = removeAraab(word);
  const n = stripped.length;
  let flag = true;
  let res: Words = { word, ids: [], codes: [], rules: [], from: [] };
  const take = (wd: Words): void => {
    res = {
      word,
      ids: wd.ids,
      codes: wd.codes,
      rules: wd.codes.map(() => DERIVED),
      from: wd.from,
      derived: true,
    };
  };
  /** The stem found as itself (`form1`), not as its infinitive. */
  const asItself = (wd: Words, cut: number): boolean =>
    removeAraab(wd.word) === remove(stripped, n - cut, cut);

  // ں (:1881): the word with ن for ں; a final short of the stem is dropped.
  if (n > 3 && last(stripped) === "ں") {
    const wd = pluralForm(lex, `${remove(word, word.length - 1, 1)}ن`, 0);
    if (wd.ids.length > 0) {
      wd.codes = wd.codes.map((c) => (last(c) === "-" ? remove(c, c.length - 1, 1) : c));
      flag = false;
      take(wd);
    }
  }
  // ئے (:1918), not guarded by the flag.
  if (n > 4 && endsWith(stripped, "ئ", "ے")) {
    const wd = pluralForm(lex, word, 2);
    if (wd.ids.length > 0) {
      if (asItself(wd, 2)) wd.codes = wd.codes.map(addFlexible);
      flag = false;
      take(wd);
    }
  }
  // تا، تے، تی، تیں (:1979); then نا، نے، نی، ئیں (:2190).
  const verbEndings: readonly (readonly [number, readonly string[]])[] = [
    [4, ["ت", "ا"]],
    [4, ["ت", "ے"]],
    [4, ["ت", "ی"]],
    [4, ["ت", "ی", "ں"]],
  ];
  const infinitiveEndings: readonly (readonly [number, readonly string[]])[] = [
    [5, ["ن", "ا"]],
    [5, ["ن", "ے"]],
    [5, ["ن", "ی"]],
    [5, ["ئ", "ی", "ں"]],
  ];
  for (const endings of [verbEndings, infinitiveEndings]) {
    if (!flag || n < (endings[0]?.[0] ?? 0)) continue;
    const hit = endings.find(([, e]) => endsWith(stripped, ...e));
    if (hit === undefined) continue;
    const cut = hit[1].length;
    const wd = pluralForm(lex, word, cut);
    if (wd.ids.length > 0) {
      if (asItself(wd, cut)) wd.codes = wd.codes.map(addFlexible);
      flag = false;
      take(wd);
    }
  }
  // ا، ے، ی، و، ہ، ؤ (:2406).
  if (flag && n > 4 && ["ا", "ے", "ی", "و", "ہ", "ؤ"].includes(last(stripped))) {
    const wd = pluralForm(lex, word, 1);
    if (wd.ids.length > 0) {
      const itself = asItself(wd, 1);
      wd.codes = wd.codes.map((c) => {
        if (itself) {
          if (c.length < 2) return `${remove(c, 0, 1)}-x`;
          if (last(c) === "-") return `${remove(c, c.length - 1, 1)}x`;
          if (last(c) === "=")
            return at(c, c.length - 2) === "-"
              ? `${remove(c, c.length - 2, 2)}=x`
              : `${remove(c, c.length - 1, 1)}-x`;
          return c;
        }
        if (c.length <= 2) return `${remove(c, 0, 2)}-x`;
        if (at(c, c.length - 2) === "-") return `${remove(c, c.length - 2, 2)}x`;
        if (at(c, c.length - 2) === "=")
          return at(c, c.length - 3) === "-"
            ? `${remove(c, c.length - 3, 3)}=x`
            : `${remove(c, c.length - 2, 2)}-x`;
        return c;
      });
      flag = false;
      take(wd);
    }
  }
  // ات، یات (:2518).
  if (flag && n > 4 && endsWith(stripped, "ا", "ت")) {
    const wd = pluralFormAat(lex, word);
    if (wd.ids.length > 0) {
      wd.codes = wd.codes.map((code) => {
        let c = code;
        const substr = removeAraab(wd.word);
        const len = substr.length;
        const form1 = remove(stripped, n - 2, 2);
        // Legacy indexes the word by the stem's length here (:2537), so
        // these two cases never hold; ported as written.
        if (
          at(stripped, len - 1) === "ت" &&
          at(stripped, len - 2) === "ا" &&
          at(stripped, len - 3) === "ی"
        ) {
          const form4 = remove(stripped, n - 3, 3);
          if (substr === form4) c += "=-";
          else if (substr === `${form4}ہ`) c = `${remove(c, c.length - 1, 1)}-=-`;
        }
        if (substr === form1) {
          if (last(c) === "=" || last(c) === "x") c = `${removeFrom(c, c.length - 1)}-=-`;
          else if (last(c) === "-") c = `${removeFrom(c, c.length - 1)}=-`;
        } else if (substr === `${form1}ہ`) c = `${c.replaceAll("x", "=")}-`;
        else if (substr === remove(stripped, n - 2, 1)) {
          if (last(c) === "=" || last(c) === "x") c = `${c.replaceAll("x", "=")}-`;
          else if (last(c) === "-") c = `${remove(c, c.length - 2, 2)}-=-`;
        }
        return c;
      });
      flag = false;
      take(wd);
    }
  }
  // اں، وں، یں (:2641) and ؤں (:2743).
  for (const before of [["ا", "و", "ی"], ["ؤ"]] as const) {
    if (!flag || n <= 4 || last(stripped) !== "ں") continue;
    if (!(before as readonly string[]).includes(at(stripped, n - 2))) continue;
    const hamza = before.length === 1;
    const wd = pluralFormAan(lex, word);
    if (wd.ids.length > 0) {
      wd.codes = wd.codes.map((c) => {
        const substr = removeAraab(wd.word);
        const form1 = remove(stripped, n - 2, 2);
        const long = last(c) === "=" || last(c) === "x";
        if (substr === form1) {
          if (long) return `${removeFrom(c, c.length - 1)}${hamza && c.length > 1 ? "=x" : "-x"}`;
          if (last(c) === "-") return `${removeFrom(c, c.length - 1)}x`;
        } else if (substr === `${form1}ہ` || substr === `${form1}ا`) return c;
        else if (substr === `${form1}نا`) {
          if (long || last(c) === "-") return `${removeFrom(c, c.length - 1)}${hamza ? "x" : "-"}`;
        }
        return c;
      });
      flag = false;
      take(wd);
    }
  }
  // نا as a postfix (:2845): the infinitive of a stem ending in ا.
  if (flag && n > 2 && last(stripped) === "ا") {
    const wd = pluralForm(lex, word, 0);
    if (wd.ids.length > 0) {
      const substr = removeAraab(wd.word);
      // Found as itself it keeps its codes (:2858).
      if (substr === `${stripped}نا`)
        wd.codes = wd.codes.map((c) =>
          at(c, c.length - 2) === "="
            ? `${remove(c, c.length - 2, 2)}x`
            : `${remove(c, c.length - 2, 2)}-`,
        );
      flag = false;
      take(wd);
    }
  }
  // ان as a postfix (:2905): no length check before the indexing.
  if (flag && last(stripped) === "ن" && at(stripped, n - 2) === "ا" && n > 2) {
    const wd = pluralFormPostfixAan(lex, word);
    if (wd.ids.length > 0) {
      wd.codes = wd.codes.map((c) =>
        last(c) === "-" ? `${remove(c, c.length - 1, 1)}=-` : `${remove(c, c.length - 1, 1)}-=-`,
      );
      flag = false;
      take(wd);
    }
  }
  // Special cases (:2956): ئی، ئے، تی، تا، تے، نے from an infinitive.
  if (
    flag &&
    n > 4 &&
    [
      ["ئ", "ی"],
      ["ئ", "ے"],
      ["ت", "ی"],
      ["ت", "ا"],
      ["ت", "ے"],
      ["ن", "ے"],
    ].some((e) => endsWith(stripped, ...e))
  ) {
    const wd = pluralFormYe(lex, word);
    if (wd.ids.length > 0) {
      if (asItself(wd, 2)) wd.codes = wd.codes.map(addFlexible);
      flag = false;
      take(wd);
    }
  }
  // ال (:3058): the article adds a long.
  if (flag && n > 1 && at(stripped, 0) === "ا" && at(stripped, 1) === "ل") {
    const wd = pluralForm(lex, word, 0);
    if (wd.ids.length > 0) {
      wd.codes = wd.codes.map((c) => `=${c}`);
      take(wd);
    }
  }
  // A final long after a vowel letter becomes flexible (:3080).
  if (res.ids.length > 0) {
    const w = removeAraab(word.replaceAll("ں", ""));
    if (isVowelPlusH(at(w, w.length - 1)))
      res.codes = res.codes.map((c) => (last(c) === "=" ? `${remove(c, c.length - 1, 1)}x` : c));
  }
  return res;
}

/**
 * Suffix derivation (R-LEX-020) alone, for the improved profile: the
 * derived codes and the stem's rows, or undefined if no stem is found or
 * legacy's code would throw there. `lex` is the view the caller wants the
 * stems looked up in.
 */
export function derivedReadings(
  lex: Lexicon,
  word: string,
): { readonly codes: readonly string[]; readonly from: readonly (readonly Entry[])[] } | undefined {
  try {
    const d = derive(lex, word);
    return d.ids.length > 0 ? { codes: d.codes, from: d.from } : undefined;
  } catch (e) {
    if (e instanceof LegacyFault) return undefined;
    throw e;
  }
}

/** wordCode (:1839): the dictionary with the rule of R-LEX-060, then derivation. */
function wordCode(lex: Lexicon, word: string): Words {
  const w = findWord(lex, word, true);
  return w.ids.length > 0 ? w : derive(lex, word);
}

/** compoundWord (R-LEX-030, :3183): the first split where both halves are known. */
function compoundWord(lex: Lexicon, word: string): Words | undefined {
  const stripped = removeAraab(word);
  for (let i = 1; i < stripped.length - 1; i++) {
    const head = stripped.slice(0, i);
    const tail = stripped.slice(i);
    const first = findWord(lex, head);
    const second = wordCode(lex, tail);
    let flag = false;
    if (first.ids.length > 0) {
      if (second.ids.length === 0) {
        if (tail.length <= 2) {
          second.codes.push(lengthTwoScan(tail));
          second.from.push([]);
          second.ids.push("");
          flag = true;
        }
      } else flag = true;
    } else if (second.ids.length > 0 && head.length <= 2) {
      first.codes.push(lengthTwoScan(head));
      first.from.push([]);
      first.ids.push("");
      flag = true;
    }
    if (flag) {
      const codes = first.codes.flatMap((a) => second.codes.map((b) => a + b));
      const from = first.from.flatMap((a) => second.from.map((b) => [...a, ...b]));
      return { word: head + tail, ids: first.ids, codes, rules: codes.map(() => SPLIT), from };
    }
  }
  return undefined;
}

/**
 * The readings legacy gives one word of a line (Scan, :3630–3735): the
 * dictionary, derivation, guesswork, the compound split, then `---`. Throws
 * LegacyFault where legacy raises an exception.
 */
export function lookupParity(lex: Lexicon, word: string): LookedUp {
  const stripped = removeAraab(word);
  const found = wordCode(lex, word);
  const readings = (w: Words): WordCode[] =>
    w.codes.map((code, k) => ({ code, rules: w.rules[k] ?? [] }));
  if (found.ids.length > 0) {
    const length = found.derived === true ? 0 : stripped.length;
    return { word, length, ids: found.ids, readings: readings(found), from: found.from };
  }
  let code = guessCode(word);
  let length = stripped.length;
  if (stripped.length > 4 && code === "") {
    const split = compoundWord(lex, word);
    if (split !== undefined)
      return {
        word: split.word,
        length: 0,
        ids: split.ids,
        readings: readings(split),
        from: split.from,
      };
    // Unsplit, legacy keeps the split's `new Words()` (:3185, :3258) and
    // adds `---` to it, so the length is 0 there too.
    length = 0;
    code = "---";
  } else if (code === "") code = "---";
  return {
    word,
    length,
    ids: [""],
    readings: [{ code, rules: code === "---" ? UNKNOWN : GUESSED }],
    from: [[]],
  };
}
