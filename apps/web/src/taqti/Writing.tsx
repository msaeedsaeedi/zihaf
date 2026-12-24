// SPDX-License-Identifier: GPL-2.0-only
// The writing page (#142): one verse and two ways to work on it. In "Write" the
// taqti fills in under each misra as it is typed; in "Taqti" a whole text is
// put in and checked, and corrected in its place. The bahr and the tools stay in reach in one bar.
import {
  ArrowUUpLeft,
  ArrowUUpRight,
  NotePencil,
  PushPin,
  TrashSimple,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast, Toaster } from "sonner";
import { engine } from "../engine/index.ts";
import { DIRECTION, formatNumber, type MessageKey } from "../i18n/messages.ts";
import { T } from "../i18n/T.tsx";
import { Header } from "../pages/frame.tsx";
import { usePhone, useTexts } from "../prefs.ts";
import { ReportPanel } from "../report/ReportPanel.tsx";
import { load, save } from "../storage.ts";
import { Btn, IconBtn, Tip } from "../ui/controls.tsx";
import { Pop } from "../ui/Pop.tsx";
import { Toolbar } from "../ui/Toolbar.tsx";
import { phonetic } from "./keyboard.ts";
import { type Acts, Misra, type Spot } from "./Misra.tsx";
import { pinAfterLink } from "./model.ts";
import { WordPanel } from "./Panels.tsx";
import { Picker } from "./Picker.tsx";
import { type Mode, MODES, Start } from "./Start.tsx";
import { Key, Keys, Marks } from "./Tools.tsx";
import { useEditor } from "./useEditor.ts";
import { useTaqti } from "./useTaqti.ts";
import { verseSize } from "./verse-size.ts";
import { numbers, summary } from "./view.ts";

const MODE = "zihaf.mode";
const KEYBOARD = "zihaf.keyboard";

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

