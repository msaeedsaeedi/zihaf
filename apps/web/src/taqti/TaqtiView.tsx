// SPDX-License-Identifier: GPL-2.0-only
// The taqti view (WP-WEB-03, §8 "Web app views"): one calm column. The
// metre pin and the diacritics bar sit above the verse; each line is its
// own field, and its result sits under it: the level, the metre, and the
// grid on demand. Scans run in the engine worker (WP-WEB-02) as the user
// types; the latest request wins, so a result never belongs to old text.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { IslahResult, LineResult, MetreGroup } from "@zihaf/engine";
import "../styles/taqti.css";
import { engine, EngineError } from "../engine/index.ts";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { KEYMAP, phonetic } from "./keyboard.ts";
import { lang, t } from "../i18n/store.ts";
import { LineView, metreName } from "./LineView.tsx";
import {
  DIACRITICS,
  type Doc,
  clearDoc,
  editDoc,
  type Fixes,
  fixedFor,
  insertMark,
  lineInPoem,
  type Notation,
  type Past,
  pinAfterLink,
  poemKey,
  type PoemScan,
  poemScan,
  type PoemSummary,
  poemLines,
  remember,
  resultKey,
  setFix,
  summaryOf,
} from "./model.ts";

const STORE = {
  draft: "zihaf.draft",
  pin: "zihaf.pin",
  notation: "zihaf.notation",
  keyboard: "zihaf.keyboard",
} as const;
/** Typing pauses this long before a scan is sent; the worker is fast, the eye is not. */
const SETTLE_MS = 120;
/**
 * No key for this long and the writer is resting. Only then is a broken line
 * explained and the poem summed up: a half-typed line breaks every metre.
 */
const REST_MS = 1000;
const GROUPS: readonly MetreGroup[] = ["regular", "rubai", "hindi", "zamzama"];

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the view still works for this visit.
  }
}
function loadDraft(): string[] {
  try {
    const v: unknown = JSON.parse(load(STORE.draft) ?? "null");
    if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string")) return v;
  } catch {
    // A damaged draft is dropped.
  }
  return [""];
}

/** What a line shows: its latest result, what that was scanned with, and its diagnosis. */
interface Shown {
  readonly key: string;
  readonly result: LineResult;
  readonly islah: IslahResult | null;
}

