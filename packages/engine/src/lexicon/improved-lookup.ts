// SPDX-License-Identifier: GPL-2.0-only
// Lookup in the improved profile (WP-ENG-15, #109): R-LEX-001's sources in
// order, each after the lexicon a switch with a floor cost until WP-ENG-09
// learns it (ADR-028).
//
// 1. The lexicon artefact: every row of the key, shadowed ones included,
//    and the ں variant of a ن entry (R-WGT-050) at `lex.noon_variant`.
// 2. Verb forms from an infinitive (R-LEX-026) and inflected forms
//    (R-LEX-025), at `lex.derived`. Where there is no verb form, suffix
//    derivation (R-LEX-020) comes before R-LEX-025: legacy's derivation, run
//    on the same view of the lexicon, so a stem is any row the improved
//    profile reads. Where legacy's code would throw, it gives nothing.
//    Legacy matches endings by spelling only, so it must not answer for a
//    verb form: it cut پہچانے as پہچا + نے. A verb form is also read beside
//    the lexicon's rows where they lack one of its weights: ملو is a form of
//    ملنا and not only the name the rows have (R-LEX-001).
// 3. Compound split (R-LEX-030) at `lex.compound`: the first cut, ZWNJ
//    boundaries first (R-TOK-010), then from the left, where both parts have
//    readings (the second may derive, at its cost too) and each has at least
//    two letters. A one-letter part found in the lexicon gave junk such as
//    پ + ہنے; measured, it fitted fewer of Ghalib's checked lines. Unlike
//    legacy, a short part is never weighed by letter count (R-LEX-050).
//
// A word with izafat written as a hamza on its last letter (بادۂ, شوخئ) is
// looked up without it (R-NRM-014, R-NRM-016): the lexicon has بادہ, شوخی.
// Final ئ only before another word.
//
// A ه typed on an Arabic keyboard stands for ہ or ھ: each of steps 1 and 2
// reads both spellings (R-NRM-013).
//
// Marks typed inside a word remove the rows of step 1, and the splits and guesses, they contradict
// (R-LEX-010, ./typed-marks.ts); where they contradict every one, all stay and
// the result says so (R-NRM-041).
//
// 4. The unknown-word model (R-G2P-001, WP-ENG-10) at `lex.model` and the
//    guess's own cost, when the engine has a model. A hamza of izafat is
//    taken off first here too. کئ, where the lexicon has کئی, is a
//    misspelling and not guessed.

import { markedGuesses } from "../g2p/guess.ts";
import type { G2pModel } from "../g2p/model.ts";
import { derivedReadings } from "./legacy-lookup.ts";
import { PERSO_ARABIC } from "./origins.ts";
import type { WordEnd } from "../lattice/improved.ts";
import { removeAraab } from "../weights/legacy.ts";
import type { Source } from "./format.ts";
import type { Mark } from "../text/tokenise.ts";
import { type MarkCheck, markCheck } from "./typed-marks.ts";
import { improvedLexicon, type Lexicon, type Reading } from "./read.ts";
import {
  closedCluster,
  type ReadingCosts,
  readingRules,
  type ReadingSwitches,
} from "./reading-rules.ts";

const HEH_GOAL = "ہ";
const HEH_GOAL_HAMZA = "ۂ";
const DO_CHASHMI_HE = "ھ";
const YEH = "ی";
const YEH_HAMZA = "ئ";
const ALEF = "ا";
const YEH_BARREE = "ے";
const SHADDA = "\u0651";
/** Zabar, pesh and zer. */
const VOWEL_MARKS = "\u064E\u064F\u0650";

/**
 * Which sources after the lexicon's own rows are read, and which reading
 * rules reprice those rows (./reading-rules.ts; engine configuration).
 */
export interface LookupSwitches extends ReadingSwitches {
  readonly derived: boolean;
  readonly compound: boolean;
  readonly noonVariant: boolean;
  /** R-NRM-013: a ه typed for ھ. */
  readonly hehAspirate: boolean;
  /** R-LEX-010: marks typed inside a word remove the rows they contradict. */
  readonly typedMarks: boolean;
  /** The unknown-word model; without an artefact for it this does nothing. */
  readonly model: boolean;
}

/** Costs of the lookup sources and reading rules (§6 "Stage 6"). */
export interface LookupCosts extends ReadingCosts {
  /** `lex.derived`: a reading from derivation (R-LEX-020, R-LEX-025). */
  readonly derived: number;
  /** `lex.compound`: a reading from the compound split (R-LEX-030). */
  readonly compound: number;
  /** `lex.noon_variant`: the ں variant of a ن entry (R-WGT-050). */
  readonly noonVariant: number;
  /** `lex.model`: a guess, beside the cost of its probability (R-G2P-001). */
  readonly model: number;
  /** `licence.tashdid_dropped`: a typed shadda not read, in a guessed word (R-WGT-070). */
  readonly tashdidDropped: number;
  /** `lex.alif_final`: R-LEX-060's extra reading, where no other row gives it (A9). */
  readonly alifFinal: number;
  /** `lex.heh_aspirate`: the ھ spelling of a word typed with ه whose ہ spelling is a word too (R-NRM-013). */
  readonly hehAspirate: number;
  /** `lex.unvowelled`: a reading silent on a typed mark that another agrees with (R-LEX-010). */
  readonly unvowelled: number;
}

