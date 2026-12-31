// SPDX-License-Identifier: GPL-2.0-only
// Where the user overrules the engine (#142, FR-TAQ-06): the weight of a word,
// in one misra (R-LEX-070) or the whole poem, and a bahr of their own
// (R-RNK-061); and an izafat the engine supplies, which they may refuse
// (R-CRW-012). Weights are kept, not places in a list of readings, so a
// corrected lexicon cannot make an old choice mean another reading.
import { type LineResult, type OwnWord, type PoemFixedReading } from "@zihaf/engine";
import { lexiconKey } from "@zihaf/engine/internal";
import type { PoemLine } from "./model.ts";
import type { Catalogue } from "./view.ts";

/**
 * Weights by word index, kept by the misra's text: an edited misra is without
 * its choices, because the indices may no longer mean the same words, and has
 * them again when Undo brings the text back. Other misras keep theirs,
 * wherever they move.
 */
export type Fixes = ReadonlyMap<string, ReadonlyMap<number, string>>;
export interface Choices {
  readonly fixes: Fixes;
  /** Weights for the whole poem, by the word's lexicon key. */
  readonly everywhere: ReadonlyMap<string, string>;
  /** Words the user says no izafat follows, by the misra's text, as `fixes` are (R-CRW-012). */
  readonly refused: ReadonlyMap<string, ReadonlySet<number>>;
}
export const NO_CHOICES: Choices = {
  fixes: new Map(),
  everywhere: new Map(),
  refused: new Map(),
};

/** The engine's limits, which it is not loaded here to tell; a test holds them equal. */
export const MAX_WORDS = 50;
export const MAX_FEET = 8;
const isWeight = (v: unknown): v is string => typeof v === "string" && /^[-=x]{1,12}$/.test(v);

function setFix(fixes: Fixes, text: string, word: number, weights: string | null): Fixes {
  const next = new Map(fixes);
  const line = new Map(fixes.get(text));
  if (weights === null) line.delete(word);
  else line.set(word, weights);
  if (line.size === 0) next.delete(text);
  else next.set(text, line);
  return next;
}

/** The scan input's fixed weights and refused izafats for these lines (`line` indexes `lines`). */
export const fixedFor = (
  lines: readonly PoemLine[],
  { fixes, refused }: Pick<Choices, "fixes" | "refused">,
): PoemFixedReading[] =>
  lines.flatMap((l, line) => [
    ...[...(fixes.get(l.text) ?? [])].map(([word, weights]) => ({ line, word, weights })),
    ...[...(refused.get(l.text) ?? [])].map((word) => ({ line, word, izafat: false }) as const),
  ]);

/** Refuses the izafat after a word of the misra `text`, or takes the refusal back. */
export function refuseIzafat(c: Choices, text: string, word: number, on: boolean): Choices {
  const words = new Set(c.refused.get(text));
  if (on) words.add(word);
  else words.delete(word);
  const refused = new Map(c.refused);
  if (words.size === 0) refused.delete(text);
  else refused.set(text, words);
  return { ...c, refused };
}

/**
 * The user's answer on the izafat after `word`: written, refused, or null for
 * none. `from` becomes `to`, which has the mark or not; its words are the
 * same, so what else was chosen in the misra stays. With `elsewhere`, another
 * misra still has the text `from`, as a refrain does, and keeps its choices.
 */
export function answerZer(
  c: Choices,
  from: string,
  to: string,
  word: number,
  answer: boolean | null,
  elsewhere = false,
): Choices {
  const [fixes, refused] = [new Map(c.fixes), new Map(c.refused)];
  const [weights, words] = [fixes.get(from), refused.get(from)];
  if (weights) fixes.set(to, new Map([...(fixes.get(to) ?? []), ...weights]));
  if (words) refused.set(to, new Set([...(refused.get(to) ?? []), ...words]));
  if (to !== from && !elsewhere) for (const m of [fixes, refused]) m.delete(from);
  return refuseIzafat({ ...c, fixes, refused }, to, word, answer === false);
}

export const everywhereInput = (c: Choices): OwnWord[] =>
  [...c.everywhere].map(([word, weights]) => ({ word, weights }));

/** The weight in force for a word: its misra's, else the poem's; null for neither. */
export const chosenWeight = (c: Choices, text: string, word: number, key: string): string | null =>
  c.fixes.get(text)?.get(word) ?? c.everywhere.get(key) ?? null;

