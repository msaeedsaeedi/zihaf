// SPDX-License-Identifier: GPL-2.0-only
// What the taqti view shows of a poem, from the engine's results (#142, §8
// "Web app views"): the bahr over the misra, cell for cell, one verdict, and
// everything else behind "More". Pure, so the tests check it against the
// engine without a browser. No prosody is decided here: the engine says what
// fits and what breaks, and this lays it out.
import type {
  IslahResult,
  LineResult,
  Message,
  MetreEntry,
  MetreMatchResult,
  PoemResult,
} from "@zihaf/engine";
import {
  type Break,
  breaks,
  brokenGrid,
  type Cell,
  distinctMatches,
  type Edit,
  freeGrid,
  type Grid,
  grid,
  type GridWord,
  guessedWords,
  plainGrid,
  poemFirst,
  type Weight,
  zerPhrases,
} from "./model.ts";
import { familyOf } from "./metre-search.ts";
import { OWN } from "./own.ts";

/** What the engine's catalogue says of the metres, with the names of their feet. */
export interface Catalogue {
  readonly metres: ReadonlyMap<string, MetreEntry>;
  /** Each metre's feet, by its ID. */
  readonly feet: Readonly<Record<string, readonly string[]>>;
  /** Each foot's names, Urdu and English. */
  readonly names: Readonly<Record<string, readonly [string, string]>>;
  /** The families of more than one metre. */
  readonly families: readonly (readonly string[])[];
  /** Other names, of the metres that have them. */
  readonly aliases: Readonly<Record<string, readonly string[]>>;
  /** The basic forms: no zihaf changes them. */
  readonly salim: readonly string[];
  /** The metres of families whose forms a published rule lets one poem mix. */
  readonly mixing: readonly string[];
}

export interface FootName {
  readonly ur: string;
  readonly en: string;
}

/** One column: what the bahr needs here, and what the misra has. */
export interface Col {
  readonly need: Weight | null;
  /** `x` where the word leaves it open and nothing settles it; null for a sound not there. */
  readonly has: Weight | "x" | null;
  readonly edit: Edit | null;
  /** Index of the word; -1 for a place no word has reached yet. */
  readonly word: number;
  readonly letters: string | null;
  readonly joined?: boolean;
  readonly foot: number;
}
export interface Taqti {
  readonly cols: readonly Col[];
  readonly feet: readonly FootName[];
  readonly words: readonly GridWord[];
}

/** A metre as places to fill: null for one whose feet the engine does not lay out (#133). */
export interface Bahr {
  readonly weights: readonly Weight[];
  /** The foot of each weight. */
  readonly foot: readonly number[];
  readonly feet: readonly FootName[];
}
export function bahrOf(metreId: string | null, cat: Catalogue): Bahr | null {
  const m = metreId === null ? undefined : cat.metres.get(metreId);
  if (!m || m.group === "hindi" || m.group === "zamzama") return null;
  const weights: Weight[] = [];
  const foot: number[] = [];
  const patterns = m.pattern.split(/[/+]+/);
  patterns.forEach((p, i) => {
    for (const mark of p.match(/\(=\)|[=-]/g) ?? []) {
      weights.push(mark === "-" ? "-" : "=");
      foot.push(i);
    }
  });
  return { weights, foot, feet: patterns.map((_, i) => footName(cat, m.id, i)) };
}
function footName(cat: Catalogue, metre: string, i: number): FootName {
  const [ur = "", en = ""] = cat.names[cat.feet[metre]?.[i] ?? ""] ?? [];
  return { ur, en };
}

const colOf = (w: GridWord, c: Cell, foot: number): Col => ({
  need: c.edit ? c.needs : c.weight,
  has: c.edit === "ins" ? null : (c.weight ?? "x"),
  edit: c.edit,
  word: w.word,
  letters: c.letters ?? (w.cells.length === 1 && c.edit !== "ins" ? w.surface : null),
  joined: c.joined,
  foot,
});

/** A grid of the engine's as columns; without `needs`, the words' own weights alone. */
function laid(g: Grid, needs: boolean): Taqti {
  const cells = g.words.flatMap((w) => w.cells.map((c) => [w, c] as const));
  let foot = 0;
  const cols = cells
    .toSorted(([, a], [, b]) => a.at - b.at)
    .map(([w, c]) => {
      // An extra syllable between two feet is shown with the one before it.
      if (c.foot >= 0) foot = c.foot;
      const col = colOf(w, c, foot);
      return needs ? col : { ...col, need: null };
    });
  return { cols, feet: g.feet.map((f) => ({ ur: f.nameUr, en: f.nameEn })), words: g.words };
}