/** A floor of 1 for each until WP-ENG-09 learns the costs. */
export const PROVISIONAL_LOOKUP_COSTS: LookupCosts = {
  derived: 1,
  compound: 1,
  noonVariant: 1,
  model: 1,
  tashdidDropped: 1,
  alifFinal: 1,
  flexUnlisted: 1,
  shortListedLong: 1,
  longListedShort: 1,
  loanFinalShort: 1,
  speltFull: 1,
  hehAspirate: 1,
  unvowelled: 1,
};

export type LookupSource = Source | "derived" | "compound" | "g2p";

/** One reading of a word, with where it came from and what it costs. */
export interface LookupReading {
  readonly weight: string;
  readonly source: LookupSource;
  /** Lexicon rows used: the word's own, the stem's, or both parts'. */
  readonly ids: readonly string[];
  /** Rules that made the reading (R-LEX-060, R-WGT-050, R-WGT-030, R-LEX-020, …). */
  readonly rules: readonly string[];
  readonly cost: number;
  /** The letters under each weight (R-WGT-090); null for a reading no row gives. */
  readonly syllables: readonly string[] | null;
  /** The languages of each row a word is derived from by its ending (R-LEX-020), for R-CRW-012. */
  readonly bases?: readonly (readonly string[])[];
  /** The key this reading spells, where it is not the word's own (R-NRM-013). */
  readonly spelling?: string;
  /** What its rows say of the last letter before izafat or و (R-CRW-011, R-CRW-013). */
  readonly ends?: WordEnd;
}

/** A row's last letter: doubled (محب, حِبّ), or a و after a zabar (پرتو, تَو). */
function endOf(syllables: readonly string[] | null): WordEnd | undefined {
  const last = syllables?.at(-1) ?? "";
  if (/\u0651\p{M}*$/u.test(last)) return "doubled";
  return /\u064Eو\u0652?$/u.test(last) ? "vav" : undefined;
}

/**
 * What two rows of one weight say together. One doubled row is enough, since
 * the single letter stays beside it; a و must be sounded in every row, or
 * پہلو, pahlū, would be read as pahlav.
 */
const sharedEnd = (a: WordEnd | undefined, b: WordEnd | undefined): WordEnd | undefined =>
  a === "doubled" || b === "doubled" ? "doubled" : a === b ? a : undefined;

/**
 * The split two rows of one weight share (R-WGT-090). Where they differ
 * only in marks (گِلا, گَلا) the syllable is shown without them, since the
 * reading does not say which row it is; where the letters differ there is
 * none. A row without a split (an exception, or a row whose split does not
 * spell the key) does not count against one that has it.
 */
function sharedSyllables(
  a: readonly string[] | null,
  b: readonly string[] | null,
): readonly string[] | null {
  if (a === null || b === null) return a ?? b;
  let out: string[] | null = null;
  for (let i = 0; i < a.length; i++) {
    const s = a[i] ?? "";
    const t = b[i] ?? "";
    if (s === t) continue;
    const bare = removeAraab(s);
    if (bare !== t && bare !== removeAraab(t)) return null;
    out ??= [...a];
    out[i] = bare;
  }
  return out ?? a;
}

const SOURCE_RULE: Partial<Record<Source, string>> = {
  "alif-final": "R-LEX-060",
  "noon-ghunna": "R-WGT-050",
};

/** A lexicon row as the improved profile reads it. */
interface Row extends Reading {
  /** Its final cluster was closed (R-WGT-030). */
  readonly closed?: true;
}

/** R-WGT-030 on one row; only a row in `=--` has its syllables decoded. */
function closeCluster(r: Reading): Row {
  const syllables = r.weight.endsWith("=--") ? closedCluster(r.weight, r.syllables) : null;
  if (syllables === null) return r;
  return { ...r, weight: r.weight.slice(0, -1), syllables, closed: true };
}

/** The lexicon's rows the improved profile reads: all, the ں variant only when on. */
function rows(lex: Lexicon, key: string, sw: LookupSwitches): readonly Row[] {
  if (lex.find(key) < 0) return [];
  const out = lex.readings(key).filter((r) => sw.noonVariant || r.source !== "noon-ghunna");
  return sw.finalCluster ? out.map(closeCluster) : out;
}

/**
 * Step 1: the key's rows, one reading per weight in lexicon order, the rows
 * of a repeated weight merged into the first (R-LEX-001). With `check`, the
 * rows the typed marks contradict are left out, before any merge: rows of one
 * weight are often other words (عالِم, عالَم).
 */
