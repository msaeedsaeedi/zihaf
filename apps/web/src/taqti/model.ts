// SPDX-License-Identifier: GPL-2.0-only
// The taqti view's logic, apart from rendering (WP-WEB-03, §8 "Web app
// views"): which lines are scanned, which readings the user fixed, and the
// grid of words over syllable cells with their feet. Pure, so the tests
// check it against engine results without a browser.
import type {
  Candidate,
  FreeLine,
  LineResult,
  MetreEntry,
  MetreMatchResult,
  MissingZerLine,
  PoemFixedReading,
  PoemResult,
  WordAnalysis,
} from "@zihaf/engine";
import { lineLetters } from "./letters.ts";

/** A line of the editor that is scanned: its place in the editor and its text. */
export interface PoemLine {
  readonly at: number;
  readonly text: string;
}

/** The editor's lines that hold text; blank lines separate stanzas and are not scanned. */
export function poemLines(lines: readonly string[]): PoemLine[] {
  return lines.flatMap((text, at) => (text.trim() === "" ? [] : [{ at, text }]));
}

/**
 * Readings the user chose (FR-TAQ-06), kept by the line's text: an edited line
 * is without its choices, because word indices may no longer mean the same
 * words, and has them again when Undo brings the text back. Other lines keep
 * theirs, wherever they move.
 */
export type Fixes = ReadonlyMap<string, ReadonlyMap<number, number>>;

export function setFix(fixes: Fixes, text: string, word: number, reading: number | null): Fixes {
  const next = new Map(fixes);
  const line = new Map(fixes.get(text));
  if (reading === null) line.delete(word);
  else line.set(word, reading);
  if (line.size === 0) next.delete(text);
  else next.set(text, line);
  return next;
}

/** The scan input's fixed readings for these lines (`line` indexes `lines`). */
export function fixedFor(lines: readonly PoemLine[], fixes: Fixes): PoemFixedReading[] {
  return lines.flatMap((l, line) =>
    [...(fixes.get(l.text) ?? [])].map(([word, reading]) => ({ line, word, reading })),
  );
}

/**
 * What a line's result depends on besides the engine: its text, the pin
 * and its own fixed readings. A result is shown only under the key it was
 * scanned with, so a pin or a choice never leaves an old result on screen.
 */
export function resultKey(text: string, pin: string | null, fixes: Fixes): string {
  const own = [...(fixes.get(text) ?? [])].sort(([a], [b]) => a - b);
  return JSON.stringify([text, pin, own]);
}

/**
 * The pin after a metre page's link (WP-WEB-05): the linked metre when the
 * catalogue has it; otherwise the pin the user had, untouched.
 */
export const pinAfterLink = (
  linked: string,
  current: string | null,
  known: ReadonlySet<string> | ReadonlyMap<string, unknown>,
): string | null => (known.has(linked) ? linked : current);

export type Weight = "=" | "-";

/** One syllable cell: its weight in the metre and whether the word left it open. */
export interface Cell {
  /** Index into the match's weights. */
  readonly at: number;
  /** As the metre reads it; null where nothing says (Hindi and zamzama, #133). */
  readonly weight: Weight | null;
  /** The word's weight here was flexible (`x`): the metre decided it. */
  readonly flexible: boolean;
  /** Index into the grid's feet, or -1. */
  readonly foot: number;
  /** The syllable's letters (R-WGT-090), as the joining rules leave them; null where not known. */
  readonly letters: string | null;
  /** A cross-word rule changed this syllable: two words meet in it. */
  readonly joined: boolean;
  /** The letters are shared out by rule, not the lexicon's split (R-WGT-091); the view says so. */
  readonly byRule: boolean;
  /**
   * What breaks the line here (R-ISL-010): a wrong weight, a syllable the
   * metre needs and the line lacks (an empty cell), or one too many.
   */
  readonly edit: Edit | null;
  /** The weight the metre needs, at a `sub` or an `ins`. */
  readonly needs: Weight | null;
}