/**
 * A misra still being written, from the start of the bahr: its finished words
 * with their own weights, then the places left. Nothing is claimed of it: a
 * word's weight here is its first reading's, and a difference from the bahr is
 * not marked. Reading an unfinished misra against the bahr is the engine's
 * work, and it cannot yet (#142, step 4a).
 */
export function filling(
  line: LineResult | null,
  chosen: ReadonlyMap<number, number> | undefined,
  bahr: Bahr | null,
): Taqti | null {
  const g = line && plainGrid(line, chosen);
  const own = g ? laid(g, false) : null;
  if (!bahr) return own;
  const last = bahr.foot.at(-1) ?? 0;
  const done = (own?.cols ?? []).map((c, i) => ({
    ...c,
    need: bahr.weights[i] ?? null,
    foot: bahr.foot[i] ?? last,
  }));
  const left = bahr.weights.slice(done.length).map((need, i): Col => ({
    need,
    has: null,
    edit: null,
    word: -1,
    letters: null,
    foot: bahr.foot[done.length + i] ?? last,
  }));
  return { cols: [...done, ...left], feet: bahr.feet, words: own?.words ?? [] };
}

/** The poem as a whole. */
export interface PoemView {
  readonly metreId: string | null;
  /** Free verse: the foot its lines repeat (R-POEM-030). */
  readonly free: FootName | null;
  /** Where the bahr comes from: the user, the poem, or a first misra or two. */
  readonly basis: "pin" | "poem" | "line" | null;
  /** The family a line may be in to be in the bahr. */
  readonly family: string | null;
  /** Another bahr fits nearly as well. */
  readonly close: boolean;
  /** Bahrs the misras fit, for the picker. */
  readonly near: readonly string[];
  readonly bahr: Bahr | null;
  /** The sounds in the shortest form of the bahr's family; null without a bahr. */
  readonly shortest: number | null;
}

export function poemView(poem: PoemResult | null, pin: string | null, cat: Catalogue): PoemView {
  // One or two misras are not enough for the engine to name a poem's metre;
  // the first that fits sets the bahr until there are more.
  const first =
    pin === null && poem && !poem.dominant && !poem.free && poem.lines.length < 3
      ? poem.lines.find((l) => l.matches.length > 0)?.matches[0]
      : undefined;
  const metreId = pin ?? poem?.dominant?.metreId ?? first?.metreId ?? null;
  const lengths = (metreId === null ? [] : [metreId, ...familyOf(cat, metreId)]).flatMap(
    (id) => bahrOf(id, cat)?.weights.length ?? [],
  );
  return {
    metreId,
    free: poem?.free && pin === null ? { ur: poem.free.nameUr, en: poem.free.nameEn } : null,
    basis: pin !== null ? "pin" : poem?.dominant ? "poem" : first ? "line" : null,
    family: poem?.dominant?.family ?? first?.family ?? null,
    close: pin === null && poem?.dominant?.margin === "close",
    near: [
      ...new Set(poem?.lines.flatMap((l) => l.matches.slice(0, 2).map((m) => m.metreId)) ?? []),
    ]
      .filter((id) => id !== OWN)
      .slice(0, 4),
    bahr: bahrOf(metreId, cat),
    shortest: lengths.length === 0 ? null : Math.min(...lengths),
  };
}

export type Level =
  | "fits"
  | "notSure"
  /** Breaks the bahr; `breaks` says where, where the engine could tell. */
  | "broken"
  /** In no bahr, and none is settled for it to break. */
  | "unknown"
  /** Too short for the bahr by two sounds or more: still being written. */
  | "unfinished"
  /** The engine did not scan it; `reason` says why. */
  | "unchecked"
  /** What breaks it is not known yet. */
  | "pending";

export interface Note {
  readonly kind: "guess" | "zer" | "short" | "close";
  readonly words: string;
  /** The misra with the note's correction put in, if it has one. */
  readonly text?: string;
  /** The words a correction replaces, by index. */
  readonly at?: readonly number[];
}