export function TaqtiView() {
  // The server renders an empty view; what was stored comes in after
  // hydration, so the first render matches the server's HTML.
  const [doc, setDoc] = useState<Doc>({ lines: [""], ids: [0] });
  const { lines, ids } = doc;
  const [past, setPast] = useState<readonly Past[]>([]);
  const [future, setFuture] = useState<readonly Doc[]>([]);
  const [pin, setPin] = useState<string | null>(null);
  const [notation, setNotation] = useState<Notation>("marks");
  // The phonetic keyboard (FR-UI-02): on by default, as on legacy; a system
  // Urdu keyboard is unaffected, as its keys are not in the map.
  const [phoneticOn, setPhoneticOn] = useState(true);
  const [restored, setRestored] = useState(false);
  const [fixes, setFixes] = useState<Fixes>(new Map());
  /**
   * By the line's ID. A result stays, dimmed, while a newer one is on its
   * way, so nothing the user has open flickers or goes.
   */
  const [shown, setShown] = useState<ReadonlyMap<number, Shown>>(new Map());
  /**
   * The latest scan of the whole poem. Lines keep its metre while a newer
   * scan is on its way; the summary is shown only for the poem it is of.
   */
  const [poem, setPoem] = useState<PoemScan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  /** The line last edited, and whether the writer has paused since. */
  const [edited, setEdited] = useState<number | null>(null);
  const [resting, setResting] = useState(true);
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The last summary, kept in its place until the writer pauses. */
  const held = useRef<{ summary: PoemSummary; breakAt: number | null } | null>(null);
  /** The lines of a scan diagnosed so far. */
  const diagnosed = useRef<{ of: PoemScan | null; ids: Set<number> }>({ of: null, ids: new Set() });
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focusNext = useRef<{ line: number; caret: number } | null>(null);
  const lastFocus = useRef(0);
  const pinId = useId();
  const linked = useRef<string | null>(null);
  const status = engine.status.value;
  const metres = useMemo(
    () => new Map((status.state === "ready" ? status.metres : []).map((m) => [m.id, m])),
    [status],
  );

  useEffect(() => {
    engine.start();
    setDoc((d) => editDoc(d, loadDraft()));
    setPin(load(STORE.pin));
    // A metre page's "scan in this metre" link: /?metre=<id> (WP-WEB-05).
    // Applied once the catalogue is known, so a bad link leaves the pin be.
    linked.current = new URLSearchParams(location.search).get("metre");
    if (linked.current !== null) history.replaceState(null, "", location.pathname);
    setNotation(load(STORE.notation) === "digits" ? "digits" : "marks");
    setPhoneticOn(load(STORE.keyboard) !== "off");
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) save(STORE.draft, JSON.stringify(lines));
  }, [lines, restored]);
  useEffect(() => {
    if (restored) save(STORE.pin, pin);
  }, [pin, restored]);
  useEffect(() => {
    if (restored) save(STORE.notation, notation);
  }, [notation, restored]);
  useEffect(() => {
    if (restored) save(STORE.keyboard, phoneticOn ? "on" : "off");
  }, [phoneticOn, restored]);
  useEffect(() => {
    if (linked.current === null || status.state !== "ready") return;
    const l = linked.current;
    linked.current = null;
    setPin((p) => pinAfterLink(l, p, metres));
  }, [status, metres]);
  // A stored pin the catalogue no longer has is dropped, not sent.
  useEffect(() => {
    if (pin !== null && status.state === "ready" && !metres.has(pin)) setPin(null);
  }, [pin, status, metres]);

  const scanned = useMemo(() => poemLines(lines), [lines]);
  const key = poemKey(scanned, pin, fixes);
  const isCurrent = poem?.key === key;
  const idAt = (at: number): number => ids[at] ?? -1;
  /** What a line of `scan` needs a diagnosis for: it fits nothing, or not its poem's metre. */
  const isBroken = (scan: PoemScan, i: number): boolean =>
    scan.result.free === null &&
    (scan.result.lines[i]?.level === "noFit" || scan.result.outliers.includes(i));

  useEffect(() => {
    if (scanned.length === 0) {
      setShown(new Map());
      setPoem(null);
      return;
    }
    const timer = setTimeout(() => {
      const fixed = fixedFor(scanned, fixes);
      engine
        .run("scanPoem", {
          lines: scanned.map((l) => l.text),
          ...(pin !== null && { metre: pin }),
          ...(fixed.length > 0 && { fixed }),
        })
        .then(({ result }) => {
          const scan = poemScan(scanned, pin, fixes, result);
          setShown((was) => {
            const next = new Map<number, Shown>();
            for (const [i, l] of scanned.entries()) {
              const id = idAt(l.at);
              const old = was.get(id);
              const own = resultKey(l.text, pin, fixes);
              // An open line waits for its diagnosis, so its taqti changes once.
              if (old && old.key !== own && open.has(id) && isBroken(scan, i)) next.set(id, old);
              else
                next.set(id, {
                  key: own,
                  result: result.lines[i] as LineResult,
                  islah: old?.key === own ? old.islah : null,
                });
            }
            return next;
          });
          setPoem(scan);
          setProblem(null);
        })
        .catch((e: unknown) => {
          if (e instanceof EngineError && (e.code === "superseded" || e.code === "cancelled"))
            return;
          setProblem(e instanceof Error ? e.message : String(e));
        });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [scanned, pin, fixes]);

  /** Open, with no diagnosis of its present text: one that has one can wait for a pause. */
  const isWaiting = (id: number, text: string): boolean => {
    const s = shown.get(id);
    return open.has(id) && (s?.key !== resultKey(text, pin, fixes) || s.islah === null);
  };
  // Broken lines are diagnosed one at a time, the open ones at once and the
  // rest when the writer pauses. An edit stops it before its own scan is sent,
  // as the worker runs only the latest request.
  useEffect(() => {
    if (!poem || !isCurrent) return;
    if (diagnosed.current.of !== poem) diagnosed.current = { of: poem, ids: new Set() };
    const done = diagnosed.current.ids;
    const todo = scanned
      .map((l, i) => ({ i, text: l.text, id: idAt(l.at) }))
      .filter((l) => isBroken(poem, l.i) && !done.has(l.id) && (resting || isWaiting(l.id, l.text)))
      .sort((a, b) => Number(open.has(b.id)) - Number(open.has(a.id)));
    let stopped = false;
    void (async () => {
      const fixed = fixedFor(scanned, fixes);
      for (const { i, text, id } of todo) {
        let islah: IslahResult | null = null;
        try {
          islah = (
            await engine.run("islah", {
              lines: scanned.map((l) => l.text),
              focus: i,
              ...(pin !== null && { metre: pin }),
              ...(fixed.length > 0 && { fixed }),
            })
          ).result;
        } catch (e) {
          if (e instanceof EngineError && (e.code === "superseded" || e.code === "cancelled"))
            return;
          // The line keeps its plain result; the scan itself was fine.
        }
        if (stopped) return;
        done.add(id);
        setShown((was) =>
          new Map(was).set(id, {
            key: resultKey(text, pin, fixes),
            result: poem.result.lines[i] as LineResult,
            islah,
          }),
        );
      }
    })();
    return () => {
      stopped = true;
    };
  }, [poem, key, resting, open]);

  useLayoutEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const el = inputs.current[f.line];
    el?.focus();
    el?.setSelectionRange(f.caret, f.caret);
  });

  useEffect(() => () => clearTimeout(restTimer.current), []);

  /** The writer is at work on line `id`. */
  function working(id: number | null): void {
    setEdited(id);
    setResting(false);
    clearTimeout(restTimer.current);
    restTimer.current = setTimeout(() => setResting(true), REST_MS);
  }

  function edit(next: string[], focus?: { line: number; caret: number }): void {
    if (focus) focusNext.current = focus;
    become(editDoc(doc, next), focus?.line);
  }
  function become(after: Doc, line?: number): void {
    setPast(remember(past, doc, after, Date.now()));
    setFuture([]);
    setDoc(after);
    const at = after.lines.findIndex((l, i) => l !== lines[i]);
    working(after.ids[line ?? at] ?? null);
  }

  /** Puts back `to`, with the caret at the end of the first line it changes. */
  function goTo(to: Doc): void {
    const differs = to.lines.findIndex((l, i) => l !== lines[i]);
    const line = differs < 0 ? to.lines.length - 1 : differs;
    focusNext.current = { line, caret: (to.lines[line] ?? "").length };
    setDoc(to);
    working(null);
  }
  function undo(): void {
    const step = past.at(-1);
    if (!step) return;
    setPast(past.slice(0, -1));
    setFuture([...future, doc]);
    goTo(step.doc);
  }
  function redo(): void {
    const step = future.at(-1);
    if (!step) return;
    setFuture(future.slice(0, -1));
    setPast([...past, { doc, at: 0 }]);
    goTo(step);
  }
  function clear(): void {
    focusNext.current = { line: 0, caret: 0 };
    become(clearDoc(doc), 0);
  }

  function onKeyDown(i: number, e: KeyboardEvent): void {
    const el = e.currentTarget as HTMLInputElement;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? start;
    const text = lines[i] ?? "";
    // An Enter that ends an input method's composition is not a new line.
    if (e.isComposing) return;
    // The browser's own undo is lost when a key is mapped or a line is split,
    // and knows one line only, so the view keeps its own.
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k =
        e.code === "KeyZ" ? (e.shiftKey ? "redo" : "undo") : e.code === "KeyY" ? "redo" : "";
      if (k !== "") {
        e.preventDefault();
        if (k === "undo") undo();
        else redo();
        return;
      }
    }
    const typed = phoneticOn ? phonetic(e) : null;
    if (typed !== null) {
      e.preventDefault();
      const r = insertMark(text, start, end, typed);
      edit(
        lines.map((l, j) => (j === i ? r.text : l)),
        { line: i, caret: r.caret },
      );
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      edit([...lines.slice(0, i), text.slice(0, start), text.slice(end), ...lines.slice(i + 1)], {
        line: i + 1,
        caret: 0,
      });
    } else if (e.key === "Backspace" && start === 0 && end === 0 && i > 0) {
      e.preventDefault();
      const prev = lines[i - 1] ?? "";
      edit([...lines.slice(0, i - 1), prev + text, ...lines.slice(i + 1)], {
        line: i - 1,
        caret: prev.length,
      });
    } else if (
      e.key === "Delete" &&
      start === text.length &&
      end === start &&
      i < lines.length - 1
    ) {
      e.preventDefault();
      edit([...lines.slice(0, i), text + (lines[i + 1] ?? ""), ...lines.slice(i + 2)], {
        line: i,
        caret: text.length,
      });
    } else if ((e.key === "ArrowUp" && i > 0) || (e.key === "ArrowDown" && i < lines.length - 1)) {
      e.preventDefault();
      const to = e.key === "ArrowUp" ? i - 1 : i + 1;
      const caret = Math.min(start, (lines[to] ?? "").length);
      inputs.current[to]?.focus();
      inputs.current[to]?.setSelectionRange(caret, caret);
    }
  }

  function onPaste(i: number, e: ClipboardEvent): void {
    const pasted = e.clipboardData?.getData("text/plain") ?? "";
    if (!/[\r\n]/.test(pasted)) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLInputElement;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? start;
    const text = lines[i] ?? "";
    const parts = pasted.split(/\r\n|\r|\n/);
    parts[0] = text.slice(0, start) + (parts[0] ?? "");
    const last = parts.length - 1;
    const caret = (parts[last] ?? "").length;
    parts[last] = (parts[last] ?? "") + text.slice(end);
    edit([...lines.slice(0, i), ...parts, ...lines.slice(i + 1)], { line: i + last, caret });
  }

  function mark(m: string): void {
    const i = lastFocus.current;
    const el = inputs.current[i];
    const text = lines[i] ?? "";
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? start;
    const r = insertMark(text, start, end, m);
    edit(
      lines.map((l, j) => (j === i ? r.text : l)),
      { line: i, caret: r.caret },
    );
  }

  if (scanned.length < 2) held.current = null;
  else if (isCurrent && (resting || held.current === null)) {
    const s = summaryOf(poem, scanned, pin, fixes);
    held.current = s && { summary: s, breakAt: scanned[s.breakAt]?.at ?? null };
  }
  const summary = held.current?.summary ?? null;
  const breakAt = held.current?.breakAt ?? null;
  const viewable = scanned.map((l) => idAt(l.at));
  const allOpen = viewable.length > 0 && viewable.every((id) => open.has(id));
  const family = poem?.result.dominant?.family ?? null;

  return (
    <div class="taqti">
      <div class="taqti-tools">
        <div class="pin">
          <label for={pinId}>{t("pin.label")}</label>
          <select
            id={pinId}
            value={pin ?? ""}
            disabled={status.state !== "ready"}
            onChange={(e) => setPin((e.currentTarget as HTMLSelectElement).value || null)}
          >
            <option value="">{t("pin.auto")}</option>
            {GROUPS.map((g) => (
              <optgroup key={g} label={t(`pin.${g}` as MessageKey)}>
                {[...metres.values()]
                  .filter((m) => m.group === g)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {metreName(m, m.id)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {pin !== null && (
            <button type="button" class="quiet" onClick={() => setPin(null)}>
              {t("pin.clear")}
            </button>
          )}
        </div>
        <div class="marks" role="toolbar" aria-label={t("marks.label")}>
          {DIACRITICS.map((d) => (
            <button
              key={d.key}
              type="button"
              title={t(`marks.${d.key}` as MessageKey)}
              aria-label={t(`marks.${d.key}` as MessageKey)}
              // Keep the caret in the line being written.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => mark(d.mark)}
            >
              <span lang="ur">{`◌${d.mark}`}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          class="keyboard-toggle"
          aria-pressed={phoneticOn}
          title={t("keyboard.hint")}
          onClick={() => setPhoneticOn((on) => !on)}
        >
          {t("keyboard.label")}
        </button>
        <div class="notation" role="group" aria-label={t("notation.label")}>
          {(["marks", "digits"] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={notation === n}
              onClick={() => setNotation(n)}
              dir="ltr"
            >
              {n === "marks" ? "= -" : "2 1"}
            </button>
          ))}
        </div>
      </div>

      {phoneticOn && (
        <details class="keyboard-layout">
          <summary>{t("keyboard.layout")}</summary>
          <ul>
            {Object.entries(KEYMAP).map(([key, urdu]) => (
              // The two Arabic ligatures (U+FDFA, U+FDFD) are many letters wide.
              <li key={key} class={/[\uFDF0-\uFDFF]/u.test(urdu) ? "wide" : undefined}>
                <kbd>{key}</kbd>{" "}
                <span lang="ur">{/\p{M}/u.test(urdu) ? `\u25CC${urdu}` : urdu}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {/* Always here and of one height, so the verse under it never moves. */}
      <div class="status">
        <div class="status-text">
          {status.state === "loading" && <p class="muted">{t("taqti.loading")}</p>}
          {status.state === "failed" && <p class="problem">{t("taqti.failed")}</p>}
          {problem !== null && <p class="problem">{problem}</p>}
          {status.state === "ready" && problem === null && summary && (
            <p class="summary">
              {summary.metreId !== null && (
                <>
                  {t("summary.metre")}{" "}
                  <span class="metre">
                    {metreName(metres.get(summary.metreId), summary.metreId)}
                  </span>
                  {lang.value === "ur" ? "۔ " : ". "}
                </>
              )}
              {summary.foot !== null && (
                <>
                  {t("summary.free")}{" "}
                  <span class="metre">
                    {lang.value === "ur" ? summary.foot.nameUr : summary.foot.nameEn}
                  </span>
                  {lang.value === "ur" ? "۔ " : ". "}
                </>
              )}
              {summary.close && <>{t("summary.close")} </>}
              {summary.none && <>{t("summary.none")} </>}
              {summary.apart && (
                <>
                  {t("summary.apart")} {t("summary.holdBoth")}{" "}
                  {summary.apartIn.map((id) => (
                    <button key={id} type="button" class="quiet" onClick={() => setPin(id)}>
                      {metreName(metres.get(id), id)}
                    </button>
                  ))}
                </>
              )}
              {summary.withZers && (
                <span class="with-zers">
                  {t("summary.withZers")}{" "}
                  <span class="metre">
                    {metreName(metres.get(summary.withZers.metreId), summary.withZers.metreId)}
                  </span>{" "}
                  ({formatNumber(summary.withZers.lines, lang.value)}/
                  {formatNumber(summary.withZers.of, lang.value)})
                  {lang.value === "ur" ? "۔ " : ". "}
                </span>
              )}
              {summary.allFit && t("summary.allFit")}
              {breakAt !== null && (
                <>
                  {t(
                    summary.foot !== null
                      ? "summary.breakFoot"
                      : summary.metreId === null
                        ? "summary.break"
                        : "summary.breakPoem",
                  )}{" "}
                  <a
                    href={`#line-${breakAt}`}
                    onClick={(e) => {
                      e.preventDefault();
                      inputs.current[breakAt]?.focus();
                    }}
                  >
                    {t("taqti.line")} {formatNumber(breakAt + 1, lang.value)}
                  </a>
                </>
              )}
            </p>
          )}
        </div>
        <div class="status-actions">
          <button
            type="button"
            class="quiet"
            disabled={viewable.length === 0}
            onClick={() => setOpen(new Set(allOpen ? [] : viewable))}
          >
            {t(allOpen ? "taqti.hideAll" : "taqti.showAll")}
          </button>
          <button type="button" class="quiet" disabled={past.length === 0} onClick={undo}>
            {t("taqti.undo")}
          </button>
          <button type="button" class="quiet" disabled={future.length === 0} onClick={redo}>
            {t("taqti.redo")}
          </button>
          {/* No "are you sure": Undo, beside it, brings the verse back. */}
          <button
            type="button"
            class="quiet"
            disabled={lines.every((l) => l === "")}
            onClick={clear}
          >
            {t("taqti.clear")}
          </button>
        </div>
      </div>

      <ol class="lines" aria-label={t("taqti.editor")}>
        {lines.map((text, i) => {
          const id = idAt(i);
          const s = text.trim() === "" ? undefined : shown.get(id);
          const inPoem = lineInPoem(poem, i, s?.result.input ?? text);
          return (
            <li key={id} id={`line-${i}`}>
              <input
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                class="line"
                dir="rtl"
                lang="ur"
                value={text}
                placeholder={i === 0 ? t("taqti.placeholder") : undefined}
                aria-label={`${t("taqti.line")} ${formatNumber(i + 1, lang.value)}`}
                onInput={(e) =>
                  edit(
                    lines.map((l, j) =>
                      j === i ? (e.currentTarget as HTMLInputElement).value : l,
                    ),
                  )
                }
                onFocus={() => {
                  lastFocus.current = i;
                }}
                onKeyDown={(e) => onKeyDown(i, e)}
                onPaste={(e) => onPaste(i, e)}
              />
              {s === undefined ? (
                // Holds the result's place, so a first letter moves nothing.
                <div class="result pending" aria-hidden="true" />
              ) : (
                <LineView
                  result={s.result}
                  islah={s.islah}
                  stale={s.key !== resultKey(text, pin, fixes)}
                  typing={!resting && edited === id}
                  metres={metres}
                  family={family}
                  off={inPoem.off}
                  free={inPoem.free}
                  inFree={(poem?.result.free ?? null) !== null}
                  zer={inPoem.zer}
                  onZer={(next) =>
                    edit(
                      lines.map((l, j) => (j === i ? next : l)),
                      { line: i, caret: next.length },
                    )
                  }
                  notation={notation}
                  open={open.has(id)}
                  onToggle={() => {
                    setOpen((o) => {
                      const next = new Set(o);
                      if (!next.delete(id)) next.add(id);
                      return next;
                    });
                  }}
                  onFix={(word, reading) => {
                    // The words on screen may be of an older text than the line's.
                    if (s.result.input === text) setFixes((f) => setFix(f, text, word, reading));
                  }}
                  onAuto={() => setFixes((f) => new Map([...f].filter(([line]) => line !== text)))}
                  fixed={fixes.get(s.result.input)}
                  pin={pin}
                  onPin={setPin}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
