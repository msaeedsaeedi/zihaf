// SPDX-License-Identifier: GPL-2.0-only
// The verse and everything the user can do to it: typing, lines, undo, the
// bahr they force, the readings they choose and the misras they accept. It is
// kept in the browser, and one Undo takes back any of it.
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { load, save } from "../storage.ts";
import { phonetic } from "./keyboard.ts";
import {
  clearDoc,
  type Doc,
  editDoc,
  type Fixes,
  insertMark,
  type Past,
  remember,
  setFix,
} from "./model.ts";

export interface Verse extends Doc {
  /** The metre the user holds the poem to. */
  readonly pin: string | null;
  readonly fixes: Fixes;
  /** Misras the user says are right, by their text: a changed misra is another one. */
  readonly accepted: ReadonlySet<string>;
}

const DRAFT = "zihaf.draft";
const PIN = "zihaf.pin";
const ACCEPTED = "zihaf.accepted";
const RECENT = "zihaf.recent";
const MAX_RECENT = 8;
/** No key for this long and the misra is taken as finished. */
export const REST_MS = 1000;

const EMPTY: Verse = {
  lines: [""],
  ids: [0],
  pin: null,
  fixes: new Map(),
  accepted: new Set(),
};

/** A verse put away, to be opened again from the start screen. */
export interface Saved {
  readonly lines: readonly string[];
  readonly pin: string | null;
  readonly accepted: readonly string[];
}
export const isBlank = (lines: readonly string[]): boolean => lines.every((l) => l.trim() === "");

/** The verses put away, `saved` first; the same text is kept once, and an empty one not at all. */
export function putAway(recent: readonly Saved[], saved: Saved): Saved[] {
  const key = (s: Saved): string => s.lines.join("\n").trim();
  if (isBlank(saved.lines)) return [...recent];
  return [saved, ...recent.filter((s) => key(s) !== key(saved))].slice(0, MAX_RECENT);
}
/** The verses stored, without any that is damaged. */
export function savedVerses(stored: string | null): Saved[] {
  try {
    const v: unknown = JSON.parse(stored ?? "null");
    if (!Array.isArray(v)) return [];
    return v.flatMap((x: unknown) => {
      if (typeof x !== "object" || x === null) return [];
      const { lines, pin, accepted } = x as Record<string, unknown>;
      const ls = texts(JSON.stringify(lines ?? null));
      if (isBlank(ls)) return [];
      return [
        {
          lines: ls,
          pin: typeof pin === "string" ? pin : null,
          accepted: texts(JSON.stringify(accepted ?? null)),
        },
      ];
    });
  } catch {
    return [];
  }
}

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
    const lines = texts(load(DRAFT));
    setVerse((v) => ({
      ...v,
      ...editDoc(v, lines),
      pin: load(PIN),
      accepted: new Set(texts(load(ACCEPTED))),
    }));
    setRecent(savedVerses(load(RECENT)));
    setRestored(true);
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!restored) return;
    save(DRAFT, JSON.stringify(verse.lines));
    save(PIN, verse.pin);
    save(ACCEPTED, verse.accepted.size === 0 ? null : JSON.stringify([...verse.accepted]));
  }, [verse, restored]);
  useEffect(() => {
    if (restored) save(RECENT, recent.length === 0 ? null : JSON.stringify(recent));
  }, [recent, restored]);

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
    if (at >= 0) focusOn(to.ids[at] ?? 0, (to.lines[at] ?? "").length);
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
      // Past the gaps, which have no field.
      const step = e.key === "ArrowUp" ? -1 : 1;
      let to = i + step;
      while (ids[to] !== undefined && !fields.current.has(ids[to] ?? -1)) to += step;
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
    const at = Math.max(0, verse.ids.indexOf(here));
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
  /** An empty misra at the end, or the one that is there. */
  function addLine(): void {
    const last = verse.lines.length - 1;
    if ((verse.lines[last] ?? "").trim() === "") focusOn(verse.ids[last] ?? 0, 0);
    else return edit([...verse.lines, ""], { line: last + 1, caret: 0 });
    return rest();
  }

  /** Puts the verse away and opens `next`, or an empty one, with no undo into the last. */
  function swap(next: Saved | null, others: readonly Saved[]): void {
    const { lines, pin, accepted } = verse;
    setRecent(putAway(others, { lines, pin, accepted: [...accepted] }));
    const clear = { ...EMPTY, ...clearDoc(verse) };
    setVerse(
      next
        ? {
            ...clear,
            ...editDoc(clear, next.lines),
            pin: next.pin,
            accepted: new Set(next.accepted),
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
    recent,
    /** `draft` is a text not yet checked, which is then what is kept. */
    putAway: (draft: string | null) =>
      draft === null || draft.trim() === ""
        ? swap(null, recent)
        : swap(null, putAway(recent, { lines: misras(draft), pin: verse.pin, accepted: [] })),
    takeUp: (saved: Saved) =>
      swap(
        saved,
        recent.filter((s) => s !== saved),
      ),
    forget: (saved: Saved) => setRecent(recent.filter((s) => s !== saved)),
    /** Undoes `forget`. */
    keep: (saved: Saved) => setRecent((all) => putAway(all, saved)),
    setPin: (pin: string | null) => become({ ...verse, pin }, null),
    choose: (text: string, word: number, reading: number | null) =>
      become({ ...verse, fixes: setFix(verse.fixes, text, word, reading) }, null),
    accept(text: string) {
      const accepted = new Set(verse.accepted);
      if (!accepted.delete(text)) accepted.add(text);
      become({ ...verse, accepted }, null);
    },
    /** A whole new text for the verse, keeping what was chosen for misras still in it. */
    setText: (text: string) => become({ ...verse, ...editDoc(verse, misras(text)) }, null),
    /** An empty verse, with no choice left over from the last one. */
    clear: () => become({ ...EMPTY, ...clearDoc(verse) }, null),
    /** Other verse in place of this one. */
    replace: (lines: readonly string[]) =>
      become({ ...EMPTY, ...editDoc(clearDoc(verse), lines) }, null),
    go(id: number) {
      const el = fields.current.get(id);
      el?.focus({ preventScroll: true });
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el?.closest("li")?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    },
  };
}
export type Editor = ReturnType<typeof useEditor>;