/** The poem's weight is the one in force, not the misra's own. */
export const isEverywhere = (c: Choices, text: string, word: number, key: string): boolean =>
  c.everywhere.has(key) && c.fixes.get(text)?.get(word) === undefined;

/** Sets the weight, or lets it go with null, where the choice in force was made. */
export function chooseWeight(
  c: Choices,
  text: string,
  word: number,
  key: string,
  weights: string | null,
): Choices {
  if (!isEverywhere(c, text, word, key))
    return { ...c, fixes: setFix(c.fixes, text, word, weights) };
  const everywhere = new Map(c.everywhere);
  if (weights === null) everywhere.delete(key);
  else everywhere.set(key, weights);
  return { ...c, everywhere };
}

/** Moves the weight in force to the whole poem, or back to this misra alone. */
export function setEverywhere(
  c: Choices,
  text: string,
  word: number,
  key: string,
  on: boolean,
): Choices {
  const weights = chosenWeight(c, text, word, key);
  if (weights === null) return c;
  const everywhere = new Map(c.everywhere);
  if (on) everywhere.set(key, weights);
  else everywhere.delete(key);
  return { ...c, fixes: setFix(c.fixes, text, word, on ? null : weights), everywhere };
}

/**
 * The reading the engine kept for each word with a weight of the user's
 * (R-LEX-070): the one with that weight, or the one with its last sound left open.
 */
export function chosenIn(line: LineResult, c: Choices, text: string): Map<number, number> {
  const out = new Map<number, number>();
  line.words.forEach((w, word) => {
    const weights = chosenWeight(c, text, word, w.key);
    if (weights === null) return;
    const at = (x: string): number => w.readings.findIndex((r) => r.weights === x);
    const exact = at(weights);
    const k = exact < 0 ? at(`${weights.slice(0, -1)}x`) : exact;
    if (k >= 0) out.set(word, k);
  });
  return out;
}

export interface StoredChoices {
  readonly fixes: readonly (readonly [string, readonly (readonly [number, string])[]])[];
  readonly everywhere: readonly (readonly [string, string])[];
  /** Left out where there are none, as in what was stored before there could be. */
  readonly refused?: readonly (readonly [string, readonly number[]])[];
}
/** What is kept of the choices: those of the misras that are there, and the poem's. */
export function stored(c: Choices, lines: readonly string[]): StoredChoices {
  const texts = new Set(lines.map((l) => l.trim()));
  const refused = [...c.refused].filter(([text]) => texts.has(text));
  return {
    fixes: [...c.fixes].filter(([text]) => texts.has(text)).map(([text, ws]) => [text, [...ws]]),
    everywhere: [...c.everywhere],
    ...(refused.length > 0 && {
      refused: refused.map(([text, words]) => [text, [...words]] as const),
    }),
  };
}

const isIndex = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const list = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);
const pairs = (v: unknown): [unknown, unknown][] =>
  list(v).flatMap((x) => (Array.isArray(x) && x.length === 2 ? [[x[0], x[1]]] : []));
/** The choices stored, without any that is damaged. */
export function choicesFrom(v: unknown): Choices {
  if (typeof v !== "object" || v === null) return NO_CHOICES;
  const { fixes, everywhere, refused } = v as Record<string, unknown>;
  const lines = pairs(fixes).flatMap(([text, words]) => {
    if (typeof text !== "string") return [];
    const ws = pairs(words).flatMap(([word, w]) =>
      isIndex(word) && isWeight(w) ? [[word, w] as const] : [],
    );
    return ws.length === 0 ? [] : [[text, new Map(ws)] as const];
  });
  // By the engine's own key: it refuses the whole poem for two weights for one word.
  const words = new Map<string, string>();
  for (const [word, w] of pairs(everywhere)) {
    const key = typeof word === "string" ? lexiconKey(word) : "";
    if (key !== "" && isWeight(w) && !words.has(key) && words.size < MAX_WORDS) words.set(key, w);
  }
  const without = pairs(refused).flatMap(([text, at]) => {
    const ws = list(at).filter(isIndex);
    return typeof text !== "string" || ws.length === 0 ? [] : [[text, new Set(ws)] as const];
  });
  return { fixes: new Map(lines), everywhere: words, refused: new Map(without) };
}