export type Edit = Candidate["deviations"][number]["operation"];

export interface GridWord {
  readonly word: number;
  readonly surface: string;
  readonly cells: readonly Cell[];
  /** Rules behind this word's weights in the match, cross-word rules included (R-MTR-070). */
  readonly rules: readonly string[];
  /** The reading the match used, and how many the word has. */
  readonly reading: number;
  readonly readings: number;
  /** Its weights are guessed from its letters (FR-TAQ-07, R-G2P-001). */
  readonly guessed: boolean;
}

export interface GridFoot {
  /** The line breaks this foot: the rest of it is on the line before or after (R-POEM-030). */
  readonly broken: boolean;
  readonly nameUr: string;
  readonly nameEn: string;
  readonly first: number;
  readonly last: number;
}

export interface Grid {
  readonly words: readonly GridWord[];
  readonly feet: readonly GridFoot[];
}

/**
 * How the metre reads each of the match's weights. A flexible `x` takes the
 * weight of its place in the foot over it; an extra short past the foot's
 * pattern (R-MTR-002, R-MTR-003) is short. Without feet (Hindi, zamzama:
 * #133) only fixed weights are known.
 */
export function metreWeights(
  match: MetreMatchResult,
  metre: MetreEntry | undefined,
): (Weight | null)[] {
  const ws = Array.from(match.weights ?? "");
  const out: (Weight | null)[] = ws.map((w) => (w === "=" || w === "-" ? w : null));
  if (!match.feet || !metre) return out;
  const patterns = metre.pattern.split(/[/+]/);
  match.feet.forEach((f, i) => {
    const marks = patterns[i]?.match(/\(=\)|[=-]/g) ?? [];
    for (let at = f.first; at <= f.last; at++) {
      const mark = marks[at - f.first];
      if (out[at] === null) out[at] = mark === undefined ? "-" : mark === "-" ? "-" : "=";
    }
  });
  return out;
}

/** Words over syllable cells, with feet as bands (§8 "Taqti grid"). */
export function grid(
  line: LineResult,
  match: MetreMatchResult,
  metre: MetreEntry | undefined,
): Grid | null {
  return lay(line, match, metreWeights(match, metre));
}

/** The grid of a line of free verse, whose result says how its feet read each weight (R-POEM-030). */
export const freeGrid = (line: LineResult, free: FreeLine): Grid | null =>
  lay(
    line,
    free,
    Array.from(free.read, (w) => (w === "=" ? "=" : "-")),
    (f) => (f === 0 && free.startsInFoot) || (f === free.feet.length - 1 && free.endsInFoot),
  );

const footOf = (feet: MetreMatchResult["feet"], at: number): number =>
  feet?.findIndex((f) => at >= f.first && at <= f.last) ?? -1;

function lay(
  line: LineResult,
  match: Pick<MetreMatchResult, "path" | "weights" | "spans" | "feet">,
  read: readonly (Weight | null)[],
  broken: (foot: number) => boolean = () => false,
): Grid | null {
  if (!match.spans || !match.weights || !match.path) return null;
  const letters = lineLetters(line, match);
  const words = line.words.map((w: WordAnalysis, word): GridWord => {
    const span = match.spans?.[word] ?? { start: 0, end: 0, rules: [] };
    const cells: Cell[] = [];
    const shown = letters[word] ?? [];
    for (let at = span.start; at < span.end; at++)
      cells.push({
        at,
        weight: read[at] ?? null,
        flexible: match.weights?.[at] === "x",
        foot: footOf(match.feet, at),
        letters: shown[at - span.start]?.letters ?? null,
        joined: shown[at - span.start]?.joined ?? false,
        byRule: shown[at - span.start]?.byRule ?? false,
        edit: null,
        needs: null,
      });
    return {
      word,
      surface: w.surface,
      cells,
      rules: span.rules,
      reading: match.path?.[word] ?? -1,
      readings: w.readings.length,
      guessed: w.confidence === "model",
    };
  });
  const feet = (match.feet ?? []).map((f, i) => ({
    broken: broken(i),
    nameUr: f.nameUr,
    nameEn: f.nameEn,
    first: f.first,
    last: f.last,
  }));
  return { words, feet };
}