function fromLexicon(
  lex: Lexicon,
  key: string,
  sw: LookupSwitches,
  costs: LookupCosts,
  check: MarkCheck | null = null,
): LookupReading[] {
  const agreed = new Set<string>();
  const out: {
    weight: string;
    source: Source;
    ids: string[];
    rules: string[];
    cost: number;
    syllables: readonly string[] | null;
    ends?: WordEnd;
  }[] = [];
  // Weights whose rows disagree on the letters: a later row does not settle it.
  const unsettled = new Set<string>();
  for (const r of rows(lex, key, sw)) {
    const said = check === null ? "silent" : check(r.syllables);
    if (said === "contradicts") continue;
    if (said === "agrees") agreed.add(r.weight);
    const same = out.find((x) => x.weight === r.weight);
    if (same) {
      same.ids.push(r.id);
      const ends = sharedEnd(same.ends, endOf(r.syllables));
      if (ends === undefined) delete same.ends;
      else same.ends = ends;
      if (!unsettled.has(r.weight)) {
        const shared = sharedSyllables(same.syllables, r.syllables);
        if (shared === null && same.syllables !== null) unsettled.add(r.weight);
        same.syllables = shared;
      }
      continue;
    }
    const rule = r.closed ? "R-WGT-030" : SOURCE_RULE[r.source];
    const ends = endOf(r.syllables);
    out.push({
      weight: r.weight,
      source: r.source,
      ids: [r.id],
      rules: rule ? [rule] : [],
      cost:
        r.source === "noon-ghunna"
          ? costs.noonVariant
          : r.source === "alif-final"
            ? costs.alifFinal
            : 0,
      syllables: r.syllables,
      ...(ends !== undefined && { ends }),
    });
  }
  if (agreed.size === 0) return out;
  return out.map((r) =>
    agreed.has(r.weight)
      ? r
      : { ...r, cost: r.cost + costs.unvowelled, rules: [...r.rules, "R-LEX-010"] },
  );
}

/**
 * The lexicon as derivation sees it in the improved profile: every row the
 * improved lookup reads counts as found, shadowed or not.
 */
function improvedView(lex: Lexicon, switches: LookupSwitches): Lexicon {
  // Inside a longer word the cluster's first consonant keeps its short
  // (انداختہ ==-x, as دوستی =-x): R-WGT-030 is about the end of a word.
  const sw = { ...switches, finalCluster: false };
  return {
    keys: lex.keys,
    records: lex.records,
    find: (key) => lex.find(key),
    // Field by field: a spread would decode the syllables, which a derived
    // reading does not use.
    readings: (key) =>
      rows(lex, key, sw).map((r) =>
        r.shadowed
          ? {
              weight: r.weight,
              id: r.id,
              source: r.source,
              languages: r.languages,
              sense: r.sense,
              viaParent: r.viaParent,
              shadowed: false,
              parityOnly: r.parityOnly,
              syllables: null,
            }
          : r,
      ),
    keyList: () => lex.keyList(),
  };
}

/** Step 2: suffix derivation at `lex.derived`. */
function fromDerivation(view: Lexicon, key: string, costs: LookupCosts): LookupReading[] {
  const d = derivedReadings(view, key);
  if (!d) return [];
  // One reading per weight, as for the lexicon's rows: a stem with several
  // rows of one weight derives that weight once.
  const out: (LookupReading & { readonly ids: string[]; readonly bases: (readonly string[])[] })[] =
    [];
  d.codes.forEach((weight, k) => {
    const ids = (d.from[k] ?? []).map((e) => e.id);
    const bases = (d.from[k] ?? []).map((e) => e.languages);
    const same = out.find((x) => x.weight === weight);
    if (same) {
      same.ids.push(...ids);
      same.bases.push(...bases);
    } else
      out.push({
        weight,
        source: "derived",
        ids,
        bases,
        rules: ["R-LEX-020"],
        cost: costs.derived,
        syllables: null,
      });
  });
  return out;
}

/** Words in ـے that are interjections, no form of a noun or a verb (Platts §248). */
const UNINFLECTED: ReadonlySet<string> = new Set(["ارے"]);

/**
 * R-LEX-025: a form in ـے of a word in ـا or silent ـہ, or in ـی of one in
 * ـا, has that word's weights. The older derivation does not reach the short
 * ones, which legacy weighed by letter count, and has no such rule for ـا.
 */
function fromInflection(
  lex: Lexicon,
  key: string,
  sw: LookupSwitches,
  costs: LookupCosts,
): LookupReading[] {
  const end = key[key.length - 1];
  if (key.length < 3 || (end !== YEH_BARREE && end !== YEH) || UNINFLECTED.has(key)) return [];
  const stem = key.slice(0, -1);
  for (const last of end === YEH ? [ALEF] : [ALEF, HEH_GOAL]) {
    const base = stem + last;
    if (lex.find(base) < 0) continue;
    if (last === ALEF) {
      const of = lex.readings(base).flatMap((r) => r.languages);
      if (of.length > 0 && of.every((l) => PERSO_ARABIC.has(l))) continue;
    } else if (/[اوی]$/u.test(stem)) continue; // ہ is sounded after a vowel: جاہ.
    const out: LookupReading[] = [];
    for (const r of fromLexicon(lex, base, sw, costs)) {
      // کیا, what, is one syllable and has its own form, کاہے; کیا, did, is two.
      if (base === "کیا" && r.weight.length === 1) continue;
      // A silent ہ ends its reading flexible.
      if (last === HEH_GOAL && !r.weight.endsWith("x")) continue;
      const weight = r.weight.replace(/=$/u, "x");
      if (out.some((x) => x.weight === weight)) continue;
      out.push({
        ...r,
        weight,
        source: "derived",
        rules: [...r.rules, "R-LEX-025"],
        cost: r.cost + costs.derived,
        syllables: null,
      });
    }
    if (out.length > 0) return out;
  }
  return [];
}

