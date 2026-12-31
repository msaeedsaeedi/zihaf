// SPDX-License-Identifier: GPL-2.0-only
// Improved profile: the cross-word rules as lattice edges with carry states
// (WP-ENG-04; §6 "Stage 4"; R-CRW-010, R-CRW-011, R-CRW-020, R-CRW-030,
// R-CRW-040; carried boundaries R-MTR-010).
//
// Legacy rewrites readings in place (./legacy.ts). Here a rule the text
// asks for (a typed izafat mark, the article after a typed vowel) still
// replaces the plain reading, because typed marks only ever remove readings
// (R-LEX-010). A rule the reader may or may not apply (ataf, alif-wasl) adds
// edges and keeps the plain one, at a licence cost. The weights a rule gives
// are legacy's (R-CRW-0xx "Effect"); what differs is which readings stay,
// the carry state at the boundary and the cost.

import {
  CONSONANT_CARRIED,
  type Carry,
  PLAIN,
  VOWEL_CARRIED,
  type Weight,
} from "../kernel/model.ts";
import { isVowelPlusH, removeAraab } from "../weights/legacy.ts";
import type { LatticeEdge } from "./build.ts";
import { izafatRule } from "./legacy.ts";

const ZER = "ِ";
const ZABAR = "َ";
const PESH = "ُ";
const SHADDA = "\u0651";
const HAMZA = "ٔ";
const HEH_GOAL_HAMZA = "ۂ";

/** One reading of a word before the cross-word rules. */
export interface PricedCode {
  readonly code: string;
  readonly rules: readonly string[];
  /** Reading prior (R-RNK-020); 0 until learned. */
  readonly cost: number;
  /** The word as this reading spells it, where that differs: ھ for a typed ه (R-NRM-013). */
  readonly word?: string;
  /** A weight the user gave (R-LEX-070): no rule sets one of its own in its place. */
  readonly own?: true;
  /** What its lexicon rows say of the word's last letter before izafat or و. */
  readonly ends?: WordEnd;
}

/**
 * A last letter that sounds otherwise before a vowel: a consonant that Arabic
 * doubles (muḥibb, R-CRW-013), or a و after a zabar (partau, partav).
 */
export type WordEnd = "doubled" | "vav";

export interface WordReadings {
  /** The word as tokenised, marks included. */
  readonly word: string;
  readonly readings: readonly PricedCode[];
}

/**
 * Licence costs (R-RNK-010). Learned by WP-ENG-09; until then every licence
 * costs the floor, so none wins a tie for free (§6 "Stage 4").
 */
export interface LicenceCosts {
  /** `licence.izafat_long`: the izafat vowel read long (R-CRW-010/011). */
  readonly izafatLong: number;
  /** `licence.ataf_long`: the ataf vowel read long (R-CRW-020). */
  readonly atafLong: number;
  /** `licence.alif_wasl` (R-CRW-030). */
  readonly alifWasl: number;
  /** `licence.izafat_implied`: izafat read where no mark is typed (R-CRW-012). */
  readonly izafatImplied: number;
}

export const PROVISIONAL_COSTS: LicenceCosts = {
  izafatLong: 1,
  atafLong: 1,
  alifWasl: 1,
  izafatImplied: 1,
};

/** The rule of an edge read in izafat with no mark typed. */
export const IMPLIED_RULE = "R-CRW-012";

/**
 * A word ending in zer, hamza or ۂ (R-CRW-010, `isIzafat` Scansion.cs:253). A
 * shadda on the same letter stands after the zer in normalised text (محبِّ).
 */
const typedIzafat = (word: string): boolean => {
  const c = word.replaceAll(SHADDA, "").at(-1);
  return c === ZER || c === HAMZA || c === HEH_GOAL_HAMZA;
};

/**
 * R-MTR-002: whether a reading of the line's last word would give the extra
 * final short an open vowel. The handbook (§6.1) has it "almost always" a
 * one-letter syllable (دوست), or hamza and a vowel (جائے, جاؤ): those are
 * not. A flexible end is; so is a `-` that R-LEX-050 or R-WGT-020 made of a
 * final long vowel. کہ and نہ are short by themselves.
 */
function openFinal(word: string, r: PricedCode): boolean {
  const bare = removeAraab(word);
  if (/(?:ئ[اویےۓ]|[ؤۓ])ں?$/u.test(bare)) return false;
  if (r.code.endsWith("x")) return true;
  return (
    r.code.endsWith("-") &&
    /[اویے]ں?$/u.test(bare) &&
    r.rules.some((x) => x === "R-LEX-050" || x === "R-WGT-020")
  );
}

const lastLetter = (word: string): string => {
  const bare = removeAraab(word);
  return bare[bare.length - 1] ?? "";
};