/**
 * The grid of a line that breaks its metre (FR-ISL-02): the line as its
 * cheapest fix reads it, each break in its place. Columns are the
 * alignment's, so a missing syllable has an empty one.
 */
export function brokenGrid(line: LineResult, c: Candidate): Grid | null {
  const own = lay(
    line,
    { ...c, feet: null },
    Array.from(c.weights, () => null),
  );
  if (!own) return null;
  const cellAt = new Map(own.words.flatMap((w) => w.cells.map((x) => [x.at, x] as const)));
  const wordAt = new Map(own.words.flatMap((w) => w.cells.map((x) => [x.at, w.word] as const)));
  const cells = own.words.map((): Cell[] => []);
  /** The column of each of the metre's syllables. */
  const columns: number[] = [];
  let at = 0;
  let edit = 0;
  c.alignment.forEach((op, column) => {
    const need = op === "del" ? null : (c.read[columns.length] as Weight);
    const deviation = op === "match" ? undefined : c.deviations[edit++];
    if (op !== "del") columns.push(column);
    const common = {
      at: column,
      foot: op === "del" ? -1 : footOf(c.feet, columns.length - 1),
      edit: op === "match" ? null : op,
      needs: op === "match" ? null : need,
    };
    if (op === "ins") {
      cells[deviation?.word ?? -1]?.push({
        ...common,
        weight: null,
        flexible: false,
        letters: null,
        joined: false,
        byRule: false,
      });
      return;
    }
    const cell = cellAt.get(at);
    const has = c.weights[at];
    if (cell)
      cells[wordAt.get(at) ?? -1]?.push({
        ...cell,
        ...common,
        weight: op === "match" ? need : has === "x" ? null : (has as Weight),
      });
    at++;
  });
  // A column no word holds would leave a hole: the diagnosis is not this line's.
  if (cells.flat().length !== c.alignment.length) return null;
  return {
    words: own.words.map((w, i) => ({ ...w, cells: cells[i] ?? [] })),
    feet: (c.feet ?? []).map((f) => ({
      broken: false,
      nameUr: f.nameUr,
      nameEn: f.nameEn,
      first: columns[f.first] ?? 0,
      last: columns[f.last] ?? 0,
    })),
  };
}

/**
 * The words with their own weights and no metre, for a line nothing else
 * is known of: its readings can still be seen and chosen. Each word is in the
 * user's reading, or else its first.
 */
export function plainGrid(
  line: LineResult,
  chosen: ReadonlyMap<number, number> | undefined,
): Grid | null {
  const path = line.words.map((w, i) => (w.readings.length === 0 ? -1 : (chosen?.get(i) ?? 0)));
  let weights = "";
  const spans = line.words.map((w, i) => {
    const r = w.readings[path[i] ?? -1];
    const start = weights.length;
    weights += r?.weights ?? "";
    return { start, end: weights.length, rules: [...(r?.rules ?? [])] };
  });
  if (weights === "") return null;
  return lay(
    line,
    { path, weights, spans, feet: null },
    Array.from(weights, (w) => (w === "x" ? null : (w as Weight))),
  );
}

/** One place where a line breaks, for a sentence about it. */
export interface Break {
  readonly word: string;
  readonly edit: Edit;
  readonly needs: Weight | null;
  /** How many syllables of the word break so. */
  readonly times: number;
}
export function breaks(line: LineResult, c: Candidate): Break[] {
  const same = Map.groupBy(c.deviations, (d) => `${d.word} ${d.operation} ${d.expected}`);
  return [...same.values()].flatMap((ds) =>
    ds.slice(0, 1).map((d) => ({
      word: line.words[d.word]?.surface ?? "",
      edit: d.operation,
      needs: d.expected,
      times: ds.length,
    })),
  );
}

