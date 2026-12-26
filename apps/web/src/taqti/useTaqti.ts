// SPDX-License-Identifier: GPL-2.0-only
// The verse's results from the engine worker (WP-WEB-02). The poem is scanned
// when a misra is finished, not on every key: a half-typed misra breaks every
// metre (#142). Its broken lines are then diagnosed one by one. While a misra
// is typed, only its finished words are looked up.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LineResult, PoemFixedReading } from "@zihaf/engine";
import { aliases, families, feet, mixing, names, salim } from "virtual:zihaf-metre-feet";
import { engine, type Status } from "../engine/index.ts";
import { createQueue } from "../engine/queue.ts";
import { useStore } from "../store.ts";
import { messages } from "../i18n/messages.ts";
import { judgedLines } from "./model.ts";
import {
  type Choices,
  chosenIn,
  everywhereInput,
  fixedFor,
  NO_CHOICES,
  OWN,
  ownFeet,
  validPin,
  withOwnBahr,
} from "./own.ts";
import { keepSame, type Shown } from "./keep.ts";
import type { Verse } from "./useEditor.ts";
import { createWords } from "./words.ts";
import {
  type Catalogue,
  filling,
  lineView,
  needsIslah,
  poemView,
  sameWords,
  type Taqti,
} from "./view.ts";

const NONE: Choices["refused"] = new Map();
const IDLE: Status = { state: "idle" };
const OWN_NAME = { ur: messages.ur["bahr.own"], en: messages.en["bahr.own"] };
const queue = createQueue();
const wordsOf = createWords(queue, (input) => engine.run("scanPoem", input));

export interface Results extends Shown {
  readonly status: Status;
  readonly cat: Catalogue;
  /** The misra being typed, once its finished words are known. */
  readonly typed: Taqti | null;
  /** The finished words that `typed` is of. */
  readonly heard: string | null;
  /** Asks for the finished words of a misra at the key, before it is drawn. */
  readonly hear: (text: string) => void;
}

interface Typing {
  readonly id: number;
  readonly text: string;
}

/** The words of a misra that are finished: all but the one at the end. */
export const finished = (text: string): string => text.replace(/\S*$/u, "").trim();

