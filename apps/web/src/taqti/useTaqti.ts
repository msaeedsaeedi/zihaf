// SPDX-License-Identifier: GPL-2.0-only
// The verse's results from the engine worker (WP-WEB-02). The poem is scanned
// when a misra is finished, not on every key: a half-typed misra breaks every
// metre (#142). Its broken lines are then diagnosed one by one. While a misra
// is typed, only its finished words are looked up.
import { useEffect, useMemo, useState } from "react";
import type { LineResult } from "@zihaf/engine";
import { feet, metres as metreFeet } from "virtual:zihaf-metre-feet";
import { engine, type Status } from "../engine/index.ts";
import { createQueue } from "../engine/queue.ts";
import { useStore } from "../store.ts";
import { messages } from "../i18n/messages.ts";
import { poemLines } from "./model.ts";
import { chosenIn, everywhereInput, fixedFor, OWN, ownFeet, validPin, withOwnBahr } from "./own.ts";
import type { Verse } from "./useEditor.ts";
import {
  type Catalogue,
  filling,
  lineView,
  needsIslah,
  type PoemView,
  poemView,
  type Taqti,
  type View,
} from "./view.ts";

const IDLE: Status = { state: "idle" };
const OWN_NAME = { ur: messages.ur["bahr.own"], en: messages.en["bahr.own"] };
const queue = createQueue();

export interface Results {
  readonly status: Status;
  readonly cat: Catalogue;
  readonly poem: PoemView;
  /** By line ID. A view of an older text stays until the new one is known. */
  readonly views: ReadonlyMap<number, View>;
  /** The misra being typed, once its finished words are known. */
  readonly typed: Taqti | null;
  /** The finished words that `typed` is of. */
  readonly heard: string | null;
  /** Why the poem could not be scanned, in the engine's words. */
  readonly problem: string | null;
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
      feet: metreFeet,
      names: feet,
    }),
    [status],
  );
  const { lines, ids, fixes, everywhere } = verse;
  // A pin the catalogue does not have is no pin.
  const held = useMemo(() => validPin(verse.pin, ours), [verse.pin, ours]);
  const cat = useMemo(() => withOwnBahr(ours, held, OWN_NAME), [ours, held]);
  const pin = ownFeet(held) ? OWN : held;
  const [shown, setShown] = useState<Pick<Results, "poem" | "views" | "problem">>(() => ({
    poem: poemView(null, null, cat),
    views: new Map(),
    problem: null,
  }));

  useEffect(() => {
    if (cat.metres.size === 0) return undefined;
    const scanned = poemLines(lines).map((l) => ({ ...l, text: l.text.trim() }));
    if (scanned.length === 0) {
      setShown({ poem: poemView(null, pin, cat), views: new Map(), problem: null });
      return undefined;
    }
    let stopped = false;
    const fixed = fixedFor(scanned, fixes);
    const ownWords = everywhereInput({ fixes, everywhere });
    const feetOfOwn = ownFeet(held);
    const input = {
      lines: scanned.map((l) => l.text),
      ...(feetOfOwn ? { ownFeet: feetOfOwn } : held !== null && { metre: held }),
      ...(ownWords.length > 0 && { ownWords }),
      ...(fixed.length > 0 && { fixed }),
    };
    queue.add(async () => {
      if (stopped) return;
      try {
        const { result } = await engine.run("scanPoem", input);
        if (stopped) return;
        const poem = poemView(result, pin, cat);
        const at = scanned.map((l, i) => {
          const line = result.lines[i];
          return {
            id: ids[l.at] ?? -1,
            text: l.text,
            chosen: line
              ? chosenIn(line, { fixes, everywhere }, l.text)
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
              const keep = waiting.has(i) && old?.text === l.text && old.level !== "pending";
              return [l.id, keep ? old : lineView(result, i, poem, cat, l.chosen)] as const;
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
            const view = lineView(result, i, poem, cat, l.chosen, islah);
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
  }, [lines, ids, held, fixes, everywhere, cat]);

  const [words, setWords] = useState<{
    readonly id: number;
    readonly text: string;
    readonly line: LineResult | null;
  } | null>(null);
  const id = typing?.id ?? null;
  const ready = typing ? finished(typing.text) : "";
  useEffect(() => {
    if (id === null || cat.metres.size === 0) return undefined;
    if (ready === "") {
      setWords({ id, text: ready, line: null });
      return undefined;
    }
    let stopped = false;
    queue.add(async () => {
      if (stopped) return;
      const ownWords = everywhereInput({ fixes, everywhere });
      const { result } = await engine.run("scanPoem", {
        lines: [ready],
        ...(ownWords.length > 0 && { ownWords }),
      });
      if (!stopped) setWords({ id, text: ready, line: result.lines[0] ?? null });
    }, true);
    return () => {
      stopped = true;
    };
  }, [id, ready, cat, everywhere]);

  const { bahr } = shown.poem;
  const typed = useMemo(
    () =>
      id !== null && words?.id === id
        ? filling(
            words.line,
            // The poem's weights alone: the misra's own are for its finished text.
            words.line ? chosenIn(words.line, { fixes: new Map(), everywhere }, "") : undefined,
            bahr,
          )
        : null,
    [id, words, bahr, everywhere],
  );
  const heard = id !== null && words?.id === id ? words.text : null;
  return { status, cat, ...shown, typed, heard };
}
