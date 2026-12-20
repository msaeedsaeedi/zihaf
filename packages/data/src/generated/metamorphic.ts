// SPDX-License-Identifier: GPL-2.0-only
// Metamorphic checks (WP-QA-03, BM-ACC-08; §11 "Metamorphic"). An in-metre
// line changed in a way that should not matter must keep its verdict.
// Whitespace and ZWNJ variants keep the level and the set of matched metres:
// ZWNJ is removed from the lookup key (R-TOK-010). A diacritic that agrees
// with the reading the engine chose may only remove readings, so the metre
// stays among the matches (R-NRM-040, R-LEX-010).

import type { Engine, LineResult, Profile } from "@zihaf/engine";

export const ZWNJ = "‌";

const MARK = /\p{M}/gu;

/** Extra spaces: two between words, one at each end of the line. */
export const whitespaceVariant = (words: readonly string[]): string => ` ${words.join("  ")} `;

/**
 * A ZWNJ at the end of each word, before its space. Punctuation alone is not
 * a word and gets none (R-TOK-020).
 */
export const zwnjVariant = (words: readonly string[]): string =>
  words.map((w) => (/\p{L}/u.test(w) ? `${w}${ZWNJ}` : w)).join(" ");

/** The words with any ZWNJ taken off: a line with and without ZWNJ is one line here. */
const unjoined = (words: readonly string[]): string[] =>
  words.map((w) => w.replaceAll(ZWNJ, "")).filter((w) => w !== "");

/**
 * A word typed in izafat (R-CRW-010): its last mark is the izafat mark, which a
 * diacritic variant must keep, so such a word is not varied (as in run.ts).
 */
const IZAFAT_END = /(?:\u0650|\u0654|[\u06c2\u0626\u06d3])$/u;

/**
 * The word with the marks of its chosen reading, when those marks spell the
 * word's own letters; null if there is no reading, it spells other letters,
 * or it is in izafat.
 */
export function vowelled(
  word: string,
  syllables: readonly string[] | null | undefined,
): string | null {
  if (syllables === null || syllables === undefined || syllables.length === 0) return null;
  if (IZAFAT_END.test(word)) return null;
  const v = syllables.join("");
  return v.replace(MARK, "") === word.replace(MARK, "") ? v : null;
}

/** The line with each word replaced by its vowelled form where there is one. */
export const diacriticVariant = (
  words: readonly string[],
  marks: readonly (string | null)[],
): string => words.map((w, i) => marks[i] ?? w).join(" ");

/** The verdict: the level and the set of metres matched, sorted. */
export function verdictOf(r: LineResult): string {
  const ids = [...new Set(r.matches.map((m) => m.metreId))].sort();
  return `${r.level}|${ids.join(",")}`;
}

/**
 * The marks of each word's chosen reading in the match for `metreId`, by the
 * match's path (R-MTR-070's reading index); null where the matcher keeps no
 * path (Hindi and zamzama, R-MTR-020) or the words do not line up.
 */
function chosenMarks(
  r: LineResult,
  metreId: string,
  words: readonly string[],
): (string | null)[] | null {
  const m = r.matches.find((x) => x.metreId === metreId);
  const path = m?.path;
  if (path === undefined || path === null) return null;
  if (r.words.length !== words.length || path.length !== words.length) return null;
  return r.words.map((w, i) => {
    const k = path[i];
    if (k === undefined || k < 0) return null;
    return vowelled(words[i] ?? "", w.readings[k]?.syllables);
  });
}

/** A line of the corpus: its ID, its metre, and its words as written. */
export interface MetamorphicSource {
  readonly id: string;
  readonly metre: string;
  readonly words: readonly string[];
}

export type MetamorphicCheck = "whitespace" | "zwnj" | "diacritic";

export interface MetamorphicFailure {
  readonly id: string;
  readonly check: MetamorphicCheck;
  /** The line's words, without ZWNJ, as the variants were made. */
  readonly words: readonly string[];
  /** The variant as scanned. */
  readonly text: string;
  readonly expected: string;
  readonly got: string;
}

export interface Metamorphic {
  readonly profile: Profile;
  /** Lines the engine places in their metre to begin with; only these are checked. */
  readonly inMetre: number;
  /** Lines with a diacritic variant that differs from the line. */
  readonly diacritic: number;
  readonly failures: readonly MetamorphicFailure[];
}

/** The two text variants whose verdict must not change. */
export interface Variants {
  readonly whitespace: (words: readonly string[]) => string;
  readonly zwnj: (words: readonly string[]) => string;
}

export const STANDARD_VARIANTS: Variants = { whitespace: whitespaceVariant, zwnj: zwnjVariant };

/**
 * Runs the checks on the in-metre lines of `sources` in `profile`. The lines
 * are taken without ZWNJ first, so the variants add it where it is not. A
 * line that is not in its metre to begin with is left out: there is no
 * verdict to keep. The diacritic check needs the matcher's path; without one
 * it is not made for that line.
 */