/** A place of the misra with an izafat, typed or not, or where the user refused one (R-CRW-012). */
export interface Zer {
  /** The word it follows. */
  readonly word: number;
  /** That word and the next, without the mark: دل ناداں. */
  readonly words: string;
  /** True where it is typed, false where the user refused it, null where neither. */
  readonly answer: boolean | null;
  /** The taqti rests on it though it is not typed. */
  readonly supplied: boolean;
  /** The word with the mark, as far as it is known. */
  readonly spelling: string;
  /** The misra with this mark, and without it. */
  readonly yes: string;
  readonly bare: string;
}

/** A misra as shown. */
export interface View {
  readonly text: string;
  readonly result: LineResult;
  readonly taqti: Taqti | null;
  readonly level: Level;
  /** The form the taqti is laid against: any of the bahr's family, not always the pinned one. */
  readonly metreId: string | null;
  /** The bahr is itself a guess, so what breaks it is one too. */
  readonly hedged: boolean;
  readonly breaks: readonly Break[];
  /** Words where the break may be instead, by index (R-ISL-030). */
  readonly doubts: ReadonlySet<number>;
  readonly reason: Message | null;
  /** Bahrs the misra fits, and, where it breaks, those it comes near. */
  readonly fits: readonly string[];
  readonly near: readonly string[];
  readonly notes: readonly Note[];
  readonly zers: readonly Zer[];
  /** Readings the user chose, by word. */
  readonly chosen: ReadonlyMap<number, number>;
}

function doubtsOf(c: IslahResult["candidates"][number] | undefined): Set<number> {
  const sure = new Set(c?.deviations.map((d) => d.word));
  return new Set((c?.ties ?? []).flat().flatMap((d) => (sure.has(d.word) ? [] : [d.word])));
}

/**
 * The diagnosis to show: the cheapest in any form of the bahr's family, since a
 * misra may be in any (R-RNK-060), and at the same cost the bahr's own form.
 */
function nearestForm(
  candidates: IslahResult["candidates"],
  metreId: string | null,
  cat: Catalogue,
): IslahResult["candidates"][number] | undefined {
  if (metreId === null) return candidates[0];
  const family = [metreId, ...familyOf(cat, metreId)];
  const [nearest] = candidates
    .filter((c) => family.includes(c.metreId))
    .toSorted(
      (a, b) => a.cost - b.cost || Number(b.metreId === metreId) - Number(a.metreId === metreId),
    );
  return nearest ?? candidates[0];
}

const letters = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "");
/** Whether only marks differ: what is open on a misra stays while one is put in or taken out. */
export const sameWords = (a: string, b: string): boolean => letters(a) === letters(b);

/** A word's izafat mark: a zer on its last letter, or a hamza above; a shadda may share the letter (محبِّ). */
export const MARK = /[\u0650\u0654]+(?=\u0651?$)/u;
/** The izafat marks on a word's last letter taken off: دلِ is دل, and موجۂ موجہ. */
export const unmarked = (surface: string): string =>
  surface.normalize("NFD").replace(MARK, "").normalize("NFC");

/** What the page knows of a misra's izafats beside its scan. */
export interface Answers {
  readonly refused?: ReadonlySet<number> | undefined;
  /** The misra read without the refusals: the izafats it asks about stay asked. */
  readonly asked?: LineResult | undefined;
}
/** The izafats of a misra, whichever way each was answered, in the order of its words. */
function zersOf(
  line: LineResult,
  match: MetreMatchResult | undefined,
  asked: MetreMatchResult | undefined,
  refused: ReadonlySet<number> | undefined,
): Zer[] {
  const used = new Set(match?.impliedIzafat?.words.map((w) => w.word));
  const spelt = new Map(
    [asked, match].flatMap((m) => m?.impliedIzafat?.words ?? []).map((w) => [w.word, w.spelling]),
  );
  return line.words.flatMap((w, word) => {
    const next = line.words[word + 1];
    if (!next) return [];
    const bare = unmarked(w.surface);
    const typed = MARK.test(w.surface.normalize("NFD"));
    const no = refused?.has(word) === true;
    if (!typed && !no && !spelt.has(word)) return [];
    const put = (as: string): string =>
      line.input.slice(0, w.span.start) + as + line.input.slice(w.span.end);
    return [
      {
        word,
        words: `${bare} ${unmarked(next.surface)}`,
        answer: typed ? true : no ? false : null,
        supplied: used.has(word),
        // One the engine no longer supplies has no spelling from it: then it is asked again.
        spelling: typed ? w.surface : (spelt.get(word) ?? w.surface),
        yes: typed ? line.input : put(spelt.get(word) ?? w.surface),
        bare: typed ? put(bare) : line.input,
      },
    ];
  });
}