/** The engine's ID for a bahr of the user's own, and how a pin on one begins. */
export const OWN = "own";
const PIN = `${OWN}:`;
/** The feet of a pin on a bahr of the user's own; null for a pin on one of ours. */
export const ownFeet = (pin: string | null): string[] | null =>
  pin?.startsWith(PIN) ? pin.slice(PIN.length).split(",") : null;

export interface BahrFoot {
  readonly id: string;
  readonly pattern: string;
}
/** The feet a bahr can be built of (R-RNK-061), the shortest first. */
export function bahrFeet(cat: Catalogue): BahrFoot[] {
  const found = new Map<string, string>();
  for (const m of cat.metres.values()) {
    if (m.id === OWN || (m.group !== "regular" && m.group !== "rubai")) continue;
    const patterns = m.pattern.split(/[/+]+/);
    cat.feet[m.id]?.forEach((f, i) => found.set(f, patterns[i] ?? ""));
  }
  return [...found]
    .map(([id, pattern]) => ({ id, pattern }))
    .sort((a, b) => a.pattern.length - b.pattern.length || (a.pattern < b.pattern ? -1 : 1));
}

/** What to pin for these feet: the bahr of ours that has them, or the user's own. */
export function pinForFeet(cat: Catalogue, feet: readonly string[]): string {
  const same = [...cat.metres.values()].filter(
    (m) =>
      m.id !== OWN &&
      (m.group === "regular" || m.group === "rubai") &&
      cat.feet[m.id]?.join() === feet.join(),
  );
  // One with no caesura asks for no more than the feet say.
  const m = same.find((x) => !x.pattern.includes("+")) ?? same[0];
  return m?.id ?? PIN + feet.join();
}

/** The pin, or null if it is no bahr: a stored one may be of an older catalogue, or damaged. */
export function validPin(pin: string | null, cat: Catalogue): string | null {
  const feet = ownFeet(pin);
  if (!feet) return pin !== null && pin !== OWN && cat.metres.has(pin) ? pin : null;
  const known = new Set(bahrFeet(cat).map((f) => f.id));
  return feet.length <= MAX_FEET && feet.every((f) => known.has(f)) ? pin : null;
}

/** The feet the builder starts from: the bahr's in use, if it can be built. */
export function startFeet(
  cat: Catalogue,
  pin: string | null,
  metreId: string | null,
): readonly string[] {
  const own = ownFeet(pin);
  if (own) return own;
  const known = new Set(bahrFeet(cat).map((f) => f.id));
  const feet = metreId === null ? [] : (cat.feet[metreId] ?? []);
  return feet.every((f) => known.has(f)) ? feet : [];
}

/** Weights as 2 and 1, however they were typed: 2122, ۲۱۲۲ or =-==. */
export const toDigits = (typed: string): string =>
  typed
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/=/g, "2")
    .replace(/-/g, "1");

/** The feet of weights typed with a space between feet (2122 1212); null if one is no foot. */
export function feetOfWeights(cat: Catalogue, typed: string): readonly string[] | null {
  const known = new Map(bahrFeet(cat).map((f) => [toDigits(f.pattern), f.id]));
  const feet = toDigits(typed.trim())
    .split(/[\s/]+/)
    .map((w) => known.get(w));
  return feet.length <= MAX_FEET && feet.every((f) => f !== undefined) ? feet : null;
}

/** The catalogue with the user's own bahr in it, if the pin is one, to be shown as ours are. */
export function withOwnBahr(
  cat: Catalogue,
  pin: string | null,
  name: { readonly ur: string; readonly en: string },
): Catalogue {
  const feet = ownFeet(pin);
  if (!feet) return cat;
  const patterns = new Map(bahrFeet(cat).map((f) => [f.id, f.pattern]));
  return {
    ...cat,
    metres: new Map(cat.metres).set(OWN, {
      id: OWN,
      group: "regular",
      nameUr: name.ur,
      nameEn: name.en,
      frequency: "common",
      pattern: feet.map((f) => patterns.get(f) ?? "").join("/"),
      variants: ["final_short"],
      supersededBy: null,
      examples: [],
    }),
    feet: { ...cat.feet, [OWN]: feet },
  };
}