/** Neither of the first two characters is ا ی ے ہ (`isConsonantPlusConsonant`, Scansion.cs:266). */
const twoConsonants = (s: string): boolean => {
  const weak = (c: string | undefined): boolean => c === "ا" || c === "ی" || c === "ے" || c === "ہ";
  return !weak(s[0]) && !weak(s[1]);
};

/** The article ال after a typed zabar or pesh (R-CRW-040). */
const article = (word: string, next: string | undefined): boolean =>
  next !== undefined &&
  next.length > 1 &&
  next.startsWith("ال") &&
  (word.endsWith(ZABAR) || word.endsWith(PESH));

/** R-CRW-040 on the word before the article; legacy's weights (Scansion.cs:3761–3801). */
function beforeArticle(word: string, code: string, own = false): string {
  if (code === "") return code;
  const head = code.slice(0, -1);
  const end = code[code.length - 1];
  const bare = removeAraab(word);
  if (isVowelPlusH(lastLetter(word))) return `${head}=`;
  // Legacy tests the word with its marks here (Scansion.cs:3782).
  if (!own && bare.length === 2) return `${head}${twoConsonants(word) ? "==" : "="}`;
  return end === "-" ? `${head}=` : `${head}-=`;
}

/** A shadda typed on the word's last letter. */
const typedDoubled = (word: string): boolean => /\u0651\p{M}*$/u.test(word);

/**
 * R-CRW-013: the last consonant doubled before izafat or و, `=x` (muḥib-be),
 * or undefined where neither the word's row nor a typed shadda doubles it.
 */
function doubledCode(word: string, r: Pick<PricedCode, "code" | "ends">): string | undefined {
  if (!r.code.endsWith("=") || /[اویےہ]/u.test(lastLetter(word))) return undefined;
  return r.ends === "doubled" || typedDoubled(word) ? `${r.code}x` : undefined;
}

/** R-CRW-010/011 on a word with a typed izafat mark; may give two codes. */
function izafatCodes(word: string, r: PricedCode): string[] {
  const { code, own = false } = r;
  const doubled = doubledCode(word, r);
  // A typed shadda settles it: خطِّ is `=x` alone.
  if (doubled !== undefined && typedDoubled(word)) return [doubled];
  if (!own && removeAraab(word).length === 2) return ["xx"];
  const head = code.slice(0, -1);
  if (doubled !== undefined) return [`${head}-x`, doubled];
  if (code.endsWith("-")) return [`${head}x`];
  const t = lastLetter(word);
  if (t === "ا" || t === "و") return [`${head}=x`];
  if (t === "ی") return [`${head}-x`, `${code}x`];
  return [`${head}-x`];
}

/** R-CRW-020 on the word before و; none where legacy leaves it as it is, two where R-CRW-013 doubles. */
function atafCodes(word: string, r: PricedCode): string[] {
  const { code, own = false } = r;
  const t = lastLetter(word);
  if (t === "ا" || t === "ی" || code === "") return [];
  const doubled = doubledCode(word, r);
  if (doubled !== undefined && typedDoubled(word)) return [doubled];
  const bare = removeAraab(word);
  if (!own && !isVowelPlusH(t) && bare.length === 2 && twoConsonants(bare)) return ["xx"];
  const single = code.endsWith("-") ? `${code.slice(0, -1)}x` : `${code.slice(0, -1)}-x`;
  return doubled === undefined ? [single] : [single, doubled];
}

/** The rules of a word that takes the vowel of izafat or و: with R-CRW-013 where it doubles. */
const joinRules = (word: string, r: PricedCode, code: string, rule: string): string[] =>
  code === doubledCode(word, r) ? [...r.rules, rule, "R-CRW-013"] : [...r.rules, rule];

/**
 * A final long vowel read as a consonant before و or izafat, `-x`: ی before و
 * (shā-di-yo, handbook §3.3) and و before izafat (ja-ve, §3.2). Both happen
 * only sometimes, so the caller adds it beside the usual reading, at a cost;
 * but "usually" where a zabar stands before the و, and there it is the و read
 * as a vowel that costs.
 */
function joinedVowel(word: string, code: string, vowel: "ی" | "و"): string | undefined {
  if (lastLetter(word) !== vowel || !/[=x]$/.test(code)) return undefined;
  return `${code.slice(0, -1)}-x`;
}

/**
 * R-CRW-012: the codes of an izafat no mark is typed for. After a long vowel
 * it is a letter of its own (ئے), so a final و takes one only as -ve.
 */
function impliedCodes(word: string, r: PricedCode): string[] {
  if (lastLetter(word) !== "و") return izafatCodes(word, r);
  const joined = r.ends === "vav" ? joinedVowel(word, r.code, "و") : undefined;
  return joined === undefined ? [] : [joined];
}

