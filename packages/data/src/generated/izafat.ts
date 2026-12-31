// SPDX-License-Identifier: GPL-2.0-only
// Izafat with no mark typed (R-CRW-012) measured on Ghalib's development
// ghazals with their typed marks taken off, as most typed and web text has
// them, and what the rule lets in: broken lines, and metres for lines that share none.

import type { Engine, EngineConfig } from "@zihaf/engine";
import { mulberry32 } from "../corpus/broken.ts";
import { seedOf } from "../eval/stats.ts";
import type { LineInPoem } from "./islah.ts";

/** The word without its izafat mark, or null if it has none; punctuation after it stays. */
export function unmark(word: string): string | null {
  const [, body = "", after = ""] = /^(.*?)([^\p{L}\p{M}]*)$/su.exec(word) ?? [];
  // A shadda on the same letter (محبِّ) goes too: who types no zer types none.
  const typed = /^(.+)[\u0650\u0654]\u0651?$/su.exec(body);
  if (typed) return typed[1] + after;
  if (body.length > 1 && body.endsWith("ۂ")) return `${body.slice(0, -1)}ہ${after}`;
  if (body.length > 1 && body.endsWith("ئ")) return `${body.slice(0, -1)}ی${after}`;
  return null;
}

/** A line with the izafat marks of all words but the last taken off, and where those words start in it. */
export function unmarkLine(text: string): { readonly text: string; readonly starts: number[] } {
  const parts = text.split(/(\s+)/u);
  const last = parts.findLastIndex((p) => /\p{L}/u.test(p));
  const starts: number[] = [];
  let out = "";
  parts.forEach((p, i) => {
    const bare = i < last ? unmark(p) : null;
    if (bare !== null) starts.push(out.length + p.search(/\p{L}/u));
    out += bare ?? p;
  });
  return { text: out, starts };
}

export interface LabelledPoem {
  readonly lines: readonly string[];
  /** The family of its labelled metre (ADR-033). */
  readonly family: string;
}

/** Lines whose first match, and poems whose metre, is of the labelled family. */
interface InMetre {
  readonly lines: number;
  readonly poems: number;
  /** Poems given a metre of another family. */
  readonly wrong: number;
}

export interface IzafatScore {
  readonly lines: number;
  readonly poems: number;
  /** As typed and with the marks off, each without the rule and with it. */
  readonly typed: readonly [InMetre, InMetre];
  readonly bare: readonly [InMetre, InMetre];
  /** Izafats supplied in the labelled metre with the marks off, and those where a mark had been. */
  readonly supplied: number;
  readonly marked: number;
  /** Broken lines, marks as typed, and those still in their true metre's family, without the rule and with it. */
  readonly broken: number;
  readonly kept: readonly [number, number];
  /** Groups of lines of different poems that are given one metre: marks typed and no rule, and marks off with the rule. */
  readonly mixed: readonly {
    readonly size: number;
    readonly groups: number;
    readonly typed: number;
    readonly bare: number;
  }[];
}

const MIXED_SIZES = [2, 4, 8] as const;
const MIXED_GROUPS = 400;
const RULE = { profile: "improved" } satisfies Partial<EngineConfig>;
const NO_RULE = { ...RULE, impliedIzafat: false } satisfies Partial<EngineConfig>;

