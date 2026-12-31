// SPDX-License-Identifier: GPL-2.0-only
// The writing page (#142): one verse and two ways to work on it. In "Write" the
// taqti fills in under each misra as it is typed; "Taqti" has the whole text
// in one box, and checking it leads back to the misras. The bahr and the tools stay in reach in one bar.
import { Funnel, Info, PushPin } from "@phosphor-icons/react";
import { motion } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { toast, Toaster } from "sonner";
import { engine } from "../engine/index.ts";
import { DIRECTION, formatNumber, type MessageKey } from "../i18n/messages.ts";
import { T } from "../i18n/T.tsx";
import { Header } from "../pages/frame.tsx";
import { OPEN_KEY, usePhone, useTexts } from "../prefs.ts";
import { ReportDialog } from "../report/ReportDialog.tsx";
import { load, save, session } from "../storage.ts";
import { Btn, FootNames, IconBtn, Tip } from "../ui/controls.tsx";
import { Pop } from "../ui/Pop.tsx";
import { phonetic } from "./keyboard.ts";
import { same } from "./keep.ts";
import { type Acts, Misra, type Spot } from "./Misra.tsx";
import { LineMenu } from "./LineMenu.tsx";
import { FormsLink } from "./Forms.tsx";
import { feetOf } from "./metre-search.ts";
import { OWN, pinForFeet, validPin } from "./own.ts";
import { WordPanel } from "./Panels.tsx";
import { WordBox } from "./WordBox.tsx";
import { Picker } from "./Picker.tsx";
import { type Mode, MODES, Start } from "./Start.tsx";
import { Rail, type RailLine } from "./Rail.tsx";
import { Key, Keys, WritingTools } from "./Tools.tsx";
import { draftOf, isBlank, misras, rowOf, useEditor } from "./useEditor.ts";
import {
  type Fold,
  foldAway,
  type Folded,
  isMiss,
  outOfSight,
  reopened,
  sherOf,
} from "./misses.ts";
import { FoldBand } from "./FoldBand.tsx";
import { judgedLines, MAX_JUDGED } from "./model.ts";
import { useTaqti } from "./useTaqti.ts";
import { kindOf } from "./Verdict.tsx";
import { verseSize } from "./verse-size.ts";
import { filling, numbers, phraseOf, phraseText, sameWords, summary } from "./view.ts";

const KEYBOARD = "zihaf.keyboard";
const ABOVE_KEYS = "calc(var(--dock, 340px) + 8px)";
const UNCHECKED = "zihaf.unchecked";
/** Misras from which those off the screen are left undrawn. */
const LONG = 60;

const useOnline = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      addEventListener("online", fn);
      addEventListener("offline", fn);
      return () => {
        removeEventListener("online", fn);
        removeEventListener("offline", fn);
      };
    },
    () => navigator.onLine,
    () => true,
  );

/** Each misra's width at a type size of 100 px, once the verse's font is here (#144). */
const widths = new Map<string, number>();
/** The widest of `lines` at a type size of 1 px, in the verse's font. */
function widest(lines: readonly string[], fontHere: boolean): number {
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return 1;
  c.font = "100px Nastaliq";
  const known = lines.map((l) => {
    const text = l.trim();
    const w = widths.get(text) ?? c.measureText(text).width;
    return [text, w] as const;
  });
  // Those of this verse alone are kept.
  widths.clear();
  if (fontHere) for (const [text, w] of known) widths.set(text, w);
  return Math.max(1, ...known.map(([, w]) => w)) / 100;
}
const typeIn = (el: HTMLTextAreaElement, text: string): void => {
  // Deprecated, and still the only way to type into a field that keeps the
  // browser's own undo.
  if (document.execCommand("insertText", false, text)) return;
  el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
  el.dispatchEvent(new Event("input", { bubbles: true }));
};

