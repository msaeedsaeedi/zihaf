// SPDX-License-Identifier: GPL-2.0-only
// The verse and everything the user can do to it: typing, lines, undo, the
// bahr they force, the weights they choose and the misras they accept. It is
// kept in the browser, and one Undo takes back any of it.
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { load, save, session } from "../storage.ts";
import { phonetic } from "./keyboard.ts";
import {
  clearDoc,
  type Doc,
  editDoc,
  insertMark,
  type Past,
  remember,
  withoutLine,
} from "./model.ts";
import {
  type Choices,
  choicesFrom,
  chooseWeight,
  NO_CHOICES,
  refuseIzafat,
  rewritten,
  setEverywhere,
  stored,
  type StoredChoices,
} from "./own.ts";

export interface Verse extends Doc, Choices {
  /** The bahr the user holds the poem to: a metre's ID, or their own feet (own.ts). */
  readonly pin: string | null;
  /** Misras the user says are right, by their text: a changed misra is another one. */
  readonly accepted: ReadonlySet<string>;
}

const DRAFT = "zihaf.draft";
const PIN = "zihaf.pin";
const ACCEPTED = "zihaf.accepted";
const WEIGHTS = "zihaf.weights";
const RECENT = "zihaf.recent";
/** This tab's own verse, so another tab's does not come back in its place. */
const OWN = "zihaf.verse";
/** Verses put away at most; the privacy page states it. */
export const MAX_RECENT = 20;
/** No key for this long and the misra is taken as finished. */
export const REST_MS = 1000;

const EMPTY: Verse = {
  lines: [""],
  ids: [0],
  pin: null,
  ...NO_CHOICES,
  accepted: new Set(),
};

/** A verse put away, to be opened again from the start screen. */
export interface Saved {
  readonly lines: readonly string[];
  readonly pin: string | null;
  readonly accepted: readonly string[];
  readonly weights: StoredChoices;
}
export const isBlank = (lines: readonly string[]): boolean => lines.every((l) => l.trim() === "");

/** The verses put away, `saved` first; the same text is kept once, and an empty one not at all. */
export function putAway(recent: readonly Saved[], saved: Saved): Saved[] {
  const key = (s: Saved): string => s.lines.join("\n").trim();
  if (isBlank(saved.lines)) return [...recent];
  return [saved, ...recent.filter((s) => key(s) !== key(saved))].slice(0, MAX_RECENT);
}
/** The verses stored, without any that is damaged. */
export function savedVerses(json: string | null): Saved[] {
  try {
    const v: unknown = JSON.parse(json ?? "null");
    if (!Array.isArray(v)) return [];
    return v.flatMap((x: unknown) => {
      if (typeof x !== "object" || x === null) return [];
      const { lines, pin, accepted, weights } = x as Record<string, unknown>;
      const ls = texts(JSON.stringify(lines ?? null));
      if (isBlank(ls)) return [];
      return [
        {
          lines: ls,
          pin: typeof pin === "string" ? pin : null,
          accepted: texts(JSON.stringify(accepted ?? null)),
          weights: stored(choicesFrom(weights), ls),
        },
      ];
    });
  } catch {
    return [];
  }
}

const asSaved = (v: Verse): Saved => ({
  lines: v.lines,
  pin: v.pin,
  accepted: [...v.accepted],
  weights: stored(v, v.lines),
});
/** A text not yet checked, as work to keep, in the bahr and with the weights of the verse it is from. */
export const draftOf = (v: Verse, draft: string): Saved => {
  const lines = misras(draft);
  return { lines, pin: v.pin, accepted: [], weights: stored(v, lines) };
};
const json = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
};
/** `known` where storage has none, or is blocked. */
const storedRecent = (known: readonly Saved[]): readonly Saved[] => {
  const stored = load(RECENT);
  return stored === null ? known : savedVerses(stored);
};
const same = (a: Saved, b: Saved): boolean => a.lines.join("\n") === b.lines.join("\n");