/**
 * The endings of R-LEX-026, a longer one before any it ends in, each with the
 * weights it adds. `polite` marks those that a root in a consonant may also
 * take one short less (کہیے `=x`), as the lexicon has it in its rows for کہیے
 * and کیجیے.
 */
interface VerbEnding {
  readonly end: string;
  readonly adds: readonly string[];
  readonly polite?: true;
  readonly keeps?: true;
}
const endings = (adds: readonly string[], ends: string): VerbEnding[] =>
  ends.split(" ").map((end) => ({ end, adds }));

/**
 * The imperfect participle, root + تا, inflected (Platts §163, §168). The
 * root keeps its weight: تا opens a syllable of its own.
 */
const PARTICIPLE: readonly VerbEnding[] = endings(["x"], "تیں تا تے تی").map((e) => ({
  ...e,
  keeps: true as const,
}));

/**
 * After a consonant, which joins the ending unless it `keeps` its own
 * syllable: مل, ملے (Platts §163, §165, §174, §176, §178, §183).
 */
const AFTER_CONSONANT: readonly VerbEnding[] = [
  ...endings(["-x"], "یئے ئیے یئو ئیو یے ئے یو ئو").map((e) => ({ ...e, polite: true as const })),
  ...PARTICIPLE,
  ...endings(["x"], "یں وں ے ی ا و"),
  { end: "", adds: [""] },
];

/**
 * After ا or و, with ی, و or a hamza between (Platts §165, §178, §184). A
 * polite ending may drop its i: فرمائیے farmā'iye, farmāye (§178, Rem. b).
 */
const AFTER_VOWEL: readonly VerbEnding[] = [
  ...endings(["-x", "x"], "یئے ئیے یئو ئیو یو یے"),
  ...PARTICIPLE,
  ...endings(["x"], "ئیں ویں ؤں ئے ئی وے یا ؤ ے"),
  { end: "", adds: [""] },
];

/** The forms Platts lists as irregular: the infinitive, the changed root, its endings. */
const IRREGULAR: ReadonlyMap<string, { readonly of: string; readonly weights: readonly string[] }> =
  new Map(
    (
      [
        // Participles, §165 (3) and §166; those of ہونا and مرنا as the lexicon weighs ہوئے.
        ["کرنا", "ک", "یا یے ئے یئے", ["-x"]],
        ["دینا", "د", "یا یے ئے یئے", ["-x"]],
        ["لینا", "ل", "یا یے ئے یئے", ["-x"]],
        ["پینا", "پ", "یا یے ئے یئے", ["-x"]],
        ["جینا", "ج", "یا یے ئے یئے", ["-x"]],
        ["سینا", "س", "یا یے ئے یئے", ["-x"]],
        ["جانا", "گ", "یا ئے ئی ئیں", ["-x"]],
        ["ہونا", "ہو", "ا ے ئے ئی ئیں", ["-x"]],
        ["مرنا", "مو", "ا ے ئے ئی ئیں", ["-x"]],
        ["کرنا", "ک", "ی یں", ["x"]],
        // دینا and لینا drop their vowel, §175 and §184 (2).
        ["دینا", "د", "ی یں و وں", ["x"]],
        ["لینا", "ل", "ی یں و وں", ["x"]],
        ["دینا", "دی", "وے ویں", ["=x"]],
        ["لینا", "لی", "وے ویں", ["=x"]],
        // Polite forms with ج, §177 and §178.
        ...(
          [
            ["کرنا", "کیج"],
            ["دینا", "دیج"],
            ["لینا", "لیج"],
            ["پینا", "پیج"],
            ["ہونا", "ہوج"],
            ["مرنا", "موج"],
          ] as const
        ).flatMap(
          ([of, root]) =>
            [
              [of, root, "یے ئے یئے یو ئو یئو", ["=-x", "=x"]],
              [of, root, "ے و", ["=x"]],
            ] as const,
        ),
      ] as readonly (readonly [string, string, string, readonly string[]])[]
    ).flatMap(([of, root, ends, weights]) =>
      ends.split(" ").map((end) => [root + end, { of, weights }] as const),
    ),
  );

/**
 * The endings a word may have, by its last letter and in the table's order, so
 * that a word is not tried against all of them (#202). The bare root, which has
 * no ending, is in every list.
 */
function byLastLetter(table: readonly VerbEnding[]): ReadonlyMap<string, readonly VerbEnding[]> {
  const letters = new Set(table.filter((e) => e.end !== "").map((e) => e.end.slice(-1)));
  return new Map(
    [...letters].map((l) => [l, table.filter((e) => e.end === "" || e.end.endsWith(l))] as const),
  );
}
const bareOnly = (table: readonly VerbEnding[]): readonly VerbEnding[] =>
  table.filter((e) => e.end === "");