/** R-CRW-030 on a consonant-final word: the final consonant opens the next word. */
function alifWaslCode(code: string): string | undefined {
  if (code.endsWith("=")) return `${code.slice(0, -1)}-`;
  if (code.endsWith("-")) return code.slice(0, -1);
  return undefined;
}

interface Variant {
  readonly code: string;
  readonly reading: number;
  readonly rules: readonly string[];
  readonly cost: number;
  readonly to: Carry;
  readonly word?: string;
  /** Cost of reading a final rule-made `x` long; undefined leaves `x` as it is. */
  readonly longCost?: number;
  /** The licence this variant offers (with longCost: reading the `x` long). */
  readonly licence?: Licence;
}

/** A licence that cost learning counts, by its field in LicenceCosts; it learns from text as typed. */
export type Licence = Exclude<keyof LicenceCosts, "izafatImplied">;

/**
 * An edge of the improved lattice, with the licence it is a choice of: an
 * edge whose `used` is true pays that licence's cost, one whose `used` is
 * false is the free alternative at the same place. Cost learning counts
 * them (WP-ENG-09); the matcher does not read it.
 */
export interface ImprovedEdge extends LatticeEdge {
  /** On the line's last word: as the extra final short, its end is an open vowel (R-MTR-002). */
  readonly openFinal?: true;
  readonly licence?: { readonly kind: Licence; readonly used: boolean };
}

function toWeights(code: string): Weight[] {
  return Array.from(code, (c) => {
    if (c === "=" || c === "-" || c === "x") return c;
    throw new Error(`code ${JSON.stringify(code)}: ${JSON.stringify(c)} is not =, - or x`);
  });
}

/**
 * Improved profile. Paths start plain and end plain. A boundary is carried
 * after an izafat, an ataf or an alif-wasl reading, so a caesura cannot fall
 * there (R-MTR-010). The vowel that izafat or ataf adds is a flexible final
 * syllable; it becomes two edges, short at no cost and long at the licence
 * cost, so the matcher's cost is the licence cost.
 *
 * `implied` marks words that may also be read in izafat though no mark is
 * typed, each at `licence.izafat_implied` (R-CRW-012).
 */