export function useTaqti(verse: Verse, typing: Typing | null): Results {
  const status = useStore(engine.status, IDLE);
  const ours = useMemo<Catalogue>(
    () => ({
      metres: new Map((status.state === "ready" ? status.metres : []).map((m) => [m.id, m])),
      feet,
      names,
      families,
      aliases,
      salim,
      mixing,
    }),
    [status],
  );
  const { lines, ids, fixes, everywhere, refused } = verse;
  // A pin the catalogue does not have is no pin.
  const held = useMemo(() => validPin(verse.pin, ours), [verse.pin, ours]);
  const cat = useMemo(() => withOwnBahr(ours, held, OWN_NAME), [ours, held]);
  const pin = ownFeet(held) ? OWN : held;
  const [shown, draw] = useState<Shown>(() => ({
    poem: poemView(null, null, cat),
    views: new Map(),
    problem: null,
  }));
  const last = useRef(shown);
  /** Shows what `change` makes of what is shown, where it says something new. */
  const setShown = useCallback((change: (was: Shown) => Shown) => {
    last.current = keepSame(last.current, change(last.current));
    draw(last.current);
  }, []);

  useEffect(() => {
    if (cat.metres.size === 0) return undefined;
    const scanned = judgedLines(lines).lines.map((l) => ({ ...l, text: l.text.trim() }));
    if (scanned.length === 0) {
      setShown(() => ({ poem: poemView(null, pin, cat), views: new Map(), problem: null }));
      return undefined;
    }
    let stopped = false;
    const ownWords = everywhereInput({ fixes, everywhere, refused });
    const feetOfOwn = ownFeet(held);
    const withFixed = (fixed: PoemFixedReading[]) => ({
      lines: scanned.map((l) => l.text),
      ...(feetOfOwn ? { ownFeet: feetOfOwn } : held !== null && { metre: held }),
      ...(ownWords.length > 0 && { ownWords }),
      ...(fixed.length > 0 && { fixed }),
    });
    const input = withFixed(fixedFor(scanned, { fixes, refused }));
    queue.add(async () => {
      if (stopped) return;
      try {
        const { result } = await engine.run("scanPoem", input);
        if (stopped) return;
        const poem = poemView(result, pin, cat);
        // What a misra with a refusal would ask without it: its other questions stay.
        const asked = scanned.some((l) => refused.has(l.text))
          ? (await engine.run("scanPoem", withFixed(fixedFor(scanned, { fixes, refused: NONE }))))
              .result.lines
          : [];
        if (stopped) return;
        const at = scanned.map((l, i) => {
          const line = result.lines[i];
          return {
            id: ids[l.at] ?? -1,
            text: l.text,
            answers: {
              refused: refused.get(l.text),
              asked: refused.has(l.text) ? asked[i] : undefined,
            },
            chosen: line
              ? chosenIn(line, { fixes, everywhere, refused }, l.text)
              : new Map<number, number>(),
          };
        });
        const waiting = new Set(
          at.flatMap((l, i) => (needsIslah(result, i, poem, l.chosen) ? [i] : [])),
        );
        setShown((was) => ({
          poem,
          problem: null,
          views: new Map(
            at.map((l, i) => {
              const old = was.views.get(l.id);
              // What is said of a misra stays until there is something new to say.
              const keep =
                waiting.has(i) &&
                old !== undefined &&
                sameWords(old.text, l.text) &&
                old.level !== "pending";
              return [
                l.id,
                keep ? old : lineView(result, i, poem, cat, l.chosen, undefined, l.answers),
              ] as const;
            }),
          ),
        }));
        for (const i of waiting)
          queue.add(async () => {
            const l = at[i];
            if (stopped || !l) return;
            const islah = await engine.run("islah", { ...input, focus: i }).then(
              (r) => r.result,
              () => null,
            );
            if (stopped) return;
            const view = lineView(result, i, poem, cat, l.chosen, islah, l.answers);
            setShown((was) => ({ ...was, views: new Map(was.views).set(l.id, view) }));
          });
      } catch (e) {
        if (!stopped)
          setShown((was) => ({ ...was, problem: e instanceof Error ? e.message : String(e) }));
      }
    });
    return () => {
      stopped = true;
    };
  }, [lines, ids, held, fixes, everywhere, refused, cat]);

  const [words, setWords] = useState<{
    readonly id: number;
    readonly text: string;
    readonly line: LineResult | null;
  } | null>(null);
  const ownWords = useMemo(() => everywhereInput({ ...NO_CHOICES, everywhere }), [everywhere]);
  const id = typing?.id ?? null;
  const ready = typing ? finished(typing.text) : "";
  useEffect(() => {
    if (id === null || cat.metres.size === 0) return undefined;
    if (ready === "") {
      setWords({ id, text: ready, line: null });
      return undefined;
    }
    let stopped = false;
    void wordsOf.lookUp(ready, ownWords).then((line) => {
      if (!stopped && line !== undefined) setWords({ id, text: ready, line });
    });
    return () => {
      stopped = true;
    };
  }, [id, ready, cat, ownWords]);
  const hear = useCallback(
    (text: string) => {
      const next = finished(text);
      if (next !== "" && cat.metres.size > 0) void wordsOf.lookUp(next, ownWords);
    },
    [cat, ownWords],
  );

  const { bahr } = shown.poem;
  const typed = useMemo(
    () =>
      id !== null && words?.id === id
        ? filling(
            words.line,
            // The poem's weights alone: the misra's own are for its finished text.
            words.line ? chosenIn(words.line, { ...NO_CHOICES, everywhere }, "") : undefined,
            bahr,
          )
        : null,
    [id, words, bahr, everywhere],
  );
  const heard = id !== null && words?.id === id ? words.text : null;
  return { status, cat, ...shown, typed, heard, hear };
}