export function scoreIzafat(
  engine: Engine,
  poems: readonly LabelledPoem[],
  broken: readonly LineInPoem[],
  familyOf: (metre: string) => string | undefined,
  seed: string,
): IzafatScore {
  const bare = poems.map((p) => ({ family: p.family, lines: p.lines.map(unmarkLine) }));
  const asBare = bare.map((p) => ({ family: p.family, lines: p.lines.map((l) => l.text) }));
  const inMetre = (ps: readonly LabelledPoem[], config: Partial<EngineConfig>): InMetre => {
    const s = { lines: 0, poems: 0, wrong: 0 };
    for (const p of ps) {
      const r = engine.scanPoem(p.lines, config);
      s.lines += r.lines.filter((l) => l.matches[0]?.family === p.family).length;
      if (r.dominant?.family === p.family) s.poems++;
      else if (r.dominant) s.wrong++;
    }
    return s;
  };
  let supplied = 0;
  let marked = 0;
  for (const { family, lines } of bare)
    for (const { text, starts } of lines) {
      const r = engine.scanLine(text, RULE);
      const m = r.matches.find((x) => x.family === family);
      for (const { word } of m?.impliedIzafat?.words ?? []) {
        supplied++;
        if (starts.includes(r.words[word]?.span.start ?? -1)) marked++;
      }
    }
  const kept = (config: Partial<EngineConfig>): number =>
    broken.filter(({ line }) =>
      engine.scanLine(line.text, config).matches.some((m) => m.family === familyOf(line.metre)),
    ).length;
  const rng = mulberry32(seedOf(`${seed}-izafat`));
  const all = poems.flatMap((p) => p.lines);
  const mixed = MIXED_SIZES.map((size) => {
    const s = { size, groups: MIXED_GROUPS, typed: 0, bare: 0 };
    for (let g = 0; g < MIXED_GROUPS; g++) {
      const lines = Array.from({ length: size }, () => all[Math.floor(rng() * all.length)] ?? "");
      if (engine.scanPoem(lines, NO_RULE).dominant) s.typed++;
      if (
        engine.scanPoem(
          lines.map((l) => unmarkLine(l).text),
          RULE,
        ).dominant
      )
        s.bare++;
    }
    return s;
  });
  return {
    lines: all.length,
    poems: poems.length,
    typed: [inMetre(poems, NO_RULE), inMetre(poems, RULE)],
    bare: [inMetre(asBare, NO_RULE), inMetre(asBare, RULE)],
    supplied,
    marked,
    broken: broken.length,
    kept: [kept(NO_RULE), kept(RULE)],
    mixed,
  };
}

/** The section on izafat not typed of docs/evidence/generated-corpora.md. */
export function izafatReport(s: IzafatScore): string[] {
  const of = (n: number, d: number): string =>
    d === 0 ? "–" : `${n} of ${d} (${((100 * n) / d).toFixed(1)}%)`;
  const row = (what: string, [a, b]: readonly [number, number], d: number): string =>
    `| ${what} | ${of(a, d)} | ${of(b, d)} |`;
  const both = (
    [a, b]: readonly [InMetre, InMetre],
    k: keyof InMetre,
  ): readonly [number, number] => [a[k], b[k]];
  return [
    "## Izafat with no mark typed (R-CRW-012)",
    "",
    `Ghalib's ${s.poems} labelled development ghazals, as typed and with every typed izafat mark taken off, as most typed and web text is written. Read as on the site, with the guesser for words the lexicon lacks. *Right* is by the labelled metre's family. The rule was tried and its word lists were checked on these lines, so this is not a held-out result.`,
    "",
    "| Case | Without the rule | With it |",
    "|---|--:|--:|",
    row("Marks off: a line's first metre is right", both(s.bare, "lines"), s.lines),
    row("Marks off: a ghazal's metre is right", both(s.bare, "poems"), s.poems),
    row("Marks off: a ghazal is given a wrong metre", both(s.bare, "wrong"), s.poems),
    row("As typed: a line's first metre is right", both(s.typed, "lines"), s.lines),
    row("As typed: a ghazal's metre is right", both(s.typed, "poems"), s.poems),
    row("A line with a broken word, marks as typed, still in its metre", s.kept, s.broken),
    "",
    `Of the ${s.supplied} izafats supplied in the right metre with the marks off, ${of(s.marked, s.supplied)} stand where a mark had been. Some of the others are izafats the text does not mark.`,
    "",
    "The rule could give one metre to lines that share none. " +
      s.mixed
        .map(
          (m) =>
            `Of ${m.groups} groups of ${m.size} lines from different places, ${m.bare} are given a metre with the marks off and the rule on, and ${m.typed} with the marks typed and no rule.`,
        )
        .join(" "),
    "",
  ];
}