const VERB_ENDINGS = ([AFTER_VOWEL, AFTER_CONSONANT] as const).map((table, i) => ({
  vowel: i === 0,
  byLast: byLastLetter(table),
  bare: bareOnly(table),
}));

/** Shortest root that R-LEX-026 takes, in letters; آ, of آنا, is one. */
const MIN_ROOT = 2;

/** The weights of a form: the root's, with its last consonant moved to the ending. */
function verbWeights(root: string, e: VerbEnding, vowel: boolean): string[] {
  if (e.end === "") return [vowel ? root.replace(/=$/u, "x") : root];
  if (vowel || e.keeps) return e.adds.map((a) => root + a);
  // نکل `-=` is نکلا `=x`, its second vowel dropped (Platts §165).
  const open = /[^-]-+$/u.test(root)
    ? root.replace(/-+$/u, "")
    : root.endsWith("-=")
      ? `${root.slice(0, -2)}=`
      : root.replace(/=$/u, "-");
  const out = e.adds.map((a) => open + a);
  return e.polite ? [...out, `${root.replace(/--$/u, "-")}x`] : out;
}

/**
 * R-LEX-026: a verb form from the root of an infinitive in ـنا that the
 * lexicon has: ملے from ملنا, چاہیے from چاہنا. An infinitive's row may count
 * a ن that is only nasal (R-WGT-050), so a root with a ن that has rows of its
 * own is weighed by them: کھینچ is `=-`. Other roots are not, since a row
 * spelt like the root may be another word: کِہ, that, is not کہنا's کہ.
 * For the same reason the root alone is no form (`bareRoot` false) of a word
 * that has rows. With `marks`, an infinitive whose root they contradict gives
 * no form (R-LEX-010): چھُٹی is of چھُٹنا, not چھَٹنا. The root's last letter
 * is checked for a shadda only, since the ending changes its syllable.
 */
function fromVerb(
  lex: Lexicon,
  key: string,
  sw: LookupSwitches,
  costs: LookupCosts,
  bareRoot = true,
  marks: readonly Mark[] = [],
): LookupReading[] {
  if (UNINFLECTED.has(key)) return [];
  const out: LookupReading[] = [];
  const add = (base: LookupReading, weight: string): void => {
    if (out.some((x) => x.weight === weight)) return;
    out.push({
      ...base,
      weight,
      source: "derived",
      rules: [...base.rules, "R-LEX-026"],
      cost: base.cost + costs.derived,
      syllables: null,
    });
  };
  const irregular = IRREGULAR.get(key);
  if (irregular !== undefined) {
    const [base] = fromLexicon(lex, irregular.of, sw, costs);
    if (base) for (const w of irregular.weights) add(base, w);
    return out;
  }
  const lastLetter = key.slice(-1);
  for (const { vowel, byLast, bare } of VERB_ENDINGS)
    for (const e of byLast.get(lastLetter) ?? bare) {
      if (!key.endsWith(e.end) || (e.end === "" && !bareRoot)) continue;
      const root = key.slice(0, key.length - e.end.length);
      if (root.length < MIN_ROOT && root !== "آ") continue;
      // Roots in ی are in the irregular list.
      if (/[یے]$/u.test(root) || /[اآو]$/u.test(root) !== vowel) continue;
      const infinitive = `${root}نا`;
      if (lex.find(infinitive) < 0) continue;
      // With no ending the root is the word, and it has no row here.
      const own =
        !vowel && e.end !== "" && root.includes("ن") ? fromLexicon(lex, root, sw, costs) : [];
      const last = root.length - (root.endsWith(DO_CHASHMI_HE) ? 2 : 1);
      const check = markCheck(
        infinitive,
        marks.filter((m) => m.at < last || (m.at < root.length && m.mark === SHADDA)),
      );
      for (const r of fromLexicon(lex, infinitive, sw, costs, check)) {
        // The last syllable is نا itself.
        if (!/.[x=]$/u.test(r.weight)) continue;
        const roots = own.length
          ? own.map((o) => o.weight.replace(/x$/u, "="))
          : [r.weight.slice(0, -1)];
        for (const stem of roots) for (const w of verbWeights(stem, e, vowel)) add(r, w);
      }
      if (out.length > 0) return out;
    }
  return out;
}

/** The weights that a flexible one stands for, each `x` taken both ways. */
const fixed = (weight: string): string[] =>
  Array.from(weight).reduce<string[]>(
    (all, c) => all.flatMap((w) => (c === "x" ? [`${w}=`, `${w}-`] : [w + c])),
    [""],
  );

/**
 * Whether the rows together have every weight of a form, so that it would add
 * nothing (R-LEX-001): `=x` has the `==` of a form, but `==`, کُرتا, has not
 * the short end of کَرتا, `=x`.
 */
function covered(form: string, rows: readonly LookupReading[]): boolean {
  if (rows.some((r) => r.weight === form)) return true;
  const have = new Set(rows.flatMap((r) => fixed(r.weight)));
  return fixed(form).every((w) => have.has(w));
}