export function Writing() {
  const { t, lang } = useTexts();
  const phone = usePhone();
  /** The notice on the page is of the change being made. */
  const said = useRef(false);
  const online = useOnline();
  /** Null until the user says what they came for; a stored verse says it for them. */
  const [mode, setMode] = useState<Mode | null>(null);
  const [phoneticOn, setPhoneticOn] = useState(true);
  const editor = useEditor(phoneticOn, (what, again) => {
    // Nothing in the text shows it, so it is said; the change after it takes the words away.
    said.current = true;
    toast(t(again ? "undo.again" : "undo.back").replace("X", t(`undo.${what}`)), {
      id: "gone",
      action: undefined,
      duration: 2500,
    });
  });
  const { verse, settled, typing, restored } = editor;
  /** The text in the box of the taqti mode; null in the other. */
  const [draft, setDraft] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  /** The bahr dialog was opened at the details of the poem's bahr, not at its list. */
  const [atInfo, setAtInfo] = useState(false);
  const openPicker = (info: boolean): void => {
    setAtInfo(info);
    setPicker(true);
  };
  const [signs, setSigns] = useState(false);
  /** The keyboard on screen. */
  const [keys, setKeys] = useState(false);
  const [panel, setPanel] = useState<{ id: number; spot: Spot; word?: number } | null>(null);
  /** The misras folded away while only the shers with a miss are shown; null when all are. */
  const [folded, setFolded] = useState<Folded | null>(null);

  const typed =
    typing === null ? null : { id: typing, text: verse.lines[verse.ids.indexOf(typing)] ?? "" };
  const {
    status,
    cat,
    poem,
    views,
    typed: filled,
    heard,
    problem,
    hear,
  } = useTaqti(settled, typed);

  useEffect(() => {
    engine.start();
    const params = new URLSearchParams(location.search);
    asks.current = params.get("mode") ?? session.load(OPEN_KEY);
    if (location.search !== "") history.replaceState(null, "", location.pathname);
    setPhoneticOn(load(KEYBOARD) !== "off");
  }, []);
  const asks = useRef<string | null>(null);
  const empty = isBlank(verse.lines);
  useEffect(() => {
    if (!restored) return;
    // A page loaded again, or a link: back to the stored verse. Otherwise it
    // waits on the start screen.
    const [next] = MODES.filter((m) => m === asks.current);
    if (next === undefined) return goHome();
    if (next === "check") setDraft(session.load(UNCHECKED) ?? verse.lines.join("\n"));
    setMode(next);
    // Only when the verse is restored, not each time it is emptied.
  }, [restored]);
  useEffect(() => {
    if (restored) session.save(OPEN_KEY, mode);
    if (restored && mode === null) delete document.documentElement.dataset["begun"];
  }, [restored, mode]);
  // The keyboard covers the foot of the page: what is written stays above it.
  useEffect(() => {
    const page = document.documentElement;
    if (!keys) return undefined;
    page.dataset["keys"] = "";
    return () => {
      delete page.dataset["keys"];
    };
  }, [keys]);
  const { here } = editor;
  /** Between the bar and the keys on screen, whole, or from its text on where it is too tall. */
  const intoSight = (): void => {
    const misra = editor.fields.current.get(here)?.closest("li");
    const dock = document.querySelector(".dock");
    const bar = document.querySelector(".bar");
    if (!misra || !dock || !bar) return;
    // The bar moves up with the page until it sticks: a second time puts that right.
    for (let i = 0; i < 2; i++) {
      const { top, bottom } = misra.getBoundingClientRect();
      const above = top - bar.getBoundingClientRect().bottom;
      const under = bottom + 4 - dock.getBoundingClientRect().top;
      const by = above < 0 ? above : Math.min(above, Math.max(0, under));
      if (by !== 0) scrollBy({ top: by, behavior: "instant" });
    }
  };
  useEffect(() => {
    if (keys) intoSight();
  }, [keys, here, verse.lines, filled, views]);
  const { setPin } = editor;
  useEffect(() => {
    if (!restored || cat.metres.size === 0) return;
    const pin = validPin(verse.pin, cat);
    if (pin !== verse.pin) setPin(pin);
  }, [restored, cat]);

  /** The box holds the verse as it is. */
  const unchanged = (text: string): boolean =>
    misras(text).join("\n") === misras(verse.lines.join("\n")).join("\n");
  // A text not yet checked is kept too: for this tab, and with the earlier
  // work once the page is left.
  const { keep } = editor;
  useEffect(() => {
    if (!restored) return undefined;
    const own = draft !== null && draft.trim() !== "" && !unchanged(draft);
    session.save(UNCHECKED, own ? draft : null);
    if (!own) return undefined;
    const put = (): void => keep(draftOf(verse, draft));
    addEventListener("pagehide", put);
    return () => removeEventListener("pagehide", put);
  }, [restored, draft, verse]);

  const box = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const watch = new ResizeObserver(([e]) => {
      if (e) setWidth(e.contentRect.width);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [size, setSize] = useState(phone ? 23 : 31);
  useLayoutEffect(() => {
    let gone = false;
    const fit = (fontHere: boolean): void => {
      if (!gone) setSize(verseSize(widest(settled.lines, fontHere), width, phone));
    };
    void document.fonts.load("100px Nastaliq", "دل").then(
      (found) => fit(found.length > 0),
      () => fit(false),
    );
    return () => {
      gone = true;
    };
  }, [settled.lines, width, phone]);

  const ready = status.state === "ready";
  const failed = status.state === "failed";
  const drafting = mode === "check" && draft !== null;
  const { over } = useMemo(() => judgedLines(verse.lines), [verse.lines]);
  const words = verse.lines.filter((l) => l.trim() !== "");
  // With a bahr chosen, one word is the start of a misra in it.
  const chosenBahr = poem.basis === "pin";
  const lone = !chosenBahr && words.length === 1 && !/\s/u.test((words[0] ?? "").trim());
  // A bahr that was chosen is there to be filled before a letter is written.
  const blankBahr = useMemo(
    () => (chosenBahr ? filling(null, undefined, poem.bahr) : null),
    [chosenBahr, poem.bahr],
  );
  const nameOf = (id: string): string => {
    const m = cat.metres.get(id);
    return m ? (lang === "ur" ? m.nameUr : m.nameEn) : id;
  };

  const segOf = (id: number, word: number): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-seg="${id}-${word}"]`);
  const close = (): void => setPanel(null);
  /** Shuts a word's panel, with the focus back on the word. */
  const closeWord = (): void => {
    close();
    if (panel && typeof panel.spot === "number")
      segOf(panel.id, panel.spot)?.focus({ preventScroll: true });
  };
  const open = (id: number, spot: Spot): void => {
    // A second press on the word shuts its panel.
    if (panel?.id === id && panel.spot === spot) return closeWord();
    const next = { id, spot };
    if (typeof spot !== "number") return setPanel(next);
    // A panel that was open above goes: the word pressed stays under the hand.
    const top = (): number => segOf(id, spot)?.getBoundingClientRect().top ?? 0;
    const before = top();
    flushSync(() => setPanel(next));
    const moved = top() - before;
    if (moved !== 0) scrollBy({ top: moved, behavior: "instant" });
    return undefined;
  };
  function remove(id: number): void {
    setPanel(null);
    // On a touch screen the focus would bring the phone's keyboard up.
    editor.remove(id, !keys && matchMedia("(hover: hover)").matches);
    sayGone("misra.deleted", () => latest.current.undo());
  }
  /** The misra whose menu is open, and the one a press has just shut it on. */
  const [menuOf, setMenuOf] = useState<number | null>(null);
  const shutMenu = useRef({ id: -1, at: 0 });
  const menu = (id: number): void => {
    // The press that shut the menu is on its button: it must not open it again.
    const { id: was, at } = shutMenu.current;
    if (was !== id || Date.now() - at > 350) setMenuOf(id);
  };
  const acts = useRef<Acts>({ editor, hear, open, remove, menu });
  useLayoutEffect(() => {
    acts.current = { editor, hear, open, remove, menu };
  });

  const toMode = (next: Mode): void => {
    if (next === mode) return;
    entered.current = true;
    setPanel(null);
    // Its Undo is for the page it was made on.
    toast.dismiss();
    editor.rest();
    // The same text on both sides, so neither press leaves the page as it was.
    if (next === "live" && draft !== null && !unchanged(draft))
      if (draft.trim() === "") {
        editor.clear();
        sayGone("tools.cleared", () => latest.current.undo());
      } else editor.setText(draft);
    setDraft(next === "check" ? verse.lines.join("\n") : null);
    setMode(next);
    scrollTo({ top: 0 });
  };
  /** To the start screen: the verse is put with the earlier ones. */
  function goHome(): void {
    setPanel(null);
    setKeys(false);
    // Its Undo is for the verse that was here.
    toast.dismiss();
    setDraft(null);
    setMode(null);
    editor.putAway(draft !== null && unchanged(draft) ? null : draft);
  }
  const home = useCallback(() => nav.current.goHome(), []);
  // Into the field that was asked for, ready to type.
  const entered = useRef(false);
  const draftField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!entered.current) return;
    entered.current = false;
    // With a text there already, a phone's keyboard would only hide it.
    if (!empty) return;
    if (draft !== null) draftField.current?.focus();
    else editor.go(verse.ids[0] ?? 0);
  }, [mode]);
  const typeText = (text: string): void => {
    const el = draftField.current;
    if (draft === null || !el) return editor.mark(text);
    el.focus();
    return typeIn(el, text);
  };
  const erase = (): void => {
    const el = draftField.current;
    if (draft === null || !el) return editor.erase();
    el.focus();
    // As typeIn: no other way keeps the browser's undo.
    document.execCommand("delete");
  };
  const run = (): void => {
    if (draft === null || draft.trim() === "") return;
    toMode("live");
  };
  /** Says what went, and offers it back until the verse is changed again. */
  const sayGone = (what: MessageKey, undo: () => void): void => {
    said.current = true;
    // One notice, for the last change: Undo takes back no other.
    toast(t(what), {
      id: "gone",
      duration: 4000,
      action: { label: t("tools.undo"), onClick: undo },
    });
  };
  const wipe = (): void => {
    setPanel(null);
    const before = draft;
    if (!empty) editor.clear();
    setDraft(mode === "check" ? "" : null);
    sayGone("tools.cleared", () => {
      if (!empty) latest.current.undo();
      setDraft(before);
    });
    // Only the box was cleared: the next change of the verse is a later one.
    if (empty) said.current = false;
  };
  const onKeys = (): void => {
    setKeys(!keys);
    if (drafting) draftField.current?.focus();
    else editor.fields.current.get(here)?.focus();
  };
  // The latest of these, for what is not drawn at every key: the header, the
  // tools and the map of the misras (#144).
  const now = {
    toMode,
    goHome,
    onKeys,
    onUndo: editor.undo,
    onRedo: editor.redo,
    onClear: wipe,
    onSigns: () => setSigns(true),
    intoSight,
    onGo: (id: number, focus: boolean) => {
      unfold(sherOf(folds, verse.ids.indexOf(id)));
      editor.go(id, focus);
    },
    textOf: (id: number) => (verse.lines[verse.ids.indexOf(id)] ?? "").trim(),
  };
  const nav = useRef(now);
  useLayoutEffect(() => {
    nav.current = now;
  });
  // The toast outlives the render it was made in.
  const latest = useRef(editor);
  useLayoutEffect(() => {
    latest.current = editor;
  });

  // Ctrl+Z from a button too: after a weight is changed or a bahr is kept, the
  // focus is there. A field has its own, and what lies over the page has none.
  useEffect(() => {
    if (mode !== "live") return undefined;
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.defaultPrevented || e.altKey || !(e.ctrlKey || e.metaKey)) return;
      if (e.code !== "KeyZ" && e.code !== "KeyY") return;
      if (e.target instanceof Element && e.target.closest("textarea,input,[role=dialog]")) return;
      e.preventDefault();
      if (e.code === "KeyY" || e.shiftKey) latest.current.redo();
      else latest.current.undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mode]);

  useEffect(() => {
    // The change just told of, or a later one: Undo would then take back that one.
    if (said.current) said.current = false;
    else toast.dismiss();
  }, [verse]);

  const known = ready && !drafting && !lone;
  const hasBahr = ready && !lone && poem.metreId !== null;
  const mixed = known && poem.metreId === null && !poem.free && views.size > 2;
  const title: ReactNode =
    known && poem.free ? (
      poem.free[lang]
    ) : poem.metreId !== null && (hasBahr || poem.basis === "pin") ? (
      nameOf(poem.metreId)
    ) : (
      <T k="bahr.any" />
    );
  const settledBahr = title !== null && (poem.basis === "pin" || hasBahr);
  const why: MessageKey =
    !ready && !failed && restored
      ? "home.loading"
      : poem.basis === "pin"
        ? "bahr.pinned"
        : known && poem.free
          ? "bahr.free"
          : mixed
            ? "bahr.mixed"
            : known && poem.basis === "poem"
              ? "bahr.poem"
              : known && poem.basis === "line"
                ? "bahr.line"
                : "bahr.label";

  const sum = known && typing === null ? summary(poem, views, verse.ids, verse.accepted) : null;
  const sumText = (): string => {
    if (!sum) return "";
    const n = (x: number): string => formatNumber(x, lang);
    const parts = [
      // Of a poem too long to judge whole, "every misra" would say too much.
      sum.fit === sum.total && !over
        ? t("sum.all")
        : t("sum.fit").replace("N", n(sum.total)).replace("M", n(sum.fit)),
    ];
    if (sum.unsure > 0) parts.push(t("sum.unsure").replace("N", n(sum.unsure)));
    if (sum.accepted > 0) parts.push(t("sum.accepted").replace("N", n(sum.accepted)));
    return parts.join(lang === "ur" ? "، " : ", ");
  };
  const inAll = sumText();
  const tooLong = t("home.long").replace("N", formatNumber(MAX_JUDGED, lang));
  /** Only what stands in the way is said in the bar. */
  const inTheWay = (): ReactNode => {
    if (failed)
      return (
        <>
          {t("home.failed")} <Btn label={t("home.retry")} onClick={() => location.reload()} />
        </>
      );
    if (problem !== null && !drafting)
      return (
        <>
          {t("home.problem")}{" "}
          <span lang="en" dir="ltr">
            {problem}
          </span>
        </>
      );
    if (over && !drafting) return tooLong;
    return null;
  };

  const view = panel ? views.get(panel.id) : undefined;
  const panelText = panel ? (verse.lines[verse.ids.indexOf(panel.id)] ?? "").trim() : "";
  const showing =
    panel !== null && view !== undefined && sameWords(view.text, panelText) && typing === null;
  // Written over, or taken back by Undo: a panel is of the words it was opened on.
  const stale = panel !== null && (typing !== null || (view !== undefined && !showing));
  useEffect(() => {
    if (stale) setPanel(null);
  }, [stale]);
  const reporting = showing && panel.spot === "report" ? view : undefined;
  // A report opened from a word is about that word.
  const word = typeof panel?.spot === "number" ? panel.spot : (panel?.word ?? null);
  const anchor = (): HTMLElement | null =>
    panel &&
    document.querySelector<HTMLElement>(
      word === null ? `[data-report="${panel.id}"]` : `[data-seg="${panel.id}-${word}"]`,
    );

  const wordTitle = view && word !== null ? phraseText(view, phraseOf(view.zers, word)) : "";
  const wordPanel =
    panel && view && word !== null && showing && !reporting ? (
      <WordPanel
        key={word}
        view={view}
        word={word}
        accepted={verse.accepted.has(view.text)}
        inFree={poem.free !== null}
        choices={verse}
        onChoose={(at, key, weights) => editor.choose(view.text, at, key, weights)}
        onEverywhere={(at, key, on) => editor.setEverywhere(view.text, at, key, on)}
        onZer={(z, answer) => editor.answerZer(panel.id, view.text, z, answer)}
        onReport={(at) => setPanel({ id: panel.id, spot: "report", word: at })}
        onPut={(to) => editor.write(panel.id, to, to.length)}
        onAccept={() => editor.accept(view.text)}
        onClose={closeWord}
      />
    ) : null;

  // The same elements until the mode changes: the moving mark under the mode
  // measures the whole page each time it is drawn (#144).
  const modes = useMemo(
    () =>
      mode !== null &&
      MODES.map((m) => (
        <button
          type="button"
          key={m}
          aria-pressed={mode === m}
          onClick={() => nav.current.toMode(m)}
        >
          <T k={`mode.${m}`} />
          {mode === m && (
            <motion.i layoutId="mode" transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} />
          )}
        </button>
      )),
    [mode],
  );

  const heldAt = editor.held === null ? -1 : verse.ids.indexOf(editor.held);
  const nths = numbers(verse.lines, heldAt);
  const settledPin = verse.pin !== null;
  let nth = -1;
  const misraMap = verse.lines.flatMap<RailLine>((text, i) => {
    const id = verse.ids[i] ?? i;
    const view = views.get(id);
    const now = text.trim();
    if (now === "") return [];
    return [
      {
        id,
        n: nths[i] ?? 0,
        kind: kindOf(view?.text === now ? view : undefined, verse.accepted.has(now)),
      },
    ];
  });
  const lastMap = useRef(misraMap);
  const rail = same(lastMap.current, misraMap) ? lastMap.current : misraMap;
  useLayoutEffect(() => {
    lastMap.current = rail;
  });

  const kindAt = new Map(misraMap.map((l) => [l.id, l.kind]));
  const folds = verse.lines.map((text, i): Fold => {
    const id = verse.ids[i] ?? i;
    return { id, text, miss: isMiss(kindAt.get(id) ?? "pending") };
  });
  const away = outOfSight(folds, folded, editor.here);
  // A change, or its undoing, may put the caret in a misra that is folded away.
  // Its sher opens in this same render, so there is a field for the caret.
  const [linesWere, setLinesWere] = useState(verse.lines);
  if (linesWere !== verse.lines) {
    setLinesWere(verse.lines);
    const at = verse.ids.indexOf(editor.here);
    if (folded && away[at]) setFolded(reopened(folded, sherOf(folds, at)));
  }
  // How much fits, and how many misras to look at. A misra or two judged again
  // leaves what is said as it was, so the bar is still while one is mended.
  const count = known ? summary(poem, views, verse.ids, verse.accepted) : null;
  const waiting = misraMap.slice(0, MAX_JUDGED).filter((l) => l.kind === "pending").length;
  // Another poem's rows are all new: what was said of the last is not held over.
  const told = useRef({ ids: verse.ids, fit: 0, total: 0, misses: 0, folds: false });
  const tally =
    known && waiting > 0 && waiting <= 2 && verse.ids.some((id) => told.current.ids.includes(id))
      ? { ...told.current, ids: verse.ids }
      : {
          ids: verse.ids,
          fit: count?.fit ?? 0,
          total: count?.total ?? 0,
          misses: folds.filter((l) => l.miss).length,
          // With a miss in every sher there is nothing to put out of sight.
          folds: foldAway(folds).size > 0,
        };
  useLayoutEffect(() => {
    told.current = tally;
  });
  /** Shows what `change` leaves in sight, with a misra that stays where the eye has it. */
  function refold(next: Folded | null): void {
    const after = outOfSight(folds, next, editor.here);
    const bar = document.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0;
    const topOf = (id: number): DOMRect | undefined =>
      rowOf(editor.fields.current.get(id))?.getBoundingClientRect();
    const stay = folds.flatMap((l, i) => (after[i] || !topOf(l.id) ? [] : [l.id]));
    const id = stay.find((x) => (topOf(x)?.bottom ?? 0) > bar) ?? stay.at(-1);
    const before = id === undefined ? undefined : topOf(id)?.top;
    flushSync(() => setFolded(next));
    if (id === undefined || before === undefined) return;
    // One that was off the screen comes under the bar.
    const to = before >= 0 && before < innerHeight * 0.8 ? before : bar + 24;
    scrollBy({ top: (topOf(id)?.top ?? to) - to, behavior: "instant" });
  }
  function unfold(ids: readonly number[]): void {
    if (!folded || !ids.some((id) => folded.has(id))) return;
    flushSync(() => setFolded(reopened(folded, ids)));
  }
  // With nothing out of sight the filter is off, whichever way that came about.
  const idle = folded !== null && !away.includes(true);
  useEffect(() => {
    if (idle || mode !== "live") setFolded(null);
  }, [idle, mode]);
  return (
    <div className="app">
      <Header onHome={home} modes={modes} />

      {mode !== null && (
        <div
          className="bar"
          style={{ "--fit": tally.total === 0 ? 0 : tally.fit / tally.total } as CSSProperties}
        >
          <section className="bahr" aria-label={t("bahr.label")}>
            <div className="why">
              <small>
                {poem.metreId === OWN ? (
                  // Its name says nothing of it, so its feet stand here.
                  <FootNames feet={feetOf(cat, OWN)} />
                ) : (
                  <T k={why} />
                )}
              </small>
              {settledBahr && poem.metreId !== null && <FormsLink cat={cat} id={poem.metreId} />}
            </div>
            <div>
              <h1>
                <Tip label={t(settledBahr ? "bahr.change" : "bahr.choose")} side="bottom">
                  <button
                    type="button"
                    className="bahr-btn"
                    disabled={!ready}
                    onClick={() => openPicker(false)}
                  >
                    {title}
                  </button>
                </Tip>
              </h1>
              {(settledPin || (known && poem.metreId !== null)) && (
                <IconBtn
                  icon={<PushPin weight={settledPin ? "fill" : "regular"} />}
                  className={`pin${settledPin ? " in" : ""}`}
                  label={t(settledPin ? "bahr.auto" : "bahr.pin")}
                  onClick={() => editor.setPin(settledPin ? null : poem.metreId)}
                />
              )}
              {settledBahr && poem.metreId !== null && poem.metreId !== OWN && (
                <IconBtn icon={<Info />} label={t("bahr.info")} onClick={() => openPicker(true)} />
              )}
            </div>
          </section>
          <WritingTools
            keys={keys}
            phonetic={phoneticOn}
            canUndo={!drafting && editor.canUndo}
            canRedo={!drafting && editor.canRedo}
            canClear={drafting ? draft !== "" : !empty}
            acts={nav}
          />
          <p className="sum" role="status">
            {inTheWay()}
            {!online && ready && <span>{t("home.offline")}</span>}
          </p>
          {!drafting && (
            <div className="glance">
              {rail.length > 1 ? (
                <Rail lines={rail} summary={inAll} acts={nav} fields={editor.fields} />
              ) : (
                // Its place in the bar of a phone, so nothing moves when it comes.
                <span className="rail" />
              )}
              {rail.length > 2 && ((tally.misses > 0 && tally.folds) || folded) && (
                <Tip
                  label={
                    folded
                      ? t("miss.all")
                      : t("miss.only").replace("N", formatNumber(tally.misses, lang))
                  }
                >
                  <button
                    type="button"
                    className={`only${folded ? " in" : ""}`}
                    aria-label={
                      folded
                        ? t("miss.all")
                        : t("miss.only").replace("N", formatNumber(tally.misses, lang))
                    }
                    onClick={() => refold(folded ? null : foldAway(folds))}
                  >
                    <Funnel weight={folded ? "fill" : "regular"} />
                    {tally.misses > 0 && formatNumber(tally.misses, lang)}
                  </button>
                </Tip>
              )}
            </div>
          )}
          <p className="vh" role="status">
            {inAll}
          </p>
        </div>
      )}

      <main
        id="main"
        ref={box}
        style={{ "--verse": `${size}px`, "--wide": `${width}px` } as CSSProperties}
      >
        {mode === null ? (
          <Start
            onMode={toMode}
            onTry={(lines) => {
              editor.replace(lines);
              setMode("live");
            }}
            recent={editor.recent}
            onOpen={(saved) => {
              editor.takeUp(saved);
              setMode("live");
            }}
            onForget={(saved) => {
              editor.forget(saved);
              toast(t("home.forgotten"), {
                action: { label: t("tools.undo"), onClick: () => latest.current.keep(saved) },
              });
            }}
          />
        ) : drafting ? (
          <form
            className="draft"
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            <textarea
              ref={draftField}
              inputMode={keys ? "none" : undefined}
              dir="rtl"
              lang="ur"
              spellCheck={false}
              value={draft}
              placeholder={t("draft.placeholder")}
              aria-label={t("draft.placeholder")}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) return run();
                const c = phoneticOn ? phonetic(e.nativeEvent) : null;
                if (c === null) return undefined;
                e.preventDefault();
                return typeIn(e.currentTarget, c);
              }}
            />
            <button type="submit" className="btn solid" disabled={draft.trim() === "" || failed}>
              {t("draft.run")}
            </button>
          </form>
        ) : (
          <ol className={`poem${rail.length > LONG ? " long" : ""}`} aria-label={t("mode.live")}>
            {verse.lines.flatMap((text, i) => {
              const id = verse.ids[i] ?? i;
              const blank = text.trim() === "";
              // An empty misra that has a field stands where it will once it is written.
              const field =
                !blank || i === verse.lines.length - 1 || i === heldAt || id === editor.here;
              nth = field ? nth + 1 : -1;
              // The band stands before the first of what is folded. All are rows of
              // one list, so a misra is the same row folded or not.
              const end = away[i] && !away[i - 1] ? away.indexOf(false, i) : 0;
              const band = end !== 0 && (
                <FoldBand
                  key={`fold-${id}`}
                  lines={folds}
                  from={i}
                  to={end < 0 ? folds.length : end}
                  onOpen={(ids, byKeys) => {
                    unfold(ids);
                    // The button may be gone, so on to what it opened.
                    if (byKeys) editor.fields.current.get(ids[0] ?? -1)?.focus();
                  }}
                />
              );
              // A blank line is the space between two shers, unless it is being written.
              if (!field)
                return [band, !away[i] && <li key={id} className="between" aria-hidden="true" />];
              const here = typing === id;
              return [
                band,
                <Misra
                  key={id}
                  away={away[i] ?? false}
                  id={id}
                  n={nths[i] ?? 0}
                  first={nth % 2 === 0}
                  at={id === editor.here}
                  menu={menuOf === id}
                  text={text}
                  placeholder={
                    i === 0 && verse.lines.length === 1 ? t("misra.placeholder") : undefined
                  }
                  removable={!blank || verse.lines.length > 1}
                  typing={here}
                  typed={here ? filled : null}
                  blankBahr={blankBahr}
                  heard={here ? heard : null}
                  view={views.get(id)}
                  cat={cat}
                  accepted={verse.accepted.has(text.trim())}
                  inFree={poem.free !== null}
                  lone={lone}
                  open={panel?.id === id && typeof panel.spot === "number" ? panel.spot : null}
                  width={width}
                  size={size}
                  keys={keys}
                  acts={acts}
                  below={
                    !phone && panel?.id === id && wordPanel ? (
                      <WordBox label={wordTitle} onClose={closeWord}>
                        {wordPanel}
                      </WordBox>
                    ) : null
                  }
                />,
              ];
            })}
          </ol>
        )}
        {/* Under a finished misra only: it must not move while one is written. */}
        {mode !== null && !drafting && typing === null && verse.lines.at(-1)?.trim() !== "" && (
          <div className="adds">
            <button type="button" className="add" onClick={editor.addLine}>
              {t("misra.add")}
            </button>
            <button type="button" className="add" onClick={editor.addSher}>
              {t("sher.add")}
            </button>
          </div>
        )}
        <noscript>
          <p>
            <T k="taqti.noscript" />
          </p>
        </noscript>
      </main>

      <Picker
        open={picker}
        about={atInfo ? poem.metreId : null}
        poem={poem}
        cat={cat}
        pin={verse.pin}
        onClose={() => setPicker(false)}
        onPin={(id) => {
          setPicker(false);
          editor.setPin(id);
        }}
        onFeet={(feet) => {
          setPicker(false);
          editor.setPin(pinForFeet(cat, feet));
        }}
      />
      <LineMenu
        id={menuOf}
        onClose={() => {
          shutMenu.current = { id: menuOf ?? -1, at: Date.now() };
          setMenuOf(null);
        }}
        onInsert={editor.insert}
        onDelete={remove}
      />
      {phone && (
        <Pop open={wordPanel !== null} onClose={close} title={wordTitle} anchor={anchor}>
          {wordPanel}
        </Pop>
      )}
      <ReportDialog
        result={reporting?.result ?? null}
        word={word}
        metres={cat.metres}
        nameOf={nameOf}
        opener={anchor}
        onClose={close}
      />
      <Key open={signs} onClose={() => setSigns(false)} />
      {keys && mode !== null && (
        <Keys
          phonetic={phoneticOn}
          onPhonetic={(on) => {
            setPhoneticOn(on);
            save(KEYBOARD, on ? "on" : "off");
          }}
          onType={typeText}
          onEnter={() => (drafting ? typeText("\n") : editor.enter())}
          onErase={erase}
          onSize={() => nav.current.intoSight()}
          onClose={() => setKeys(false)}
        />
      )}
      <Toaster
        position="bottom-center"
        // Above the keyboard, not on its keys.
        {...(keys && { offset: { bottom: ABOVE_KEYS }, mobileOffset: { bottom: ABOVE_KEYS } })}
        dir={DIRECTION[lang]}
        toastOptions={{ unstyled: true, className: "toast" }}
      />
    </div>
  );
}
