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
import { Forms } from "./Forms.tsx";
import { changingFeet, feetOf } from "./metre-search.ts";
import { OWN, pinForFeet, validPin } from "./own.ts";
import { WordPanel } from "./Panels.tsx";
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
import { filling, numbers, summary } from "./view.ts";

const KEYBOARD = "zihaf.keyboard";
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
  const online = useOnline();
  /** Null until the user says what they came for; a stored verse says it for them. */
  const [mode, setMode] = useState<Mode | null>(null);
  const [phoneticOn, setPhoneticOn] = useState(true);
  const editor = useEditor(phoneticOn);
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
  /** The foot of a bahr row whose bahr's forms are listed. */
  const [forms, setForms] = useState<string | null>(null);
  const shut = useRef({ key: "", at: 0 });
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
  useEffect(() => {
    if (keys) editor.fields.current.get(here)?.closest("li")?.scrollIntoView({ block: "nearest" });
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
  const changing = useMemo(
    () => (poem.metreId === null ? new Set<number>() : changingFeet(cat, poem.metreId)),
    [cat, poem.metreId],
  );
  const nameOf = (id: string): string => {
    const m = cat.metres.get(id);
    return m ? (lang === "ur" ? m.nameUr : m.nameEn) : id;
  };

  const spotKey = (x: { id: number; spot: Spot }): string => `${x.id}-${x.spot}`;
  const close = (): void => {
    if (panel) shut.current = { key: spotKey(panel), at: Date.now() };
    setPanel(null);
  };
  /** The press that closed a panel is on what opened it: it must not open it again. */
  const justShut = (key: string): boolean =>
    key === shut.current.key && Date.now() - shut.current.at < 350;
  const open = (id: number, spot: Spot): void => {
    if (!justShut(spotKey({ id, spot }))) setPanel({ id, spot });
  };
  const formsKey = (at: string): string => `forms-${at}`;
  const openForms = (id: number, foot: number): void => {
    const at = `${id}-${foot}`;
    if (!justShut(formsKey(at))) setForms(at);
  };
  const closeForms = (): void => {
    if (forms !== null) shut.current = { key: formsKey(forms), at: Date.now() };
    setForms(null);
  };
  // The list is of the bahr it was opened from. A misra that is finished under
  // it leaves it open: it was asked for.
  useEffect(() => setForms(null), [poem.metreId, mode]);
  function remove(id: number): void {
    setPanel(null);
    setForms(null);
    // On a touch screen the focus would bring the phone's keyboard up.
    editor.remove(id, !keys && matchMedia("(hover: hover)").matches);
    sayGone("misra.deleted", () => latest.current.undo());
  }
  const acts = useRef<Acts>({ editor, hear, open, forms: openForms, remove });
  useLayoutEffect(() => {
    acts.current = { editor, hear, open, forms: openForms, remove };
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
  const said = useRef(false);
  const sayGone = (what: MessageKey, undo: () => void): void => {
    said.current = true;
    // One notice, for the last change: Undo takes back no other.
    toast(t(what), {
      id: "gone",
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

  useEffect(() => {
    // The change just told of, or a later one: Undo would then take back that one.
    if (said.current) said.current = false;
    else toast.dismiss();
  }, [verse]);

  const known = ready && !drafting && !lone;
  const mixed = known && poem.metreId === null && !poem.free && views.size > 2;
  const title: ReactNode =
    known && poem.free ? (
      poem.free[lang]
    ) : poem.metreId !== null && (known || poem.basis === "pin") ? (
      nameOf(poem.metreId)
    ) : (
      <T k="bahr.any" />
    );
  const settledBahr = title !== null && (poem.basis === "pin" || (known && poem.metreId !== null));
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
  const showing = panel !== null && view?.text === panelText && typing === null;
  const reporting = showing && panel.spot === "report" ? view : undefined;
  // A report opened from a word is about that word.
  const word = typeof panel?.spot === "number" ? panel.spot : (panel?.word ?? null);
  const anchor = (): HTMLElement | null =>
    panel &&
    document.querySelector<HTMLElement>(
      word === null ? `[data-report="${panel.id}"]` : `[data-seg="${panel.id}-${word}"]`,
    );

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

  const nths = numbers(verse.lines);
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
            <small>
              {poem.metreId === OWN ? (
                // Its name says nothing of it, so its feet stand here.
                <FootNames feet={feetOf(cat, OWN)} />
              ) : (
                <T k={why} />
              )}
            </small>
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
              nth = blank ? -1 : nth + 1;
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
              if (blank && i < verse.lines.length - 1 && id !== editor.here)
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
                  text={text}
                  placeholder={
                    i === 0 && verse.lines.length === 1 ? t("misra.placeholder") : undefined
                  }
                  removable={!blank || verse.lines.length > 1}
                  typing={here}
                  typed={here ? filled : null}
                  blankBahr={blankBahr}
                  changing={changing}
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
                />,
              ];
            })}
          </ol>
        )}
        {/* Under a finished misra only: it must not move while one is written. */}
        {mode !== null && !drafting && typing === null && verse.lines.at(-1)?.trim() !== "" && (
          <button type="button" className="add" onClick={editor.addLine}>
            {t("misra.add")}
          </button>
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
      <Pop
        open={showing && !reporting}
        onClose={close}
        title={word === null ? "" : (view?.result.words[word]?.surface ?? "")}
        anchor={anchor}
      >
        {view && word !== null && (
          <WordPanel
            view={view}
            word={word}
            accepted={verse.accepted.has(view.text)}
            inFree={poem.free !== null}
            choices={verse}
            onChoose={(key, weights) => editor.choose(view.text, word, key, weights)}
            onEverywhere={(key, on) => editor.setEverywhere(view.text, word, key, on)}
            onReport={() => panel && setPanel({ id: panel.id, spot: "report", word })}
            onClose={close}
          />
        )}
      </Pop>
      <Pop
        open={forms !== null && poem.metreId !== null}
        onClose={closeForms}
        title={t("row.forms")}
        anchor={() => document.querySelector<HTMLElement>(`[data-forms="${forms}"]`)}
      >
        {poem.metreId !== null && (
          <Forms
            cat={cat}
            id={poem.metreId}
            onPin={(id) => {
              closeForms();
              editor.setPin(id);
            }}
          />
        )}
      </Pop>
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
          onClose={() => setKeys(false)}
        />
      )}
      <Toaster
        position="bottom-center"
        // Above the keyboard, not on its keys.
        {...(keys && { offset: { bottom: 340 }, mobileOffset: { bottom: 340 } })}
        dir={DIRECTION[lang]}
        toastOptions={{ unstyled: true, className: "toast" }}
      />
    </div>
  );
}