/** These words as they are read: with the marks of their izafats, but for those refused. */
export const phraseText = (view: View, words: readonly number[]): string =>
  words
    .map((i) => {
      const [w, z] = [view.result.words[i], view.zers.find((x) => x.word === i)];
      if (!w) return "";
      return z && z.answer !== false && words.includes(i + 1) ? z.spelling : w.surface;
    })
    .join(" ");

/** The words joined by izafat to `word`, and it, in order; one refused still holds its phrase. */
export function phraseOf(zers: readonly Zer[], word: number): number[] {
  const joined = new Set(zers.map((z) => z.word));
  let [from, to] = [word, word];
  while (joined.has(from - 1)) from--;
  while (joined.has(to)) to++;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

const listed = (words: readonly string[]): string => words.join("، ");

function matchIn(line: LineResult, poem: PoemView): MetreMatchResult | undefined {
  if (poem.metreId === null) return line.matches[0];
  return (
    line.matches.find((m) => m.metreId === poem.metreId) ??
    line.matches.find((m) => m.family === poem.family)
  );
}

/**
 * Shorter than every form of the bahr by two sounds or more: which form is
 * kept must not change what is said of a misra. That it may fit a shorter metre
 * by itself says nothing: most unfinished misras do.
 */
function isUnfinished(
  line: LineResult,
  chosen: ReadonlyMap<number, number>,
  { shortest }: PoemView,
): boolean {
  if (shortest === null) return false;
  const sounds = plainGrid(line, chosen)?.words.reduce((n, w) => n + w.cells.length, 0) ?? 0;
  return sounds > 0 && sounds <= shortest - 2;
}

/** Whether line `i` needs a diagnosis (islah) before anything is said of it. */
export function needsIslah(
  poem: PoemResult,
  i: number,
  view: PoemView,
  chosen: ReadonlyMap<number, number>,
): boolean {
  const line = poem.lines[i];
  return (
    line !== undefined &&
    poem.free === null &&
    line.level !== "notChecked" &&
    matchIn(line, view) === undefined &&
    !isUnfinished(line, chosen, view)
  );
}

/**
 * Line `i` of a scanned poem as shown. `islah` is its diagnosis: undefined
 * while it is on its way, null when the engine could give none.
 */
export function lineView(
  poem: PoemResult,
  i: number,
  view: PoemView,
  cat: Catalogue,
  chosen: ReadonlyMap<number, number>,
  islah?: IslahResult | null,
  answers: Answers = {},
): View {
  const result = poem.lines[i] as LineResult;
  const nameOf = (id: string): string => cat.metres.get(id)?.nameUr ?? id;
  const names = (xs: readonly { readonly metreId: string }[]): string[] =>
    distinctMatches(xs, nameOf).map((m) => m.metreId);
  const guessed = guessedWords(result);
  const spelt = result.diagnostics.flatMap((d) =>
    d.code === "lex.spell_short" && d.span ? [result.input.slice(d.span.start, d.span.end)] : [],
  );
  const base: View = {
    text: result.input,
    result,
    taqti: null,
    level: "pending",
    metreId: null,
    hedged: view.basis === "line" || view.basis === null,
    breaks: [],
    doubts: new Set(),
    reason: null,
    fits: names(poemFirst(result.matches, view.family)),
    near: [],
    notes: [
      ...(guessed.length > 0 ? [{ kind: "guess", words: listed(guessed) } as const] : []),
      ...(spelt.length > 0 ? [{ kind: "short", words: listed(spelt) } as const] : []),
    ],
    zers: zersOf(
      result,
      poem.free ? undefined : matchIn(result, view),
      answers.asked && matchIn(answers.asked, view),
      answers.refused,
    ),
    chosen,
  };
  const plain = (): Taqti | null => {
    const g = plainGrid(result, chosen);
    return g && laid(g, false);
  };

  if (result.level === "notChecked") {
    const reason =
      result.diagnostics.find((d) => d.severity === "error") ?? result.diagnostics[0] ?? null;
    return { ...base, level: "unchecked", taqti: plain(), reason: reason?.message ?? null };
  }
  if (poem.free) {
    const free = poem.free.lines[i];
    const g = free && freeGrid(result, free);
    return free
      ? { ...base, level: free.level, taqti: g ? laid(g, true) : plain() }
      : { ...base, level: "broken", taqti: plain(), hedged: false };
  }
  const match = matchIn(result, view);
  if (match) {
    const g = grid(result, match, cat.metres.get(match.metreId));
    return {
      ...base,
      // Hindi and zamzama matches keep no feet: the words' weights alone (#133).
      taqti: g ? laid(g, g.feet.length > 0) : plain(),
      level: result.level === "notSure" ? "notSure" : "fits",
      metreId: match.metreId,
    };
  }
  if (isUnfinished(result, chosen, view))
    return {
      ...base,
      level: "unfinished",
      taqti: filling(result, chosen, view.bahr),
      metreId: view.metreId,
    };
  if (islah === undefined) return { ...base, taqti: filling(result, chosen, view.bahr) };

  const candidates = islah?.candidates ?? [];
  const near = names(candidates).slice(0, 3);
  // One misra alone, in no bahr: its own weights, and bahrs to choose from.
  // Which of them it was meant for is not known, so nothing is called wrong.
  if (view.metreId === null && (islah === null || islah.basis === "line"))
    return { ...base, level: "unknown", taqti: plain(), near };
  const c = nearestForm(candidates, view.metreId, cat);
  const g = c && brokenGrid(result, c);
  const zer = c?.impliedIzafat;
  return {
    ...base,
    level: "broken",
    taqti: g ? laid(g, g.feet.length > 0) : plain(),
    metreId: c?.metreId ?? view.metreId,
    hedged: base.hedged || islah?.hedged === true,
    breaks: c ? breaks(result, c) : [],
    doubts: doubtsOf(c),
    near,
    notes: [
      ...(zer ? [{ kind: "zer", words: listed(zerPhrases(result, zer)) } as const] : []),
      ...(islah?.closeWords ?? [])
        .slice(0, 2)
        .map((w) => ({ kind: "close", words: w.spelling, text: w.text, at: w.words }) as const),
      ...base.notes,
    ],
  };
}

/** Bahrs to offer beside the misra's own, by the names they are shown under. */
export function otherBahrs(
  view: View,
  kind: "near" | "fits",
  nameOf: (id: string) => string,
): string[] {
  const own = view.metreId === null ? null : nameOf(view.metreId);
  return view[kind]
    .filter((id) => id !== OWN && (view.level === "broken" || nameOf(id) !== own))
    .slice(0, 5);
}

/**
 * The colour of each foot: its place among the bahr's different feet, so a
 * foot that comes again has the same one. There are four colours.
 */
export function footColours(feet: readonly FootName[]): number[] {
  const names = [...new Set(feet.map((f) => f.ur))];
  return feet.map((f) => names.indexOf(f.ur) % 4);
}

/**
 * Each misra's number, blank lines left out; a blank one has the next misra's.
 * One that is `held` open to be written counts as a misra already.
 */
export function numbers(lines: readonly string[], held = -1): number[] {
  let n = 0;
  return lines.map((l, i) => (l.trim() === "" && i !== held ? n + 1 : ++n));
}

/** What is said of a whole poem in a bahr, once nothing is pending. */
export interface Summary {
  readonly total: number;
  readonly fit: number;
  /** Misras that perhaps fit. */
  readonly unsure: number;
  /** Misras that break the bahr and the user accepted. */
  readonly accepted: number;
  /** The first misra to look at, as a line ID; null for none. */
  readonly first: number | null;
}
export function summary(
  poem: PoemView,
  views: ReadonlyMap<number, View>,
  ids: readonly number[],
  accepted: ReadonlySet<string>,
): Summary | null {
  // Misras that share no bahr may each fit one: that is no poem in metre.
  if (poem.metreId === null && !poem.free) return null;
  const all = ids.flatMap((id) => {
    const v = views.get(id);
    return v ? [[id, v] as const] : [];
  });
  if (all.length < 2 || all.some(([, v]) => v.level === "pending")) return null;
  const off = all.filter(([, v]) => v.level === "broken" || v.level === "unknown");
  const kept = off.filter(([, v]) => accepted.has(v.text));
  return {
    total: all.length,
    fit: all.filter(([, v]) => v.level === "fits").length,
    unsure: all.filter(([, v]) => v.level === "notSure").length,
    accepted: kept.length,
    first: off.find(([, v]) => !accepted.has(v.text))?.[0] ?? null,
  };
}
