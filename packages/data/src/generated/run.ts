// SPDX-License-Identifier: GPL-2.0-only
// Runs the generators of index.ts through an engine (WP-QA-03): the
// vocabulary is the engine's own reading of each word, so a tiled line that
// does not get its metre is a matcher or catalogue error, not a lexicon gap.

import type { Engine, Profile } from "@zihaf/engine";
import type { Metre } from "../catalogue/model.ts";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import { acceptedForms, corruptLine, formsOf, type Op, tile, type Word } from "./index.ts";

/**
 * Words the generators may use, in one profile: those the engine reads alone
 * with exactly one reading from the lexicon. Words that start with ا or آ
 * (alif-wasl, R-CRW), the word و (ataf), and words ending in an izafat mark
 * (ِ ۂ ئ ۓ, or hamza U+0654: R-CRW-010) are left out, since a neighbour could change their weights.
 */
export function vocabulary(engine: Engine, words: Iterable<string>, profile: Profile): Word[] {
  const out: Word[] = [];
  for (const w of [...new Set(words)].sort()) {
    if (!/^\p{L}[\p{L}\p{M}]*$/u.test(w) || /^[اآ]/u.test(w) || w === "و") continue;
    if (/(?:\u0650|\u0654|[\u06c2\u0626\u06d3])$/u.test(w)) continue;
    const r = engine.scanLine(w, { profile });
    const [word] = r.words;
    if (r.words.length !== 1 || word === undefined || word.readings.length !== 1) continue;
    const [reading] = word.readings;
    if (reading === undefined || !["lexicon", "exception"].includes(reading.source)) continue;
    out.push({ text: w, weights: reading.weights });
  }
  return out;
}

/**
 * The metres tiled. The improved profile matches every metre by its pattern;
 * the parity profile matches Hindi and zamzama metres with legacy's machines
 * and lengths, not the catalogue patterns (R-MTR-020), and those are checked
 * against the oracle instead (hindi-parity.test.ts).
 */
export const tiledMetres = (metres: readonly Metre[], profile: Profile): Metre[] =>
  profile === "improved"
    ? metres.filter((m) => m.supersededBy === null)
    : metres
        .filter((m) => m.legacyIndex !== null && (m.group === "regular" || m.group === "rubai"))
        .map((m) => (m.legacyPattern === null ? m : { ...m, pattern: m.legacyPattern }));

export interface TiledLine {
  readonly id: string;
  readonly metre: string;
  readonly form: string;
  readonly words: readonly Word[];
  readonly text: string;
  /** The engine's matches for the line, by metre ID. */
  readonly matched: readonly string[];
  /** Whether the intended metre is among them. */
  readonly ok: boolean;
}

export interface CorruptedLine {
  readonly id: string;
  /** The tiled line it was made from. */
  readonly from: string;
  readonly metre: string;
  readonly op: Op;
  readonly word: number;
  readonly text: string;
  readonly level: string;
  /** Whether the engine still lists the true metre: over-acceptance (BM-ACC-07). */
  readonly accepted: boolean;
}

export interface Generated {
  readonly profile: Profile;
  readonly vocabulary: number;
  readonly tiled: readonly TiledLine[];
  /** Forms no vocabulary word could tile, as `metre form`. */
  readonly untiled: readonly string[];
  readonly corrupted: readonly CorruptedLine[];
}

/**
 * `perForm` tiled lines for each form of each tiled metre, and one
 * corruption of each base-form line, scanned in `profile`. Seeds are
 * `<seed>-tiling` and `<seed>-corruption`, through SHA-256 (eval/stats.ts).
 */
export function generate(
  engine: Engine,
  vocab: readonly Word[],
  metres: readonly Metre[],
  profile: Profile,
  perForm: number,
  seed: string,
): Generated {
  const tileRng = mulberry32(seedOf(`${seed}-tiling`));
  const corruptRng = mulberry32(seedOf(`${seed}-corruption`));
  const tiled: TiledLine[] = [];
  const untiled: string[] = [];
  const corrupted: CorruptedLine[] = [];
  for (const m of tiledMetres(metres, profile)) {
    const forms = formsOf(m);
    // A corruption must fit none of the forms this profile accepts.
    const accepted = acceptedForms(m, profile);
    for (const f of forms)
      for (let k = 1; k <= perForm; k++) {
        const segs = tile(f.segments, vocab, tileRng);
        if (segs === null) {
          untiled.push(`${m.id} ${f.form}`);
          break;
        }
        const words = segs.flat();
        const text = words.map((w) => w.text).join(" ");
        const matched = engine.scanLine(text, { profile }).matches.map((x) => x.metreId);
        const id = `${m.id}:${f.form}:${k}`;
        tiled.push({
          id,
          metre: m.id,
          form: f.form,
          words,
          text,
          matched,
          ok: matched.includes(m.id),
        });
        if (f.form !== "base") continue;
        const c = corruptLine(words, accepted, vocab, corruptRng);
        if (c === null) continue;
        const ctext = c.words.map((w) => w.text).join(" ");
        const r = engine.scanLine(ctext, { profile });
        corrupted.push({
          id: `${id}:${c.op}`,
          from: id,
          metre: m.id,
          op: c.op,
          word: c.word,
          text: ctext,
          level: r.level,
          accepted: r.matches.some((x) => x.metreId === m.id),
        });
      }
  }
  return { profile, vocabulary: vocab.length, tiled, untiled, corrupted };
}