/** The widest of `lines` at a type size of 1 px, in the verse's font. */
function widest(lines: readonly string[]): number {
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return 1;
  c.font = "100px Nastaliq";
  return Math.max(1, ...lines.map((l) => c.measureText(l.trim()).width)) / 100;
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
  /** The text being put in, in the taqti mode; null when it is checked. */
  const [draft, setDraft] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [panel, setPanel] = useState<{ id: number; spot: Spot } | null>(null);
  const shut = useRef({ key: "", at: 0 });
  const linked = useRef<string | null>(null);

  const typed =
    typing === null ? null : { id: typing, text: verse.lines[verse.ids.indexOf(typing)] ?? "" };
  const { status, cat, poem, views, typed: filled, heard, problem } = useTaqti(settled, typed);

  useEffect(() => {
    engine.start();
    const params = new URLSearchParams(location.search);
    // A metre page's "scan in this metre": applied once the catalogue is
    // known, so a bad link leaves the bahr be.
    linked.current = params.get("metre");
    const asked = params.get("mode");
    if (asked === "check") {
      setMode("check");
      setDraft("");
    } else if (asked === "live" || linked.current !== null) setMode("live");
    if (location.search !== "") history.replaceState(null, "", location.pathname);
    setPhoneticOn(load(KEYBOARD) !== "off");
  }, []);
  // The stored verse comes after the first draw: checked at once if there is one.
  const empty = verse.lines.every((l) => l.trim() === "");
  useEffect(() => {
    if (!restored || empty) return;
    setDraft(null);
    setMode((m) => m ?? (load(MODE) === "check" ? "check" : "live"));
    // Only when the verse is restored, not each time it is emptied.
  }, [restored]);
  // The start screen was hidden for a verse that turned out empty or damaged,
  // or a link that names no mode.
  useEffect(() => {
    if (restored && empty && mode === null) delete document.documentElement.dataset["begun"];
  }, [restored, empty, mode]);
  const { setPin } = editor;
  useEffect(() => {
    if (!restored || cat.metres.size === 0) return;
    const link = linked.current;
    linked.current = null;
    const known = verse.pin !== null && cat.metres.has(verse.pin) ? verse.pin : null;
    const pin = link === null ? known : pinAfterLink(link, known, cat.metres);
    if (pin !== verse.pin) setPin(pin);
  }, [restored, cat]);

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
    const fit = (): void => {
      if (!gone) setSize(verseSize(widest(settled.lines), width, phone));
    };
    void document.fonts.load("100px Nastaliq", "دل").then(fit, fit);
    return () => {
      gone = true;
    };
  }, [settled.lines, width, phone]);

  const ready = status.state === "ready";
  const failed = status.state === "failed";
  const drafting = mode === "check" && draft !== null;
  const words = verse.lines.filter((l) => l.trim() !== "");
  const lone = words.length === 1 && !/\s/u.test((words[0] ?? "").trim());
  const nameOf = (id: string): string => {
    const m = cat.metres.get(id);
    return m ? (lang === "ur" ? m.nameUr : m.nameEn) : id;
  };

  const spotKey = (x: { id: number; spot: Spot }): string => `${x.id}-${x.spot}`;
  const close = (): void => {
    if (panel) shut.current = { key: spotKey(panel), at: Date.now() };
    setPanel(null);
  };
  const open = (id: number, spot: Spot): void => {
    // The press that closed a word's panel is on the word: it must not open it again.
    const { key, at } = shut.current;
    if (key === spotKey({ id, spot }) && Date.now() - at < 350) return;
    setPanel({ id, spot });
  };
  const acts = useRef<Acts>({ editor, open });
  useLayoutEffect(() => {
    acts.current = { editor, open };
  });

  const toMode = (next: Mode): void => {
    if (next === mode) return;
    entered.current = true;
    setPanel(null);
    if (next === "live" && draft !== null && draft.trim() !== "") editor.setText(draft);
    editor.rest();
    setDraft(next === "check" && empty ? "" : null);
    setMode(next);
    save(MODE, next);
  };
  // Into the field that was asked for, ready to type.
  const entered = useRef(false);
  const draftField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!entered.current) return;
    entered.current = false;
    if (draft !== null) draftField.current?.focus();
    else if (empty) editor.go(verse.ids[0] ?? 0);
  }, [mode]);
  const typeText = (text: string): void => {
    const el = draftField.current;
    if (draft === null || !el) return editor.mark(text);
    el.focus();
    return typeIn(el, text);
  };
  const run = (): void => {
    if (draft === null || draft.trim() === "") return;
    editor.setText(draft);
    setDraft(null);
    scrollTo({ top: 0 });
  };
  const wipe = (): void => {
    setPanel(null);
    const before = draft;
    if (!empty) editor.clear();
    setDraft(mode === "check" ? "" : null);
    toast(t("tools.cleared"), {
      action: {
        label: t("tools.undo"),
        onClick: () => {
          if (!empty) latest.current.undo();
          setDraft(before);
        },
      },
    });
  };
  // The toast outlives the render it was made in.
  const latest = useRef(editor);
  useLayoutEffect(() => {
    latest.current = editor;
  });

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
    poem.basis === "pin"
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
  const said = (): ReactNode => {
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
    if (!ready && restored && (!empty || drafting)) return t("home.loading");
    if (sum) {
      const n = (x: number): string => formatNumber(x, lang);
      const { first } = sum;
      const text =
        sum.fit === sum.total
          ? t("sum.all")
          : t("sum.fit").replace("N", n(sum.total)).replace("M", n(sum.fit));
      const at = first === null ? 0 : (numbers(verse.lines)[verse.ids.indexOf(first)] ?? 0);
      return (
        <>
          <span>
            {text}
            {sum.unsure > 0 &&
              `${lang === "ur" ? "، " : ", "}${t("sum.unsure").replace("N", n(sum.unsure))}`}
            {sum.accepted > 0 &&
              `${lang === "ur" ? "، " : ", "}${t("sum.accepted").replace("N", n(sum.accepted))}`}
          </span>
          {first !== null && (
            <Btn
              kind="bad"
              className="jump"
              label={
                lang === "ur"
                  ? `${t("misra.label")} ${n(at)} ${t("misra.go")}`
                  : `${t("misra.go")} ${n(at)}`
              }
              onClick={() => editor.go(first)}
            />
          )}
        </>
      );
    }
    return null;
  };

  const view = panel ? views.get(panel.id) : undefined;
  const panelText = panel ? (verse.lines[verse.ids.indexOf(panel.id)] ?? "").trim() : "";
  const showing = panel !== null && view?.text === panelText && typing === null;
  const panelTitle =
    panel === null
      ? ""
      : typeof panel.spot === "number"
        ? (view?.result.words[panel.spot]?.surface ?? "")
        : t("report.title");
  const anchor = (): HTMLElement | null =>
    panel &&
    document.querySelector<HTMLElement>(
      typeof panel.spot === "number"
        ? `[data-seg="${panel.id}-${panel.spot}"]`
        : `[data-report="${panel.id}"]`,
    );

  const nths = numbers(verse.lines);
  const settledPin = verse.pin !== null;
  let nth = -1;
  return (
    <div className="app">
      <Header
        modes={
          mode !== null &&
          MODES.map((m) => (
            <button type="button" key={m} aria-pressed={mode === m} onClick={() => toMode(m)}>
              <T k={`mode.${m}`} />
              {mode === m && (
                <motion.i
                  layoutId="mode"
                  transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                />
              )}
            </button>
          ))
        }
      />

      {mode !== null && (
        <div className="bar">
          <section className="bahr" aria-label={t("bahr.label")}>
            <small>
              <T k={why} />
            </small>
            <div>
              <h1>
                <Tip label={t(settledBahr ? "bahr.change" : "bahr.choose")}>
                  <button
                    type="button"
                    className="bahr-btn"
                    disabled={!ready}
                    onClick={() => setPicker(true)}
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
            </div>
          </section>
          <Toolbar label={t("tools.label")}>
            <Marks onMark={typeText} />
            <Keys
              phonetic={phoneticOn}
              onPhonetic={(on) => {
                setPhoneticOn(on);
                save(KEYBOARD, on ? "on" : "off");
              }}
              onType={typeText}
            />
            {!drafting && (
              <>
                <IconBtn
                  icon={<ArrowUUpRight className="flip" />}
                  className="undo"
                  label={t("tools.undo")}
                  disabled={!editor.canUndo}
                  onClick={editor.undo}
                />
                <IconBtn
                  icon={<ArrowUUpLeft className="flip" />}
                  className="redo"
                  label={t("tools.redo")}
                  disabled={!editor.canRedo}
                  onClick={editor.redo}
                />
              </>
            )}
            {mode === "check" && !drafting && (
              <IconBtn
                icon={<NotePencil />}
                className="edit-text"
                label={t("draft.edit")}
                onClick={() => {
                  setPanel(null);
                  setDraft(verse.lines.join("\n"));
                }}
              />
            )}
            <IconBtn
              icon={<TrashSimple />}
              className="clear"
              label={t("tools.clear")}
              disabled={drafting ? draft === "" : empty}
              onClick={wipe}
            />
            <Key />
          </Toolbar>
          <p className="sum" role="status">
            {said()}
            {!online && ready && <span>{t("home.offline")}</span>}
          </p>
        </div>
      )}

      <main id="main" ref={box} style={{ "--verse": `${size}px` } as CSSProperties}>
        {mode === null ? (
          <Start
            onMode={toMode}
            onTry={(lines) => {
              editor.replace(lines);
              setMode("live");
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
          <ol className="poem" aria-label={t("mode.live")}>
            {verse.lines.map((text, i) => {
              const id = verse.ids[i] ?? i;
              const blank = text.trim() === "";
              nth = blank ? -1 : nth + 1;
              const here = typing === id;
              return (
                <Misra
                  key={id}
                  id={id}
                  n={nths[i] ?? 0}
                  first={nth % 2 === 0}
                  text={text}
                  placeholder={
                    i === 0 && verse.lines.length === 1 ? t("misra.placeholder") : undefined
                  }
                  typing={here}
                  typed={here ? filled : null}
                  heard={here ? heard : null}
                  view={views.get(id)}
                  cat={cat}
                  accepted={verse.accepted.has(text.trim())}
                  inFree={poem.free !== null}
                  lone={lone}
                  open={panel?.id === id && typeof panel.spot === "number" ? panel.spot : null}
                  width={width}
                  size={size}
                  acts={acts}
                />
              );
            })}
          </ol>
        )}
        <noscript>
          <p>
            <T k="taqti.noscript" />
          </p>
        </noscript>
      </main>

      <Picker
        open={picker}
        poem={poem}
        cat={cat}
        onClose={() => setPicker(false)}
        onPin={(id) => {
          setPicker(false);
          editor.setPin(id);
        }}
      />
      <Pop open={showing} onClose={close} title={panelTitle} anchor={anchor}>
        {panel && view && panel.spot === "report" && (
          // Keyed by the misra: consent and a note given for one text do not
          // carry over to another.
          <ReportPanel
            key={view.text}
            result={view.result}
            metres={cat.metres}
            nameOf={nameOf}
            onClose={close}
          />
        )}
        {panel && view && typeof panel.spot === "number" && (
          <WordPanel
            view={view}
            word={panel.spot}
            onChoose={(reading) => editor.choose(view.text, panel.spot as number, reading)}
            onClose={close}
          />
        )}
      </Pop>
      <Toaster
        position="bottom-center"
        dir={DIRECTION[lang]}
        toastOptions={{ unstyled: true, className: "toast" }}
      />
    </div>
  );
}