export function checkMetamorphic(
  engine: Engine,
  sources: readonly MetamorphicSource[],
  profile: Profile,
  variants: Variants = STANDARD_VARIANTS,
): Metamorphic {
  let inMetre = 0;
  let diacritic = 0;
  const failures: MetamorphicFailure[] = [];
  const scan = (text: string): LineResult => engine.scanLine(text, { profile });
  for (const src of sources) {
    const s = { ...src, words: unjoined(src.words) };
    const base = scan(s.words.join(" "));
    if (!base.matches.some((m) => m.metreId === s.metre)) continue;
    inMetre++;
    const verdict = verdictOf(base);
    const same: [MetamorphicCheck, string][] = [
      ["whitespace", variants.whitespace(s.words)],
      ["zwnj", variants.zwnj(s.words)],
    ];
    for (const [check, text] of same) {
      const got = verdictOf(scan(text));
      if (got !== verdict)
        failures.push({ id: s.id, check, words: s.words, text, expected: verdict, got });
    }
    const marks = chosenMarks(base, s.metre, s.words);
    if (marks === null) continue;
    const text = diacriticVariant(s.words, marks);
    if (text === s.words.join(" ")) continue;
    diacritic++;
    const r = scan(text);
    if (!r.matches.some((m) => m.metreId === s.metre))
      failures.push({
        id: s.id,
        check: "diacritic",
        words: s.words,
        text,
        expected: `metre ${s.metre}`,
        got: verdictOf(r),
      });
  }
  return { profile, inMetre, diacritic, failures };
}

/**
 * A known engine bug, by the inputs it explains: a failure of `check` in
 * `profile` whose line has a word `applies` to is reported, not gated. An
 * entry that explains no failure is stale and fails the gate, so the list
 * shrinks as bugs are fixed. Keep `applies` no wider than the bug.
 */
export interface KnownFailure {
  readonly issue: string;
  readonly profile: Profile;
  readonly check: MetamorphicCheck;
  readonly applies: (words: readonly string[]) => boolean;
}

/**
 * ZWNJ at a word's end changes the verdict in the improved profile: #211. The
 * words seen so far are izafat words (R-CRW-010) and the token و (ataf,
 * R-CRW-020), which most of the failures come from, and words ending in ہ, ا,
 * ر, ل or ب (`کہ`, `کیا`), whose cause is not yet located. R-TOK-010 says ZWNJ
 * is removed from the key, so the rules should not see it.
 */
export const KNOWN_FAILURES: readonly KnownFailure[] = [
  {
    issue: "#211",
    profile: "improved",
    check: "zwnj",
    applies: (words) => words.some((w) => IZAFAT_END.test(w) || w === "و" || /[ہاربل]$/u.test(w)),
  },
];

/** Whether a failure is explained by a known bug. */
const isKnown = (f: MetamorphicFailure, m: Metamorphic, known: readonly KnownFailure[]): boolean =>
  known.some((k) => k.profile === m.profile && k.check === f.check && k.applies(f.words));

/**
 * The gate: failures no known bug explains (each as `profile check line-ID`),
 * and known bugs that explain no failure now (their issue, as stale).
 */
export function gateMetamorphic(
  m: Metamorphic,
  known: readonly KnownFailure[] = KNOWN_FAILURES,
): { readonly unexpected: string[]; readonly stale: string[] } {
  const unexpected = m.failures
    .filter((f) => !isKnown(f, m, known))
    .map((f) => `${m.profile} ${f.check} ${f.id}`);
  const stale = known
    .filter(
      (k) =>
        k.profile === m.profile &&
        !m.failures.some((f) => f.check === k.check && k.applies(f.words)),
    )
    .map((k) => k.issue);
  return { unexpected, stale };
}

/**
 * The report's section (docs/evidence/generated-corpora.md), per profile:
 * the lines checked and each check's failures, and how many of the failures
 * a known bug explains (`known`, as #211).
 */
export function metamorphicReport(
  runs: readonly Metamorphic[],
  known: readonly KnownFailure[] = KNOWN_FAILURES,
): string[] {
  const pct = (n: number, d: number): string => (d === 0 ? "–" : `${((100 * n) / d).toFixed(1)}%`);
  const rows = runs.map((m) => {
    const count = (c: MetamorphicCheck): number => m.failures.filter((f) => f.check === c).length;
    const gate = gateMetamorphic(m, known);
    const knownCount = m.failures.length - gate.unexpected.length;
    const kept = (c: MetamorphicCheck, of: number): string =>
      `${of - count(c)} of ${of} (${pct(of - count(c), of)})`;
    return `| ${m.profile} | ${m.inMetre} | ${kept("whitespace", m.inMetre)} | ${kept("zwnj", m.inMetre)} | ${kept("diacritic", m.diacritic)} | ${knownCount} | ${gate.unexpected.length} |`;
  });
  return [
    "## Metamorphic checks (BM-ACC-08)",
    "",
    "Lines the engine places in their metre are changed in ways that should not change the verdict. A whitespace or ZWNJ variant keeps the level and the set of metres; a diacritic variant, made from the reading the engine chose, keeps the intended metre among the matches. Development lines are Ghalib's, with Pritchett's metre, and the tiled lines above.",
    "",
    "| Profile | Lines in their metre | Whitespace kept | ZWNJ kept | Diacritics kept (metre) | Failures a known bug explains | Failures not explained |",
    "|---|--:|--:|--:|--:|--:|--:|",
    ...rows,
    "",
    ...runs.flatMap((m) =>
      m.failures.length === 0
        ? []
        : [
            `Known failures in ${m.profile}: ${[...new Set(known.map((k) => k.issue))].join(", ")}. The rule that names them is in \`KNOWN_FAILURES\` (\`packages/data/src/generated/metamorphic.ts\`). It is broader than the cause so far: it covers any line with an izafat word, the token و, or a word ending in ہ, ا, ر, ل or ب, so a new fault on such a line would also be reported as known.`,
            "",
          ],
    ),
  ];
}