/** Whether two weights have one in common, a flexible syllable being either. */
const meets = (a: string, b: string): boolean => fixed(a).some((w) => fixed(b).includes(w));

/** Shortest part of a compound split, in letters. */
export const MIN_SPLIT_PART = 2;

/** The marks of the letters from `from` up to `to`, placed as in that part alone. */
const marksIn = (marks: readonly Mark[], from: number, to: number): Mark[] =>
  marks.filter((m) => m.at >= from && m.at < to).map((m) => ({ ...m, at: m.at - from }));

/**
 * Step 3: the first cut where both parts have readings, at `lex.compound`.
 * Each part is judged by the marks typed in it (R-LEX-010). A short vowel on
 * the letter before the cut also rules out a first part that ends in a long
 * syllable: that letter begins a syllable of its own. The marks do not move
 * the cut, which could add a reading (FR-TAQ-05).
 */
function fromSplit(
  lex: Lexicon,
  view: Lexicon,
  key: string,
  joins: readonly number[],
  marks: readonly Mark[],
  sw: LookupSwitches,
  costs: LookupCosts,
): Found {
  const inside = (i: number): boolean => i >= MIN_SPLIT_PART && key.length - i >= MIN_SPLIT_PART;
  const cuts = [...new Set(joins.filter(inside))];
  for (let i = MIN_SPLIT_PART; inside(i); i++) if (!cuts.includes(i)) cuts.push(i);
  for (const i of cuts) {
    // Each part is read as the word alone, reading rules included (#110).
    const own = (k: string, check: MarkCheck | null = null) => [
      ...readingRules(k, fromLexicon(lex, k, sw, costs, check), sw, costs),
    ];
    const first = key.slice(0, i);
    const head = own(first);
    if (head.length === 0) continue;
    const rest = key.slice(i);
    let tail = own(rest);
    const derived = tail.length === 0;
    if (derived && sw.derived) tail = fromDerivation(view, rest, costs);
    if (tail.length === 0) continue;
    const checks = [
      markCheck(first, marksIn(marks, 0, i)),
      markCheck(rest, marksIn(marks, i, key.length)),
    ] as const;
    const vowel = marks.some(
      (m) =>
        VOWEL_MARKS.includes(m.mark) &&
        (m.at === i - 1 || (m.at === i - 2 && key[i - 1] === DO_CHASHMI_HE)),
    );
    if (checks[0] !== null || checks[1] !== null || vowel) {
      const a = (checks[0] === null ? head : own(first, checks[0])).filter(
        (r) => !vowel || r.weight.endsWith("-"),
      );
      const b = checks[1] === null || derived ? tail : own(rest, checks[1]);
      if (a.length > 0 && b.length > 0) return { readings: joined(a, b, costs), unfit: false };
      return { readings: joined(head, tail, costs), unfit: true };
    }
    return { readings: joined(head, tail, costs), unfit: false };
  }
  return { readings: [], unfit: false };
}

/** Every pair of the two parts' readings, one for each weight. */
function joined(
  head: readonly LookupReading[],
  tail: readonly LookupReading[],
  costs: LookupCosts,
): LookupReading[] {
  // One reading per weight, as for the other sources: two pairs of parts
  // with one joined weight merge their rows into the cheaper pair.
  const out: LookupReading[] = [];
  for (const a of head)
    for (const b of tail) {
      const r: LookupReading = {
        weight: a.weight + b.weight,
        source: "compound",
        ids: [...a.ids, ...b.ids],
        rules: [...new Set([...a.rules, ...b.rules]), "R-LEX-030"],
        cost: a.cost + b.cost + costs.compound,
        syllables: null,
      };
      const k = out.findIndex((x) => x.weight === r.weight);
      if (k < 0) out.push(r);
      else {
        const [first, second] = out[k]!.cost <= r.cost ? [out[k]!, r] : [r, out[k]!];
        out[k] = {
          ...first,
          ids: [...first.ids, ...second.ids.filter((i) => !first.ids.includes(i))],
        };
      }
    }
  return out;
}

/** Readings, and whether they are all there only because none agrees with the typed marks (R-NRM-041). */
interface Found {
  readonly readings: readonly LookupReading[];
  readonly unfit: boolean;
}

/**
 * The first source that has readings of a key as it is spelt, and with the
 * lexicon's rows the verb forms they do not weigh (R-LEX-001). Typed marks
 * choose among the rows, and among the verb forms beside them by their
 * infinitives, and among a split's parts (R-LEX-010); a word that only
 * derives is read as without marks.
 */