/**
 * The words that may be at fault, the first fix's and then the ties'
 * (R-ISL-030), each fix one entry: nothing in the weights says which.
 */
export const suspects = (line: LineResult, c: Candidate): string[] => [
  ...new Set(
    [c.deviations, ...c.ties].map((fix) =>
      [...new Set(fix.map((p) => p.word))].map((w) => line.words[w]?.surface ?? "").join(" + "),
    ),
  ),
];

/** The verse as edited: its lines, and an ID for each that it keeps as others come and go. */
export interface Doc {
  readonly lines: readonly string[];
  readonly ids: readonly number[];
}

/**
 * `lines` after an edit, with the IDs of `doc`: lines unchanged at the start
 * and the end keep theirs, the edited ones between keep theirs in order, and
 * lines added get new ones. So what the user opened on a line stays open as
 * the line, or one above it, is edited.
 */
export function editDoc(doc: Doc, lines: readonly string[]): Doc {
  const now = lines.length === 0 ? [""] : lines;
  const [was, n] = [doc.lines.length, now.length];
  let head = 0;
  while (head < Math.min(was, n) && doc.lines[head] === now[head]) head++;
  let tail = 0;
  while (tail < Math.min(was, n) - head && doc.lines[was - 1 - tail] === now[n - 1 - tail]) tail++;
  let next = Math.max(-1, ...doc.ids) + 1;
  return {
    lines: now,
    ids: now.map((_, i) => {
      const from = i >= n - tail ? was - (n - i) : i < was - tail ? i : -1;
      return doc.ids[from] ?? next++;
    }),
  };
}

/**
 * An empty verse in place of `doc`. Its line is a new row, so a taqti opened
 * on the old verse is not open on the next one, and is again after Undo.
 */
export const clearDoc = (doc: Doc): Doc => editDoc({ lines: [], ids: doc.ids }, [""]);

/** What Undo goes back to: `doc` and when it was left. */
export interface Past {
  readonly doc: Doc;
  readonly at: number;
}
const MAX_PAST = 200;
/** Keystrokes closer than this are undone together. */
export const UNDO_PAUSE_MS = 800;

/**
 * The undo history once `before` has become `after` at time `at`. Typing in
 * one line without a pause is one step; adding, removing or clearing lines
 * is always a step of its own.
 */
export function remember(past: readonly Past[], before: Doc, after: Doc, at: number): Past[] {
  const changed = after.lines.flatMap((l, i) => (l === before.lines[i] ? [] : [i]));
  if (changed.length === 0 && after.lines.length === before.lines.length) return [...past];
  const last = past.at(-1);
  const typing =
    last !== undefined &&
    at - last.at < UNDO_PAUSE_MS &&
    changed.length === 1 &&
    [last.doc, after].every((d) => d.lines.length === before.lines.length) &&
    last.doc.lines.every((l, i) => i === changed[0] || l === before.lines[i]);
  return typing
    ? [...past.slice(0, -1), { doc: last.doc, at }]
    : [...past, { doc: before, at }].slice(-MAX_PAST);
}

export type Notation = "marks" | "digits";

/** A weight as the notation switch shows it (§8): `=`/`-` or 2/1. */
export function showWeight(w: Weight | null, notation: Notation): string {
  if (w === null) return notation === "marks" ? "x" : "·";
  if (notation === "digits") return w === "=" ? "2" : "1";
  return w;
}

/** A reading's weights in the notation; `x` (flexible) stays as it is in marks. */
export function showWeights(weights: string, notation: Notation): string {
  if (notation === "marks") return weights;
  return Array.from(weights, (c) => (c === "=" ? "2" : c === "-" ? "1" : "x")).join(" ");
}

