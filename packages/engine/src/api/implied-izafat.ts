// SPDX-License-Identifier: GPL-2.0-only
// R-CRW-012: which words of a line may be read in izafat though no mark is
// typed, and how a match that reads one so says it. The edges themselves are
// the improved lattice's (../lattice/improved.ts).

import { IMPLIED_RULE, type ImprovedEdge } from "../lattice/improved.ts";
import { PERSO_ARABIC } from "../lexicon/origins.ts";
import { improvedLexicon, type Lexicon } from "../lexicon/read.ts";
import type { ImpliedIzafat, LineResult, WordAnalysis } from "./result.ts";

/** Most izafats a line may be given. */
export const MAX_IMPLIED = 3;

const ZER = "\u0650";
/** ہ with its hamza: the one character keyboards type. */
const HEH_HAMZA = "\u06C2";

/**
 * Prepositions and conjunctions, which stand in no izafat: Platts' grammar
 * §§244-245 (p. 199) and §247 (pp. 200-201), those of Persian and Arabic
 * origin or none the lexicon gives. Left out are words of his lists that are
 * also nouns or names, or that verse with its marks typed has in izafat:
 * در (درِ یار), پر (پرِ پروانہ), علی, and on one side only بے and من, below.
 * With them the postpositions of case (§37, p. 37; ke and kī, §43, p. 43),
 * which the lexicon also has as words of Persian or unknown origin; not نے,
 * a reed too (نالۂ نے).
 */
const PARTICLES = [
  ..."کا کے کی کو سے میں".split(" "),
  ..."از بہ با بر تا الی حتی عن عند فی مع معہ".split(" "),
  ..."خواہ کہ نہ نیز یا اما تاہم بلکہ لیکن مگر الا اگر وگرنہ".split(" "),
  ..."اگرچہ پس تو گوکہ ازبسکہ بدانکہ چونکہ کیونکہ بنابراں لہذا تاکہ مبادا".split(" "),
];

/**
 * Words that take no izafat: the particles; بے and من, which can follow one
 * (لاشِ بے کفن, قبلۂ من); and Platts' pronominal adjectives ہر, چند and بعض
 * (§155, p. 127), which stand before their noun and can follow one too (دلِ ہر قطرہ).
 */
const TAKES_NONE: ReadonlySet<string> = new Set([...PARTICLES, "بے", "من", "ہر", "چند", "بعض"]);
/** Words no izafat goes before. */
const FOLLOWS_NONE: ReadonlySet<string> = new Set(PARTICLES);

/** The languages of the rows a word is derived from; undefined when it is not derived. */
export type Bases = readonly (readonly string[])[] | undefined;

/** Endings of the plurals and oblique forms Urdu makes, of any word: علموں, راہیں, افسانے. */
const URDU_FORM = /(?:وں|یں|یاں|ؤں|ے)$/u;

/** An origin that takes izafat (handbook §3.2), or none but *unknown*, which may be one. */
const takesIzafat = (languages: readonly string[]): boolean =>
  languages.some((l) => PERSO_ARABIC.has(l)) ||
  (languages.length > 0 && languages.every((l) => l === "unknown"));

/**
 * A word of an origin that takes izafat; one the lexicon does not have may
 * not. A plural or a variant has its base's origin (رموز, of رمز), and a word
 * made by an ending passes when all it may be made from do (رسوائی, of رسوا);
 * but a plural or a derived word made the Urdu way is an Urdu word, whatever
 * its base. A variant is another spelling, so its ending says nothing (فزوں).
 * A word in ں is its ن word too (R-WGT-050), whatever rows are spelt with ں:
 * جنوں, madness, is جنون, and not only a plural of جن.
 */
function joinsIzafat(lex: Lexicon, key: string, bases: Bases): boolean {
  const urdu = URDU_FORM.test(key);
  // A key keeps a typed ۂ, which the lexicon's rows do not have: موجۂ is موجہ.
  const bare = key.replace(/ۂ$/u, "ہ");
  const spelt = bare.endsWith("ں") ? [bare, `${bare.slice(0, -1)}ن`] : [bare];
  const rows = spelt
    .flatMap((k) => lex.readings(k))
    .filter((r) => !(urdu && r.source === "plural"));
  if (takesIzafat(rows.flatMap((r) => r.languages))) return true;
  return !urdu && bases !== undefined && bases.length > 0 && bases.every(takesIzafat);
}