function readingsOf(
  lex: Lexicon,
  word: {
    readonly key: string;
    readonly joins: readonly number[];
    readonly marks: readonly Mark[];
  },
  sw: LookupSwitches,
  costs: LookupCosts,
): Found {
  const fits = (readings: readonly LookupReading[]): Found => ({ readings, unfit: false });
  const own = fromLexicon(lex, word.key, sw, costs);
  if (own.length > 0) {
    const ruled = readingRules(word.key, own, sw, costs);
    const check = sw.typedMarks ? markCheck(word.key, word.marks) : null;
    const left = check === null ? own : fromLexicon(lex, word.key, sw, costs, check);
    const kept =
      check === null ? ruled : left.length === 0 ? [] : readingRules(word.key, left, sw, costs);
    // A row from a published source (ADR-049) has settled what the word is:
    // دوتا, doubled, is no form of دونا, which is no verb.
    if (!sw.derived || own.some((r) => r.ids.some((id) => id.startsWith("n:"))))
      return left.length > 0 ? fits(kept) : { readings: ruled, unfit: true };
    const verbs = (marks: readonly Mark[], beside: readonly LookupReading[]): LookupReading[] =>
      fromVerb(lex, word.key, sw, costs, false, marks).filter((v) => !covered(v.weight, beside));
    if (check !== null) {
      const unmarked = verbs([], ruled);
      // Where the rows without the marks have all its weights, the form comes in their place and
      // under their weights, so that a mark adds no reading (FR-TAQ-05): لِو is the `=` and `-` of لو.
      // Nor is a form read that the word has not without them: چنتا is of چننا, not چنتنا.
      const forms = verbs(word.marks, kept).flatMap((v) =>
        covered(v.weight, ruled)
          ? ruled
              .filter((r) => !kept.some((k) => k.weight === r.weight) && meets(r.weight, v.weight))
              .map((r) => ({ ...v, weight: r.weight }))
          : unmarked.filter((u) => u.weight === v.weight).map(() => v),
      );
      // مِلو is no row's (مَلّو), but may be the verb's.
      if (kept.length + forms.length > 0) return fits([...kept, ...forms]);
    }
    return { readings: [...ruled, ...verbs([], ruled)], unfit: check !== null };
  }
  const view = improvedView(lex, sw);
  if (sw.derived) {
    const verb = fromVerb(lex, word.key, sw, costs);
    if (verb.length === 0) {
      const d = fromDerivation(view, word.key, costs);
      if (d.length > 0) return fits(d);
    }
    // A form can be of a verb and of a word in ـا: ملیے of ملنا and of ملیا.
    const inflected = fromInflection(lex, word.key, sw, costs).filter(
      (r) => !verb.some((v) => v.weight === r.weight),
    );
    if (verb.length + inflected.length > 0) return fits([...verb, ...inflected]);
  }
  const marks = sw.typedMarks ? word.marks : [];
  return sw.compound ? fromSplit(lex, view, word.key, word.joins, marks, sw, costs) : fits([]);
}

/** Most typed ه tried as ھ in one word; a word with more is read with ہ alone. */
const MAX_HEHS = 4;

/**
 * R-NRM-013: the readings of a word typed with ه after letters that form
 * aspirates. An Arabic keyboard has one letter for ہ and ھ, so only the word
 * can tell: each ه is tried as ھ too, and a spelling counts if the lexicon
 * has it or it derives. Where the ہ spelling is a word as well both are
 * kept, ھ at `lex.heh_aspirate`; where ہ only derives, ھ costs no more than
 * its own source; a split of the ہ spelling gives way to it. A spelling the
 * typed marks contradict gives way to one they do not (R-LEX-010).
 */
function withAspirates(
  lex: Lexicon,
  word: {
    readonly key: string;
    readonly hehs: readonly number[];
    readonly marks: readonly Mark[];
  },
  asTyped: Found,
  sw: LookupSwitches,
  costs: LookupCosts,
): Found {
  const { key, hehs, marks } = word;
  if (!sw.hehAspirate || hehs.length === 0 || hehs.length > MAX_HEHS) return asTyped;
  let { readings: own, unfit } = asTyped;
  const known = own.length > 0 && own[0]?.source !== "derived" && own[0]?.source !== "compound";
  let found: LookupReading[] = [];
  for (let chosen = 1; chosen < 1 << hehs.length; chosen++) {
    const letters = key.split("");
    hehs.forEach((at, i) => {
      if (chosen & (1 << i)) letters[at] = DO_CHASHMI_HE;
    });
    const spelling = letters.join("");
    const rs = readingsOf(
      lex,
      { key: spelling, joins: [], marks },
      { ...sw, compound: false },
      costs,
    );
    if (rs.readings.length === 0) continue;
    if (rs.unfit && !unfit && own.length + found.length > 0) continue;
    if (!rs.unfit && unfit) {
      own = [];
      found = [];
    }
    unfit = rs.unfit;
    for (const r of rs.readings)
      found.push({
        ...r,
        spelling,
        rules: [...r.rules, "R-NRM-013"],
        cost: r.cost + (known ? costs.hehAspirate : 0),
      });
  }
  if (found.length === 0) return { readings: own, unfit };
  const out: LookupReading[] = [];
  for (const r of own[0]?.source === "compound" ? found : [...own, ...found]) {
    const k = out.findIndex((x) => x.weight === r.weight);
    if (k < 0) out.push(r);
    else if (r.cost < (out[k] as LookupReading).cost) out[k] = r;
  }
  return { readings: out, unfit };
}