/**
 * One match per metre name, the best first. The catalogue keeps some
 * metres as two entries under one name (a first foot of either shape, as
 * khafif's `=-==` and `--==`); the view names each once and shows the
 * entry that matched best.
 */
export function distinctMatches<T extends { readonly metreId: string }>(
  matches: readonly T[],
  nameOf: (id: string) => string,
): T[] {
  const seen = new Set<string>();
  return matches.filter((m) => {
    const name = nameOf(m.metreId);
    return !seen.has(name) && seen.add(name);
  });
}

/** The words of a line the lexicon does not have, as written, each once (FR-TAQ-07). */
export const guessedWords = (line: LineResult): string[] => [
  ...new Set(line.words.filter((w) => w.confidence === "model").map((w) => w.surface)),
];

/** What a poem's result depends on: its lines in order, the pin and the choices. */
export const poemKey = (lines: readonly PoemLine[], pin: string | null, fixes: Fixes): string =>
  JSON.stringify(lines.map((l) => resultKey(l.text, pin, fixes)));

/**
 * A line's matches with those in the poem's family first (R-POEM-010), each
 * part in the engine's order: a line that fits several metres is read in the
 * one its poem is in.
 */
export function poemFirst(
  matches: readonly MetreMatchResult[],
  family: string | null,
): MetreMatchResult[] {
  return [
    ...matches.filter((m) => m.family === family),
    ...matches.filter((m) => m.family !== family),
  ];
}

/** What the view says of the poem as a whole (§8 "where it breaks"). */
export interface PoemSummary {
  /** The poem's metre; null without one, and with a pin, which the view names already. */
  readonly metreId: string | null;
  /** Free verse: the foot its lines repeat (R-POEM-030). */
  readonly foot: { readonly nameUr: string; readonly nameEn: string } | null;
  /** Another metre fits nearly as well. */
  readonly close: boolean;
  /**
   * Three lines or more were checked and most of them share no metre.
   */
  readonly none: boolean;
  /**
   * The only two lines checked both fit, but no metre in common: a sher in
   * two metres. A half-typed second line often fits some metre too, so the
   * view waits for a pause before it says this.
   */
  readonly apart: boolean;
  /** The metres those two lines are in, to hold both to either. */
  readonly apartIn: readonly string[];
  /** Every line fits, in the poem's metre or foot. */
  readonly allFit: boolean;
  /** The first line off the poem's metre or foot, or without one the first that fits none; -1 for no such line. */
  readonly breakAt: number;
  /**
   * No metre as typed, but one that most lines would share with the izafat
   * marks they lack (R-ISL-050): how many lines would be in it, of those checked.
   */
  readonly withZers: {
    readonly metreId: string;
    readonly lines: number;
    readonly of: number;
  } | null;
}

/** The summary of a scanned poem, or null when there is nothing to say. */
export function summarise(poem: PoemResult, pinned: boolean): PoemSummary | null {
  const { dominant, free, outliers, lines, missingZer } = poem;
  const settled = dominant !== null || free !== null;
  const checked = lines.filter((l) => l.level !== "notChecked");
  const apart =
    !settled && checked.length === 2 && checked.every((l) => l.level === "fits") && !pinned;
  const s: PoemSummary = {
    metreId: pinned ? null : (dominant?.metreId ?? null),
    foot: free && { nameUr: free.nameUr, nameEn: free.nameEn },
    close: !pinned && dominant?.margin === "close",
    none: !settled && checked.length > 2,
    apart,
    apartIn: apart ? checked.flatMap((l) => l.matches[0]?.metreId ?? []) : [],
    allFit:
      settled &&
      outliers.length === 0 &&
      lines.every((l, i) => (free ? free.lines[i]?.level : l.level) === "fits"),
    breakAt: settled ? (outliers[0] ?? -1) : lines.findIndex((l) => l.level === "noFit"),
    withZers:
      settled || !missingZer
        ? null
        : {
            metreId: missingZer.metreId,
            lines: lines.filter(
              (l, i) =>
                missingZer.lines[i] || l.matches.some((m) => m.family === missingZer.family),
            ).length,
            of: checked.length,
          },
  };
  return s.metreId !== null ||
    s.foot !== null ||
    s.close ||
    s.none ||
    s.apart ||
    s.allFit ||
    s.breakAt >= 0
    ? s
    : null;
}