/**
 * The word as typed, less a ZWNJ or other invisible character at its end: it
 * joins nothing there (R-TOK-010, R-NRM-031).
 */
const unjoined = (w: WordAnalysis): string => w.surface.replace(/\p{Cf}+$/u, "");

/**
 * The words of a line that may be in izafat with no mark: none is typed on
 * the last letter, the letter takes one (after ا, و and ے izafat is a letter
 * of its own, but not after a sounded و, `vavs`; and ں would be a ن), this
 * word and the next are of an origin that takes izafat, neither is a function word that takes no part in one,
 * and nothing but space stands between them. The و that joins two words is
 * neither: شوق و ذوق has no izafat. بے, which the lexicon has as Sanskrit
 * alone, follows one as the prefix of a Persian adjective (جذبۂ بے اختیار).
 * `bases` has, by word, what a derived one is made from.
 */
export function mayBeInIzafat(
  lexicon: Lexicon,
  line: Pick<LineResult, "input" | "words">,
  bases: readonly Bases[] = [],
  vavs: readonly (boolean | undefined)[] = [],
): boolean[] {
  // An improved-profile rule: the rows a source contradicts say nothing (ADR-049).
  const lex = improvedLexicon(lexicon);
  const { input, words } = line;
  return words.map((w, i) => {
    const next = words[i + 1];
    return (
      next !== undefined &&
      (/[^\P{L}اآوےںؤئۂۓ]$/u.test(unjoined(w)) ||
        (vavs[i] === true && unjoined(w).endsWith("و"))) &&
      next.key !== "و" &&
      !TAKES_NONE.has(w.key) &&
      !FOLLOWS_NONE.has(next.key) &&
      // \p{Cf}: direction marks and the like, which no reader sees.
      /^[\s\p{Cf}]*$/u.test(input.slice(w.span.end, next.span.start)) &&
      // Last, as it reads the lexicon.
      joinsIzafat(lex, w.key, bases[i]) &&
      (next.key === "بے" || joinsIzafat(lex, next.key, bases[i + 1]))
    );
  });
}

/**
 * The word with its mark: a hamza on a silent ہ (قطرۂ), else a zer (راہِ).
 * A silent ہ ends the reading flexible; after ا and in a two-letter word it is
 * sounded. Judged on the key, so an Arabic keyboard's ه is a ہ (R-NRM-013)
 * and marks are not letters.
 */
export function marked(surface: string, key: string, code: string): string {
  const silent = /[^ا]ہ$/u.test(key) && key.length > 2 && code.endsWith("x");
  return silent ? `${surface.slice(0, -1)}${HEH_HAMZA}` : `${surface}${ZER}`;
}

/** The words a path reads in izafat with no mark typed; null when there are none. */
export function impliedOn(
  { input, words }: Pick<LineResult, "input" | "words">,
  scanned: readonly number[],
  lattice: readonly (readonly ImprovedEdge[])[],
  path: readonly number[],
): ImpliedIzafat | null {
  const read = path.flatMap((e, i) => {
    const edge = lattice[i]?.[e];
    const word = scanned[i] ?? -1;
    const w = words[word];
    if (!w || !edge?.rules.includes(IMPLIED_RULE)) return [];
    return [
      { word, spelling: marked(unjoined(w), w.key, w.readings[edge.reading]?.weights ?? "") },
    ];
  });
  if (read.length === 0) return null;
  let text = input;
  // From the end, so the spans before stay good.
  for (const { word, spelling } of read.toReversed()) {
    const { start, end } = words[word]?.span ?? { start: 0, end: 0 };
    text = text.slice(0, start) + spelling + text.slice(end);
  }
  return { words: read, text };
}

/** The lattice as the text is typed, and where each of its edges stood in `lattice`. */
export function asTyped(lattice: readonly (readonly ImprovedEdge[])[]): {
  readonly lattice: ImprovedEdge[][];
  readonly from: number[][];
} {
  const from = lattice.map((col) =>
    col.flatMap((e, i) => (e.rules.includes(IMPLIED_RULE) ? [] : [i])),
  );
  return { lattice: lattice.map((c, i) => c.filter((_, e) => from[i]?.includes(e))), from };
}