/**
 * R-LEX-030: the two known words a word can be cut into may not be the word
 * (مشتاک is not مشت and اک), so the model's guesses go beside the split's
 * readings and the metre decides. One reading per weight, the cheaper, the
 * split's on a tie; cheapest first, so a cap on readings drops the dearest.
 * Where only one of the two agrees with the typed marks, the other gives way (R-LEX-010).
 */
function withGuesses(split: Found, guessed: Found): Found {
  if (guessed.readings.length === 0) return split;
  if (split.unfit !== guessed.unfit) return split.unfit ? guessed : split;
  const out = new Map<string, LookupReading>();
  for (const r of [...split.readings, ...guessed.readings]) {
    const had = out.get(r.weight);
    if (!had || r.cost < had.cost) out.set(r.weight, r);
  }
  return {
    readings: [...out.values()].sort((a, b) => a.cost - b.cost),
    unfit: split.unfit,
  };
}

/** Step 4: the model's guesses, each at `lex.model` and its own cost. */
const fromModel = (
  model: G2pModel,
  key: string,
  marks: readonly Mark[],
  sw: LookupSwitches,
  costs: LookupCosts,
): Found => {
  // A guess doubles a letter with a typed shadda (R-WGT-070), and the other marks choose.
  const shadda = marks.filter((m) => m.mark === SHADDA).map((m) => m.at);
  const { guesses, unfit } = markedGuesses(
    model,
    key,
    shadda,
    costs.tashdidDropped,
    sw.typedMarks ? marks : [],
  );
  return {
    readings: guesses.map((g) => ({
      weight: g.weight,
      source: "g2p",
      ids: [],
      rules: g.rules,
      cost: g.cost + costs.model,
      syllables: null,
    })),
    unfit,
  };
};

/** What the lookup reads of a word. `remembered.ts` names a word by all of it. */
export interface WordToLookUp {
  readonly key: string;
  readonly joins: readonly number[];
  /** Whether another word follows on the line. */
  readonly followed?: boolean;
  /** The marks typed on the key's letters (R-NRM-040). */
  readonly marks?: readonly Mark[];
  /** Letters of the key typed ه that may be ھ, by index (R-NRM-013). */
  readonly hehs?: readonly number[];
}

/** A word's readings, and the word as the cross-word rules should see it. */
export interface ImprovedLookup {
  readonly readings: readonly LookupReading[];
  /**
   * The word without its izafat hamza, when that is what was looked up and
   * the hamza joins it to a next word: the izafat rules (R-CRW-011) apply.
   */
  readonly izafatOn: string | null;
  /** No reading agrees with the marks typed, so they are ignored (R-NRM-041). */
  readonly unfit: boolean;
}

/**
 * The improved profile's readings of a word (R-LEX-001): the first source
 * that has any, and the model's beside a split's (R-LEX-030). Empty when none does (`lex.unknown_word`).
 *
 * A key in final ۂ or ئ with no reading of its own is read as the word in
 * final ہ or ی (R-NRM-014, R-NRM-016). Final ئ is izafat only before
 * another word, and not where the lexicon has the word in ئی: there the ئ is that
 * word with its last letter left off (کئ for کئی), and reading it as izafat
 * on کی would be a guess.
 */
export function lookupImproved(
  lexicon: Lexicon,
  word: WordToLookUp,
  sw: LookupSwitches,
  costs: LookupCosts = PROVISIONAL_LOOKUP_COSTS,
  model: G2pModel | null = null,
): ImprovedLookup {
  // Rows a published source contradicts are the parity profile's only (ADR-049).
  const lex = improvedLexicon(lexicon);
  const { key, joins, followed = false, marks = [], hehs = [] } = word;
  const guesses = (k: string): Found =>
    sw.model && model !== null
      ? fromModel(model, k, marks, sw, costs)
      : { readings: [], unfit: false };
  const read = (k: string): Found =>
    withAspirates(
      lex,
      { key: k, hehs, marks },
      readingsOf(lex, { key: k, joins, marks }, sw, costs),
      sw,
      costs,
    );
  // A typed ZWNJ says where the two words part (R-TOK-010), so it is no guess.
  const weighed = (k: string, found: Found): Found =>
    found.readings[0]?.source === "compound" && joins.length === 0
      ? withGuesses(found, guesses(k))
      : found;
  const plain = read(key);
  const last = key[key.length - 1];
  const heh = last === HEH_GOAL_HAMZA;
  if (plain.readings.length > 0) return { ...weighed(key, plain), izafatOn: null };
  if (key.length < 2 || !(heh || (last === YEH_HAMZA && followed)))
    return { ...guesses(key), izafatOn: null };
  if (!heh && fromLexicon(lex, `${key}${YEH}`, sw, costs).length > 0)
    return { readings: [], izafatOn: null, unfit: false };
  const base = key.slice(0, -1) + (heh ? HEH_GOAL : YEH);
  const own = read(base);
  const found = own.readings.length > 0 ? weighed(base, own) : guesses(base);
  const readings = found.readings.map((r) => ({
    ...r,
    rules: [...r.rules, heh ? "R-NRM-014" : "R-NRM-016"],
  }));
  return {
    readings,
    izafatOn: readings.length > 0 && followed ? base : null,
    unfit: found.unfit,
  };
}