/** A scan of the whole poem, as the view keeps it. */
export interface PoemScan {
  /** The poem it is of (poemKey). */
  readonly key: string;
  readonly result: PoemResult;
  /** The lines it is of. */
  readonly lines: readonly PoemLine[];
}

/** `result` of scanning `lines`, kept with what it is of. */
export const poemScan = (
  lines: readonly PoemLine[],
  pin: string | null,
  fixes: Fixes,
  result: PoemResult,
): PoemScan => ({
  key: poemKey(lines, pin, fixes),
  result,
  lines,
});

/**
 * What the poem says of the line `text` at `at`: whether it is off the
 * poem's metre or foot, its reading as free verse, and the izafat marks it
 * may lack (R-ISL-050). While a newer scan is
 * on its way a moved line is found by its text. The same text can stand
 * twice in free verse and fit only once, as a foot may run on from the line
 * before, so the place comes first.
 */
export function lineInPoem(
  scan: PoemScan | null,
  at: number,
  text: string,
): {
  readonly off: boolean;
  readonly free: FreeLine | null;
  readonly zer: MissingZerLine | null;
} {
  if (!scan) return { off: false, free: null, zer: null };
  const same = (l: PoemLine): boolean => l.text === text;
  const here = scan.lines.findIndex((l) => l.at === at && same(l));
  const i = here >= 0 ? here : scan.lines.findIndex(same);
  return {
    off: scan.result.outliers.includes(i),
    free: scan.result.free?.lines[i] ?? null,
    zer: scan.result.missingZer?.lines[i] ?? null,
  };
}

/** The words a line may lack a mark on, each with the word it joins: حبِ وطن (R-ISL-050). */
export const zerPhrases = (line: LineResult, zer: MissingZerLine): string[] => {
  const spelling = new Map(zer.words.map((w) => [w.word, w.spelling]));
  const out: string[] = [];
  for (const { word } of zer.words) {
    // شوقِ دلِ عاشق is one phrase, not two.
    if (spelling.has(word - 1)) continue;
    const parts: string[] = [];
    let at = word;
    for (; spelling.has(at); at++) parts.push(spelling.get(at) ?? "");
    out.push([...parts, line.words[at]?.surface ?? ""].join(" "));
  }
  return out;
};

/** The summary for the poem on screen: none for one line, or while `scan` is of another poem. */
export const summaryOf = (
  scan: PoemScan | null,
  lines: readonly PoemLine[],
  pin: string | null,
  fixes: Fixes,
): PoemSummary | null =>
  scan !== null && lines.length > 1 && scan.key === poemKey(lines, pin, fixes)
    ? summarise(scan.result, pin !== null)
    : null;

/**
 * Diacritics the bar offers (§8): marks that choose a reading. Izafat is
 * typed as a zer on the word's last letter, or a hamza above on ہ and ی.
 */
export const DIACRITICS = [
  { mark: "ِ", key: "zer" },
  { mark: "َ", key: "zabar" },
  { mark: "ُ", key: "pesh" },
  { mark: "ْ", key: "jazm" },
  { mark: "ّ", key: "tashdid" },
  { mark: "ٰ", key: "khariZabar" },
  { mark: "ٔ", key: "hamza" },
] as const;

/** Text with `mark` put at the caret (replacing a selection), and the caret after it. */
export function insertMark(
  text: string,
  start: number,
  end: number,
  mark: string,
): { text: string; caret: number } {
  return { text: text.slice(0, start) + mark + text.slice(end), caret: start + mark.length };
}