/** A stored list of texts, or nothing if it is damaged. */
export function texts(stored: string | null): string[] {
  try {
    const v: unknown = JSON.parse(stored ?? "null");
    if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v;
  } catch {
    // A damaged draft is dropped.
  }
  return [];
}

/** Pasted or typed text as misras: one blank line at most between stanzas, none at the ends. */
export function misras(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/).map((l) => l.trim());
  const kept = lines.filter((l, i) => l !== "" || (i > 0 && lines[i - 1] !== ""));
  return kept.slice(kept[0] === "" ? 1 : 0, kept.at(-1) === "" ? -1 : undefined);
}

/** The row of a misra's field, unless it is folded away. */
export function rowOf(field: HTMLElement | undefined): HTMLElement | null {
  const row = field?.closest("li") ?? null;
  return row?.hidden ? null : row;
}

export function useEditor(phoneticOn: boolean) {
  // The page is built empty; what was stored comes in once it runs.
  const [verse, setVerse] = useState(EMPTY);
  const [restored, setRestored] = useState(false);
  const [past, setPast] = useState<readonly Past<Verse>[]>([]);
  const [future, setFuture] = useState<readonly Verse[]>([]);
  /** The misra last written in. A blank line elsewhere is a gap, not a field. */
  const [here, setHere] = useState(0);
  const [recent, setRecent] = useState<readonly Saved[]>([]);
  /** The misra being typed, until Enter, a pause or leaving it. */
  const [typing, setTyping] = useState<number | null>(null);
  /** The verse as it was before that misra was touched: what the engine judges. */
  const [settled, setSettled] = useState(EMPTY);
  if (typing === null && settled !== verse) setSettled(verse);

  const fields = useRef(new Map<number, HTMLElement>());
  const focusNext = useRef<{ id: number; caret: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const [own] = savedVerses(session.load(OWN));
    const was = own ?? {
      lines: texts(load(DRAFT)),
      pin: load(PIN),
      accepted: texts(load(ACCEPTED)),
      weights: json(load(WEIGHTS)),
    };
    setVerse((v) => ({
      ...v,
      ...editDoc(v, was.lines),
      pin: was.pin,
      accepted: new Set(was.accepted),
      ...choicesFrom(was.weights),
    }));
    setRecent(savedVerses(load(RECENT)));
    setRestored(true);
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!restored) return;
    save(DRAFT, JSON.stringify(verse.lines));
    session.save(OWN, isBlank(verse.lines) ? null : JSON.stringify([asSaved(verse)]));
    save(PIN, verse.pin);
    save(ACCEPTED, verse.accepted.size === 0 ? null : JSON.stringify([...verse.accepted]));
    const weights = stored(verse, verse.lines);
    const none = weights.fixes.length === 0 && weights.everywhere.length === 0 && !weights.refused;
    save(WEIGHTS, none ? null : JSON.stringify(weights));
  }, [verse, restored]);
  /** Changes the verses put away, from what is stored now: another tab may have added one. */
  function changeRecent(change: (all: readonly Saved[]) => readonly Saved[]): void {
    const next = change(storedRecent(recent));
    setRecent(next);
    save(RECENT, next.length === 0 ? null : JSON.stringify(next));
  }
  // The tab closes: a verse that another tab has written over is put away.
  useEffect(() => {
    if (!restored) return undefined;
    const keep = (): void => {
      if (load(DRAFT) === JSON.stringify(verse.lines)) return;
      const next = putAway(storedRecent([]), asSaved(verse));
      if (next.length > 0) save(RECENT, JSON.stringify(next));
    };
    addEventListener("pagehide", keep);
    return () => removeEventListener("pagehide", keep);
  }, [verse, restored]);

  useLayoutEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    const el = fields.current.get(next.id);
    el?.focus();
    if (el instanceof HTMLTextAreaElement) el.setSelectionRange(next.caret, next.caret);
  });

  function rest(): void {
    clearTimeout(timer.current);
    setTyping(null);
  }
  /** `next` becomes the verse; `line` is the misra being typed, or null for a finished change. */
  function become(next: Verse, line: number | null): void {
    setPast(remember(past, verse, next, Date.now()));
    setFuture([]);
    setVerse(next);
    clearTimeout(timer.current);
    setTyping(line);
    if (line !== null) timer.current = setTimeout(() => setTyping(null), REST_MS);
  }
  function focusOn(id: number, caret: number): void {
    focusNext.current = { id, caret };
    setHere(id);
  }
  function edit(lines: readonly string[], focus?: { line: number; caret: number }): void {
    const doc = editDoc(verse, lines);
    if (focus) focusOn(doc.ids[focus.line] ?? 0, focus.caret);
    become({ ...verse, ...doc }, null);
  }
  /** Goes to a verse from the history, with the caret at the end of the first misra it changes. */
  function goBack(to: Verse): void {
    const at = to.lines.findIndex((l, i) => l !== verse.lines[i]);
    // Lines were only added at the end: the last one left.
    const line = at < 0 ? to.lines.length - 1 : at;
    if (to.lines.length !== verse.lines.length || at >= 0)
      focusOn(to.ids[line] ?? 0, (to.lines[line] ?? "").length);
    setVerse(to);
    rest();
  }
  function undo(): void {
    const step = past.at(-1);
    if (!step) return;
    setPast(past.slice(0, -1));
    setFuture([...future, verse]);
    goBack(step.doc);
  }
  function redo(): void {
    const step = future.at(-1);
    if (!step) return;
    setFuture(future.slice(0, -1));
    setPast([...past, { doc: verse, at: 0 }]);
    goBack(step);
  }

  const textOf = (id: number): string | undefined => verse.lines[verse.ids.indexOf(id)]?.trim();
  function write(id: number, text: string, caret?: number): void {
    if (caret !== undefined) focusOn(id, caret);
    const lines = verse.lines.map((l, i) => (verse.ids[i] === id ? text : l));
    become({ ...verse, lines }, id);
  }

  /** Enter: what is after the caret is the next misra. */
  function split(i: number, start: number, end: number): void {
    const { lines } = verse;
    const text = lines[i] ?? "";
    edit([...lines.slice(0, i), text.slice(0, start), text.slice(end), ...lines.slice(i + 1)], {
      line: i + 1,
      caret: 0,
    });
  }
  /** Backspace at a misra's start: it goes on the end of the one before. */
  function joinBefore(i: number): void {
    const { lines } = verse;
    const before = lines[i - 1] ?? "";
    edit([...lines.slice(0, i - 1), before + (lines[i] ?? ""), ...lines.slice(i + 1)], {
      line: i - 1,
      caret: before.length,
    });
  }

  function onKeyDown(id: number, e: KeyboardEvent<HTMLTextAreaElement>): void {
    const el = e.currentTarget;
    const { selectionStart: start, selectionEnd: end } = el;
    const { lines, ids } = verse;
    const i = ids.indexOf(id);
    const text = lines[i] ?? "";
    // An Enter that ends an input method's composition is not a new misra.
    if (e.nativeEvent.isComposing) return;
    // The browser's own undo is lost when a key is mapped or a line is split,
    // and knows one line only, so the editor keeps its own.
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === "KeyZ" || e.code === "KeyY")) {
      e.preventDefault();
      if (e.code === "KeyY" || e.shiftKey) redo();
      else undo();
      return;
    }
    const typed = phoneticOn ? phonetic(e.nativeEvent) : null;
    if (typed !== null) {
      e.preventDefault();
      const r = insertMark(text, start, end, typed);
      write(id, r.text, r.caret);
      return;
    }
    const lone = start === end;
    if (e.key === "Enter") {
      e.preventDefault();
      split(i, start, end);
    } else if (e.key === "Backspace" && lone && start === 0 && i > 0) {
      e.preventDefault();
      joinBefore(i);
    } else if (e.key === "Delete" && lone && start === text.length && i < lines.length - 1) {
      e.preventDefault();
      edit([...lines.slice(0, i), text + (lines[i + 1] ?? ""), ...lines.slice(i + 2)], {
        line: i,
        caret: text.length,
      });
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.shiftKey) {
      // Past the gaps, which have no field, and what is folded away.
      const step = e.key === "ArrowUp" ? -1 : 1;
      let to = i + step;
      while (ids[to] !== undefined && !rowOf(fields.current.get(ids[to] ?? -1))) to += step;
      if (ids[to] === undefined) return;
      e.preventDefault();
      const next = fields.current.get(ids[to] ?? -1);
      next?.focus();
      const caret = Math.min(start, (lines[to] ?? "").length);
      if (next instanceof HTMLTextAreaElement) next.setSelectionRange(caret, caret);
    }
  }

  function onPaste(id: number, e: ClipboardEvent<HTMLTextAreaElement>): void {
    const pasted = e.clipboardData.getData("text/plain");
    if (!/[\r\n]/.test(pasted)) return;
    e.preventDefault();
    const { selectionStart: start, selectionEnd: end } = e.currentTarget;
    const { lines, ids } = verse;
    const i = ids.indexOf(id);
    const text = lines[i] ?? "";
    const parts = misras(pasted);
    if (parts.length === 0) return;
    parts[0] = text.slice(0, start) + (parts[0] ?? "");
    const last = parts.length - 1;
    const caret = (parts[last] ?? "").length;
    parts[last] = (parts[last] ?? "") + text.slice(end);
    edit([...lines.slice(0, i), ...parts, ...lines.slice(i + 1)], { line: i + last, caret });
  }

  /** Where the misra last written in is, and its selection. */
  function caret() {
    const found = verse.ids.indexOf(here);
    const at = found < 0 ? verse.lines.length - 1 : found;
    const id = verse.ids[at] ?? 0;
    const text = verse.lines[at] ?? "";
    const el = fields.current.get(id);
    const field = el instanceof HTMLTextAreaElement ? el : null;
    const start = field?.selectionStart ?? text.length;
    return { at, id, text, start, end: field?.selectionEnd ?? start };
  }
  /** Types there, from the keys on screen. */
  function mark(m: string): void {
    const { id, text, start, end } = caret();
    const r = insertMark(text, start, end, m);
    write(id, r.text, r.caret);
  }
  function enter(): void {
    const { at, start, end } = caret();
    split(at, start, end);
  }
  function erase(): void {
    const { at, id, text, start, end } = caret();
    if (start === end && start === 0) {
      if (at > 0) joinBefore(at);
      return;
    }
    // A whole code point, as the browser takes away.
    const from =
      start === end ? start - (Array.from(text.slice(0, start)).at(-1) ?? "").length : start;
    write(id, text.slice(0, from) + text.slice(end), from);
  }
  /** Takes a misra out; the one in its place is next, if `focus` puts the caret there. */
  function remove(id: number, focus: boolean): void {
    const i = verse.ids.indexOf(id);
    if (i < 0) return;
    const lines = withoutLine(verse.lines, i);
    let line = Math.min(i, lines.length - 1);
    if (line > 0 && (lines[line] ?? "") === "") line--;
    if (focus) return edit(lines, { line, caret: (lines[line] ?? "").length });
    const doc = editDoc(verse, lines);
    setHere(doc.ids[line] ?? 0);
    return become({ ...verse, ...doc }, null);
  }
  /** An empty misra at the end, or the one that is there. */
  function addLine(): void {
    const last = verse.lines.length - 1;
    if ((verse.lines[last] ?? "").trim() === "") focusOn(verse.ids[last] ?? 0, 0);
    else return edit([...verse.lines, ""], { line: last + 1, caret: 0 });
    return rest();
  }

  /** Puts the verse away and opens `next`, or an empty one, with no undo into the last. */
  function swap(next: Saved | null, draft: string | null = null): void {
    changeRecent((all) => {
      const others = next ? all.filter((s) => !same(s, next)) : all;
      const kept = putAway(others, asSaved(verse));
      return draft === null ? kept : putAway(kept, draftOf(verse, draft));
    });
    const clear = { ...EMPTY, ...clearDoc(verse) };
    setVerse(
      next
        ? {
            ...clear,
            ...editDoc(clear, next.lines),
            pin: next.pin,
            accepted: new Set(next.accepted),
            ...choicesFrom(next.weights),
          }
        : clear,
    );
    setPast([]);
    setFuture([]);
    rest();
  }

  return {
    verse,
    settled,
    typing,
    restored,
    fields,
    here,
    setHere,
    rest,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    write,
    onKeyDown,
    onPaste,
    mark,
    enter,
    erase,
    addLine,
    remove,
    recent,
    /** `draft` is a text not yet checked, kept beside the verse. */
    putAway: (draft: string | null) => swap(null, draft),
    takeUp: (saved: Saved) => swap(saved),
    forget: (saved: Saved) => changeRecent((all) => all.filter((s) => !same(s, saved))),
    /** Undoes `forget`. */
    keep: (saved: Saved) => changeRecent((all) => putAway(all, saved)),
    setPin: (pin: string | null) => become({ ...verse, pin }, null),
    /** Gives a word of the misra `text` a weight, or lets the weight go. */
    choose: (text: string, word: number, key: string, weights: string | null) =>
      become({ ...verse, ...chooseWeight(verse, text, word, key, weights) }, null),
    /** Whether its weight is for the word in the whole poem. */
    setEverywhere: (text: string, word: number, key: string, on: boolean) =>
      become({ ...verse, ...setEverywhere(verse, text, word, key, on) }, null),
    /**
     * Whether the user refuses the izafat after a word of misra `id` (R-CRW-012).
     * Asked of an older text than the misra has now, it is no answer.
     */
    refuse(id: number, text: string, word: number, on: boolean) {
      if (textOf(id) === text) become({ ...verse, ...refuseIzafat(verse, text, word, on) }, null);
    },
    /** Writes an izafat's mark in misra `id`: `from` becomes `to`, and what was chosen in it stays. */
    putZer(id: number, from: string, to: string) {
      if (textOf(id) !== from) return;
      const lines = verse.lines.map((l, i) =>
        verse.ids[i] === id ? l.replace(from, () => to) : l,
      );
      become({ ...verse, ...rewritten(verse, from, to), lines }, null);
    },
    accept(text: string) {
      const accepted = new Set(verse.accepted);
      if (!accepted.delete(text)) accepted.add(text);
      become({ ...verse, accepted }, null);
    },
    /** A whole new text for the verse, keeping what was chosen for misras still in it. */
    setText: (text: string) => become({ ...verse, ...editDoc(verse, misras(text)) }, null),
    /** An empty verse. A bahr the user chose stays: the pin beside its name lets it go. */
    clear: () => become({ ...EMPTY, ...clearDoc(verse), pin: verse.pin }, null),
    /** Other verse in place of this one. */
    replace: (lines: readonly string[]) =>
      become({ ...EMPTY, ...editDoc(clearDoc(verse), lines) }, null),
    go(id: number, focus = true) {
      const el = fields.current.get(id);
      if (focus) el?.focus({ preventScroll: true });
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const misra = el?.closest("li");
      // A long way is not worth watching. There the heights on the way are
      // guesses (content-visibility), so it is set right once the misra is drawn.
      const far = Math.abs(misra?.getBoundingClientRect().top ?? 0) > 3 * innerHeight;
      misra?.scrollIntoView({ block: "center", behavior: calm || far ? "instant" : "smooth" });
      if (far)
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            misra?.scrollIntoView({ block: "center", behavior: "instant" }),
          ),
        );
      // It comes forward for a moment, so the eye finds it.
      if (!calm)
        misra?.animate([{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], {
          duration: 460,
          delay: 160,
          easing: "ease-in-out",
        });
    },
  };
}
export type Editor = ReturnType<typeof useEditor>;