export function improvedLattice(
  words: readonly WordReadings[],
  costs: LicenceCosts = PROVISIONAL_COSTS,
  implied: readonly boolean[] = [],
): ImprovedEdge[][] {
  const n = words.length;
  // Readings after the rules the text asks for, word by word.
  // Each entry remembers its index in the word's own readings: izafat can
  // turn one reading into two codes (R-CRW-010), and an edge must still name
  // the reading it came from (`path` in results, fixed readings).
  const base: (PricedCode & { readonly origin: number })[][] = [];
  const izafat: boolean[] = [];
  const articleBefore: boolean[] = [];
  for (let i = 0; i < n; i++) {
    const w = words[i] as WordReadings;
    const next = words[i + 1]?.word;
    let rs = w.readings.map((r, origin) => ({ ...r, origin }));
    // The article removes this word's first syllable (R-CRW-040).
    if (i > 0 && articleBefore[i - 1])
      rs = rs.map((r) =>
        r.code === "" ? r : { ...r, code: r.code.slice(1), rules: [...r.rules, "R-CRW-040"] },
      );
    articleBefore[i] = article(w.word, next);
    if (articleBefore[i])
      rs = rs.map((r) =>
        r.code === ""
          ? r
          : {
              ...r,
              code: beforeArticle(r.word ?? w.word, r.code, r.own),
              rules: [...r.rules, "R-CRW-040"],
            },
      );
    // Izafat at the line end links to nothing (R-CRW-010 "Applies").
    izafat[i] = typedIzafat(w.word) && i < n - 1;
    if (izafat[i]) {
      const rule = (word: string): string =>
        removeAraab(word).length === 2 ? "R-CRW-010" : izafatRule(word);
      const withJoin = (r: (typeof rs)[number], word: string, id: string): typeof rs => {
        const vav = r.ends === "vav" ? costs.izafatLong : 0;
        const out = izafatCodes(word, r).map((code) => ({
          ...r,
          code,
          cost: r.cost + (code === "xx" ? 0 : vav),
          rules: joinRules(word, r, code, id),
        }));
        const joined = joinedVowel(word, r.code, "و");
        // A two-letter word is `xx` already, which holds the joined weights.
        if (joined !== undefined && !out.some((o) => o.code === "xx"))
          out.push({
            ...r,
            code: joined,
            cost: r.cost + costs.izafatLong - vav,
            rules: [...r.rules, id],
          });
        return out;
      };
      rs = rs.flatMap((r) =>
        // An empty reading has no syllable for the vowel to join.
        r.code === "" ? [r] : withJoin(r, r.word ?? w.word, rule(r.word ?? w.word)),
      );
    }
    base.push(rs);
  }

  // Which words take ataf from their predecessor.
  const ataf = words.map((w, i) => i > 0 && w.word === "و" && !izafat[i - 1]);

  const variants: Variant[][] = words.map((w, i) => {
    const rs = base[i] ?? [];
    const next = words[i + 1];
    const out: Variant[] = [];
    // و after a word that ends in a vowel, however that word is spelt (R-NRM-013).
    const before = ataf[i] ? words[i - 1] : undefined;
    const apart =
      before !== undefined &&
      removeAraab(before.word) !== "و" &&
      (base[i - 1] ?? []).every((b) => isVowelPlusH(lastLetter(b.word ?? before.word)));
    rs.forEach(({ origin: reading, ...r }) => {
      const word = r.word ?? w.word;
      if (izafat[i] && r.code !== "") {
        out.push({
          ...r,
          reading,
          to: VOWEL_CARRIED,
          longCost: costs.izafatLong,
          licence: "izafatLong",
        });
        return;
      }
      if (apart && r.code === "-")
        // و that stays apart after a vowel is usually short, sometimes long (R-CRW-020).
        out.push({
          ...r,
          code: "x",
          reading,
          rules: [...r.rules, "R-CRW-020"],
          to: PLAIN,
          longCost: costs.atafLong,
          licence: "atafLong",
        });
      else out.push({ ...r, reading, to: PLAIN });
      if (implied[i] && next !== undefined && r.code !== "")
        for (const code of impliedCodes(word, r))
          out.push({
            code,
            reading,
            rules: joinRules(word, r, code, IMPLIED_RULE),
            cost: r.cost + costs.izafatImplied,
            to: VOWEL_CARRIED,
            longCost: costs.izafatLong,
          });
      if (ataf[i + 1]) {
        for (const code of atafCodes(word, r))
          out.push({
            code,
            reading,
            rules: joinRules(word, r, code, "R-CRW-020"),
            cost: r.cost,
            to: VOWEL_CARRIED,
            longCost: costs.atafLong,
            licence: "atafLong",
          });
        const joined = joinedVowel(word, r.code, "ی");
        // No `licence`: the join is paid for short or long, so it is no free choice.
        if (joined !== undefined)
          out.push({
            code: joined,
            reading,
            rules: [...r.rules, "R-CRW-020"],
            cost: r.cost + costs.atafLong,
            to: VOWEL_CARRIED,
            longCost: costs.atafLong,
          });
      }
      const first = next?.word[0];
      if (
        next !== undefined &&
        (first === "ا" || first === "آ") &&
        !articleBefore[i] &&
        !isVowelPlusH(lastLetter(word))
      ) {
        const code = alifWaslCode(r.code);
        if (code !== undefined)
          out.push({
            code,
            reading,
            rules: [...r.rules, "R-CRW-030"],
            cost: r.cost + costs.alifWasl,
            to: CONSONANT_CARRIED,
            licence: "alifWasl",
          });
      }
    });

    return out;
  });

  return words.map((w, i) => {
    // The states this word can be entered in: those its predecessor's
    // edges reach, so no edge hangs from a state nothing enters.
    const incoming = new Set<Carry>([PLAIN]);
    for (const v of variants[i - 1] ?? []) incoming.add(v.to);
    const edges: ImprovedEdge[] = [];
    for (const from of incoming) {
      // After ataf, و has joined the word before it: no syllable of its own.
      if (from === VOWEL_CARRIED && ataf[i]) {
        edges.push({
          from,
          to: PLAIN,
          weights: [],
          cost: 0,
          reading: -1,
          code: "",
          rules: ["R-CRW-020"],
        });
        continue;
      }
      for (const v of variants[i] ?? []) {
        const weights = toWeights(v.code);
        const common = { from, to: v.to, reading: v.reading, code: v.code, rules: v.rules };
        if (v.longCost !== undefined && weights[weights.length - 1] === "x") {
          const kind = v.licence;
          edges.push({
            ...common,
            weights: [...weights.slice(0, -1), "-"],
            cost: v.cost,
            ...(kind && { licence: { kind, used: false } }),
          });
          edges.push({
            ...common,
            weights: [...weights.slice(0, -1), "="],
            cost: v.cost + v.longCost,
            ...(kind && { licence: { kind, used: true } }),
          });
        } else if (v.licence === "alifWasl")
          edges.push({
            ...common,
            weights,
            cost: v.cost,
            licence: { kind: "alifWasl", used: true },
          });
        else {
          const open = i === n - 1 && openFinal(v.word ?? w.word, v);
          edges.push({ ...common, weights, cost: v.cost, ...(open && { openFinal: true }) });
        }
      }
    }
    return edges;
  });
}