const pct = (n: number, d: number): string => (d === 0 ? "–" : `${((100 * n) / d).toFixed(1)}%`);

/** The evidence report (docs/evidence/generated-corpora.md) for both profiles. */
export function generatedReport(
  runs: readonly Generated[],
  o: { readonly seed: string; readonly perForm: number; readonly commit: string },
  islah: readonly string[] = [],
): string {
  const rows = runs.map((g) => {
    const ok = g.tiled.filter((t) => t.ok).length;
    const acc = g.corrupted.filter((c) => c.accepted).length;
    const fits = g.corrupted.filter((c) => c.level === "fits").length;
    return `| ${g.profile} | ${g.vocabulary} | ${ok} of ${g.tiled.length} (${pct(ok, g.tiled.length)}) | ${g.untiled.length} | ${acc} of ${g.corrupted.length} (${pct(acc, g.corrupted.length)}) | ${fits} (${pct(fits, g.corrupted.length)}) |`;
  });
  const misses = runs.flatMap((g) =>
    g.tiled
      .filter((t) => !t.ok)
      .map((t) => `| ${g.profile} | ${t.id} | ${t.text} | ${t.matched.join(", ") || "–"} |`),
  );
  const accepted = runs.flatMap((g) =>
    g.corrupted.filter((c) => c.accepted).map((c) => `| ${g.profile} | ${c.id} | ${c.text} |`),
  );
  const untiled = runs.flatMap((g) => g.untiled.map((u) => `| ${g.profile} | ${u} |`));
  return [
    "# Generated corpora",
    "",
    `Written by \`packages/data/scripts/generated-corpora.ts --report\` (WP-QA-03, architecture document §11 "Generated corpora") at ${o.commit}; do not edit by hand. Seed \`${o.seed}\`, ${o.perForm} tiled lines per form of each metre, one corruption of each base-form line. The parity profile tiles the regular and rubai metres only: it matches Hindi and zamzama metres with legacy's machines, which the oracle tests check (R-MTR-020).`,
    "",
    "- **Tiling:** words that the engine reads alone with one lexicon reading, taken from the development Ghalib text, tile a metre's pattern, or one of the variant forms its catalogue entry lists (R-MTR-002..004). The intended metre must be among the matches. A miss is a matcher or catalogue error.",
    "- **Metamorphic:** an in-metre line (tiled, or a development line in its poem's metre) with its words given extra or doubled spaces, a ZWNJ at the end of each word, or diacritics from the reading the engine chose, keeps its verdict (level and set of metres), or the intended metre among its matches for diacritics (R-TOK-010, R-NRM-040). Known bugs are listed in `KNOWN_FAILURES` (metamorphic.ts) with their issue.",
    "- **Corruption:** one word of a tiled line dropped, added or replaced by a word of other weights, so that the line fits no form of its metre that the profile accepts (parity: both extra shorts in every metre, R-MTR-002, R-MTR-003), by construction. The truth (metre, operation, word) is known without labels. Over-acceptance is the share for which the engine still lists the true metre (BM-ACC-07). Islah accuracy on this set (BM-ACC-05) is below.",
    "",
    "| Profile | Vocabulary | Tiled lines with their metre | Forms not tiled | Corruptions still in their metre | Corruptions given *fits* (any metre) |",
    "|---|--:|--:|--:|--:|--:|",
    ...rows,
    "",
    ...islah,
    "## Tiled lines without their metre",
    "",
    ...(misses.length === 0
      ? ["None."]
      : ["| Profile | Line | Text | Matches |", "|---|---|---|---|", ...misses]),
    "",
    "## Corruptions still in their metre",
    "",
    ...(accepted.length === 0
      ? ["None."]
      : ["| Profile | Line | Text |", "|---|---|---|", ...accepted]),
    "",
    "## Forms not tiled",
    "",
    ...(untiled.length === 0
      ? ["None."]
      : ["| Profile | Metre and form |", "|---|---|", ...untiled]),
    "",
  ].join("\n");
}
