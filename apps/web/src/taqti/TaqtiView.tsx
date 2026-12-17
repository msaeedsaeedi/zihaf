// SPDX-License-Identifier: GPL-2.0-only
// The taqti view (WP-WEB-03, §8 "Web app views"): one calm column. The
// metre pin and the diacritics bar sit above the verse; each line is its
// own field, and its result sits under it: the level, the metre, and the
// grid on demand. Scans run in the engine worker (WP-WEB-02) as the user
// types; the latest request wins, so a result never belongs to old text.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  FreeLine,
  LineResult,
  MetreEntry,
  MetreGroup,
  MetreMatchResult,
  MissingZerLine,
} from "@zihaf/engine";
import "../styles/taqti.css";
import { engine, EngineError } from "../engine/index.ts";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { KEYMAP, phonetic } from "./keyboard.ts";
import { ReportPanel } from "../report/ReportPanel.tsx";
import { lang, t } from "../i18n/store.ts";
import {
  type Cell,
  DIACRITICS,
  distinctMatches,
  type Fixes,
  fixedFor,
  freeGrid,
  type Grid,
  grid,
  guessedWords,
  insertMark,
  keepFixes,
  lineInPoem,
  zerPhrases,
  pinAfterLink,
  type Notation,
  poemFirst,
  type PoemScan,
  poemScan,
  poemLines,
  resultKey,
  setFix,
  showWeight,
  showWeights,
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

const metreName = (m: MetreEntry | undefined, id: string): string =>
  m === undefined ? id : lang.value === "ur" ? m.nameUr : m.nameEn;

export function TaqtiView() {
  // The server renders an empty view; what was stored comes in after
  // hydration, so the first render matches the server's HTML.
  const [lines, setLines] = useState<string[]>([""]);
  const [pin, setPin] = useState<string | null>(null);
  const [notation, setNotation] = useState<Notation>("marks");
  // The phonetic keyboard (FR-UI-02): on by default, as on legacy; a system
  // Urdu keyboard is unaffected, as its keys are not in the map.
  const [phoneticOn, setPhoneticOn] = useState(true);
  const [restored, setRestored] = useState(false);
  const [fixes, setFixes] = useState<Fixes>(new Map());
  /** Results by `resultKey`: text, pin and the line's own choices. */
  const [results, setResults] = useState<ReadonlyMap<string, LineResult>>(new Map());
  /**
   * The latest result for each text, whatever it was scanned with: shown
   * dimmed while a pin or a choice is being rescanned, so the grid and its
   * open word stay in place instead of flickering away.
   */
  const [last, setLast] = useState<ReadonlyMap<string, LineResult>>(new Map());
  /**
   * The latest scan of the whole poem. Lines keep its metre while a newer
   * scan is on its way; the summary is shown only for the poem it is of.
   */
  const [poem, setPoem] = useState<PoemScan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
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
    setLines(loadDraft());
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
  useEffect(() => setFixes((f) => keepFixes(f, scanned)), [scanned]);

  useEffect(() => {
    if (scanned.length === 0) {
      setResults(new Map());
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
          setResults(
            new Map(
              scanned.map((l, i) => [resultKey(l.text, pin, fixes), result.lines[i] as LineResult]),
            ),
          );
          setLast(new Map(scanned.map((l, i) => [l.text, result.lines[i] as LineResult])));
          setPoem(poemScan(scanned, pin, fixes, result));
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

  useLayoutEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const el = inputs.current[f.line];
    el?.focus();
    el?.setSelectionRange(f.caret, f.caret);
  });

  function edit(next: string[], focus?: { line: number; caret: number }): void {
    if (focus) focusNext.current = focus;
    setLines(next.length === 0 ? [""] : next);
  }

  function onKeyDown(i: number, e: KeyboardEvent): void {
    const el = e.currentTarget as HTMLInputElement;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? start;
    const text = lines[i] ?? "";
    // An Enter that ends an input method's composition is not a new line.
    if (e.isComposing) return;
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
      focusNext.current = { line: to, caret: Math.min(start, (lines[to] ?? "").length) };
      setLines([...lines]);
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

  const current = (text: string): LineResult | undefined =>
    results.get(resultKey(text, pin, fixes));
  const summary = summaryOf(poem, scanned, pin, fixes);
  const breakLine = summary && scanned[summary.breakAt];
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
      {status.state === "loading" && <p class="muted">{t("taqti.loading")}</p>}
      {status.state === "failed" && <p class="problem">{t("taqti.failed")}</p>}
      {problem !== null && <p class="problem">{problem}</p>}

      {summary && (
        // An edit takes the summary away until the new scan, so the pause of
        // `after-pause` starts again with each.
        <p class={`summary${summary.apart ? " after-pause" : ""}`}>
          {summary.metreId !== null && (
            <>
              {t("summary.metre")}{" "}
              <span class="metre">{metreName(metres.get(summary.metreId), summary.metreId)}</span>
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
          {summary.apart && <>{t("summary.apart")} </>}
          {summary.withZers && (
            <span class="with-zers">
              {t("summary.withZers")}{" "}
              <span class="metre">
                {metreName(metres.get(summary.withZers.metreId), summary.withZers.metreId)}
              </span>{" "}
              ({formatNumber(summary.withZers.lines, lang.value)}/
              {formatNumber(summary.withZers.of, lang.value)}){lang.value === "ur" ? "۔ " : ". "}
            </span>
          )}
          {summary.allFit && t("summary.allFit")}
          {breakLine && (
            <>
              {t(
                summary.foot !== null
                  ? "summary.breakFoot"
                  : summary.metreId === null
                    ? "summary.break"
                    : "summary.breakPoem",
              )}{" "}
              <a
                href={`#line-${breakLine.at}`}
                onClick={(e) => {
                  e.preventDefault();
                  inputs.current[breakLine.at]?.focus();
                }}
              >
                {t("taqti.line")} {formatNumber(breakLine.at + 1, lang.value)}
              </a>
            </>
          )}
        </p>
      )}

      <ol class="lines" aria-label={t("taqti.editor")}>
        {lines.map((text, i) => {
          const r = text.trim() === "" ? undefined : current(text);
          const inPoem = lineInPoem(poem, i, text);
          return (
            <li key={i} id={`line-${i}`}>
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
                  setLines(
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
              {text.trim() !== "" &&
                ((r ?? last.get(text)) === undefined ? (
                  <p class="result pending" aria-hidden="true">
                    …
                  </p>
                ) : (
                  <LineView
                    text={text}
                    result={(r ?? last.get(text)) as LineResult}
                    stale={r === undefined}
                    metres={metres}
                    family={family}
                    off={inPoem.off}
                    free={inPoem.free}
                    zer={inPoem.zer}
                    onZer={(next) => {
                      edit(
                        lines.map((l, j) => (j === i ? next : l)),
                        { line: i, caret: next.length },
                      );
                    }}
                    inFree={(poem?.result.free ?? null) !== null}
                    notation={notation}
                    open={open.has(text)}
                    onToggle={() => {
                      setOpen((o) => {
                        const next = new Set(o);
                        if (!next.delete(text)) next.add(text);
                        return next;
                      });
                    }}
                    onFix={(word, reading) => setFixes((f) => setFix(f, text, word, reading))}
                    fixed={fixes.get(text)}
                  />
                ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface LineProps {
  /** Scanned with another pin or other choices; the new result is on its way. */
  readonly stale: boolean;
  readonly text: string;
  readonly result: LineResult;
  readonly metres: ReadonlyMap<string, MetreEntry>;
  /** The poem's metre family (R-POEM-010), and whether this line is off it. */
  readonly family: string | null;
  readonly off: boolean;
  /** The line as free verse, and whether the poem is (R-POEM-030). */
  readonly free: FreeLine | null;
  readonly inFree: boolean;
  /** The izafat marks the line may lack (R-ISL-050), and a way to put them in. */
  readonly zer: MissingZerLine | null;
  readonly onZer: (text: string) => void;
  readonly notation: Notation;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onFix: (word: number, reading: number | null) => void;
  readonly fixed: ReadonlyMap<number, number> | undefined;
}

/** One line's result: one plain message, details on demand (calm, §8). */
function LineView(p: LineProps) {
  const [shown, setShown] = useState(0);
  const [reporting, setReporting] = useState(false);
  // A line of free verse is read in the poem's foot alone: that it also has
  // the length of some metre says nothing.
  const matches = p.free
    ? []
    : distinctMatches(poemFirst(p.result.matches, p.family), (id) =>
        metreName(p.metres.get(id), id),
      );
  const match: MetreMatchResult | undefined = matches[shown] ?? matches[0];
  useEffect(() => setShown(0), [p.result, p.family]);
  const level = p.free?.level ?? p.result.level;
  const reason =
    p.result.diagnostics.find((d) => d.severity === "error") ?? p.result.diagnostics[0];
  const guessed = guessedWords(p.result);
  const g = p.free
    ? freeGrid(p.result, p.free)
    : match
      ? grid(p.result, match, p.metres.get(match.metreId))
      : null;
  return (
    // data-input names the text this result is for: the browser checks
    // (WP-QA-04) time a keystroke to its own result, not an older one.
    <div
      class={`result ${level}${p.stale ? " stale" : ""}`}
      aria-busy={p.stale}
      data-input={p.result.input}
    >
      <p class="level">
        <span class="badge" aria-hidden="true">
          {level === "fits" ? "✓" : level === "noFit" ? "✗" : level === "notSure" ? "?" : "–"}
        </span>
        <span>{t(`level.${level}` as MessageKey)}</span>
        {match && (
          <span class="metre">{metreName(p.metres.get(match.metreId), match.metreId)}</span>
        )}
        {p.off && match && (
          // It fits a metre, so its level alone would not say what is wrong.
          <span class="off-poem">{t(p.inFree ? "result.offFoot" : "result.offPoem")}</span>
        )}
        {level === "notChecked" && reason && guessed.length === 0 && (
          <span class="reason" lang="en" dir="ltr">
            {reason.message.en}
            {reason.span && ` (${p.text.slice(reason.span.start, reason.span.end)})`}
          </span>
        )}
        {guessed.length > 0 && (
          // FR-TAQ-07: a guessed word is named without opening the grid.
          <span class="guessed">
            {t("result.guessed")} <bdi lang="ur">{guessed.join("، ")}</bdi>
          </span>
        )}
        {g && (
          <button type="button" class="quiet" aria-expanded={p.open} onClick={p.onToggle}>
            {p.open ? t("result.hide") : t("result.show")}
          </button>
        )}
        {/* FR-REP-01: a quiet way to say a result is wrong (WP-WEB-08). */}
        <button
          type="button"
          class="quiet"
          aria-expanded={reporting}
          onClick={() => setReporting(!reporting)}
        >
          {t("report.open")}
        </button>
      </p>
      {p.zer && !p.stale && (
        // A half-typed line can look as if it lacked a mark, so this waits
        // for a pause. Nothing is changed until the writer asks.
        <p key={p.zer.text} class="zer">
          {t("zer.maybe")} <bdi lang="ur">{zerPhrases(p.result, p.zer).join("، ")}</bdi>
          <button
            type="button"
            class="quiet"
            // Several lines may have this button: its name says which words.
            aria-label={`${t("zer.add")}: ${zerPhrases(p.result, p.zer).join("، ")}`}
            onClick={() => p.zer && p.onZer(p.zer.text)}
          >
            {t("zer.add")}
          </button>
        </p>
      )}
      {p.open && matches.length > 1 && (
        <p class="also">
          {t("result.also")}{" "}
          {matches.map((m, i) => (
            <button
              key={m.metreId}
              type="button"
              class="quiet"
              aria-pressed={i === shown}
              onClick={() => setShown(i)}
            >
              {metreName(p.metres.get(m.metreId), m.metreId)}
            </button>
          ))}
        </p>
      )}
      {p.open && g && (
        <GridView
          grid={g}
          result={p.result}
          notation={p.notation}
          onFix={p.onFix}
          fixed={p.fixed}
          example={match && p.metres.get(match.metreId)?.examples[0]}
        />
      )}
      {reporting && (
        // Keyed by the line: consent and a note given for one text do not
        // carry over to an edited line.
        <ReportPanel
          key={p.result.input}
          result={p.result}
          metres={p.metres}
          nameOf={(id) => metreName(p.metres.get(id), id)}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}

interface GridProps {
  readonly grid: Grid;
  readonly result: LineResult;
  readonly notation: Notation;
  readonly onFix: (word: number, reading: number | null) => void;
  readonly fixed: ReadonlyMap<number, number> | undefined;
  readonly example: string | undefined;
}

/** Words over syllable cells, feet as bands; a tap opens the word (FR-TAQ-02, -03, -06). */
function GridView(p: GridProps) {
  const [word, setWord] = useState<number | null>(null);
  // Radios are grouped by name across the document: one name per grid.
  const group = useId();
  // A word that adds no syllable (a joined و) is shown with the word before it.
  const shown = p.grid.words.filter((w) => w.cells.length > 0);
  const label = (w: (typeof shown)[number]): string => {
    const joined = p.grid.words.filter(
      (x) =>
        x.word > w.word &&
        x.cells.length === 0 &&
        !shown.some((s) => s.word > w.word && s.word < x.word),
    );
    return [w.surface, ...joined.map((x) => x.surface)].join(" ");
  };
  const explain = (c: Cell): string =>
    [
      c.weight === "=" ? t("cell.long") : c.weight === "-" ? t("cell.short") : t("cell.open"),
      ...(c.flexible && c.weight !== null ? [t("cell.flexible")] : []),
      ...(c.joined ? [t("cell.joined")] : []),
      ...(c.byRule ? [t("cell.byRule")] : []),
    ].join(" · ");
  // Without letters on the whole line the row would be empty.
  const spelt = p.grid.words.some((w) => w.cells.some((c) => c.letters !== null));
  const open = word === null ? undefined : p.grid.words[word];
  const analysis = word === null ? undefined : p.result.words[word];
  return (
    <div class="grid-wrap">
      <div class="grid" dir="rtl">
        {shown.map((w) => {
          const from = (w.cells[0]?.at ?? 0) + 1;
          const to = (w.cells[w.cells.length - 1]?.at ?? 0) + 2;
          return (
            <button
              key={`w${w.word}`}
              type="button"
              class={`word${w.readings > 1 ? " ambiguous" : ""}${w.guessed ? " guessed" : ""}${word === w.word ? " active" : ""}`}
              style={{ gridColumn: `${from} / ${to}`, gridRow: 1 }}
              aria-expanded={word === w.word}
              onClick={() => setWord(word === w.word ? null : w.word)}
              lang="ur"
            >
              {label(w)}
            </button>
          );
        })}
        {shown.flatMap((w) =>
          w.cells.map((c) => (
            <button
              key={`c${c.at}`}
              type="button"
              class={`cell ${c.weight === "=" ? "long" : c.weight === "-" ? "short" : "open"}${c.flexible ? " flexible" : ""}`}
              style={{ gridColumn: c.at + 1, gridRow: 2 }}
              title={explain(c)}
              // The word's button opens the same panel, which lists each
              // cell's explanation; cells are not tab stops of their own.
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => setWord(w.word)}
            >
              {spelt && (
                <span class={`letters${c.byRule ? " by-rule" : ""}`} lang="ur">
                  {c.letters}
                </span>
              )}
              <span dir="ltr">{showWeight(c.weight, p.notation)}</span>
            </button>
          )),
        )}
        {p.grid.feet.map((f, i) => (
          <span
            key={`f${i}`}
            class="foot"
            style={{ gridColumn: `${f.first + 1} / ${f.last + 2}`, gridRow: 3 }}
            lang={lang.value}
          >
            {lang.value === "ur" ? f.nameUr : f.nameEn}
            {f.broken && " …"}
          </span>
        ))}
      </div>
      {open && analysis && (
        <div class="word-panel">
          <p class="word-title" lang="ur">
            {analysis.surface}
          </p>
          <ol class="cells" dir="ltr">
            {open.cells.map((c) => (
              <li key={c.at}>
                <span class="wt">{showWeight(c.weight, p.notation)}</span>{" "}
                {c.letters !== null && (
                  <span class="letters" lang="ur" dir="rtl">
                    {c.letters}
                  </span>
                )}{" "}
                <span lang={lang.value} dir="auto">
                  {explain(c)}
                </span>
              </li>
            ))}
          </ol>
          {open.guessed && <p class="muted">{t("word.guessed")}</p>}
          {open.cells.some((c) => c.byRule) && <p class="muted">{t("word.byRule")}</p>}
          {open.readings > 1 && <p class="muted">{t("word.ambiguous")}</p>}
          {open.readings > 1 && (
            <fieldset>
              <legend>{t("word.readings")}</legend>
              <label>
                <input
                  type="radio"
                  name={`${group}-${open.word}`}
                  checked={p.fixed?.get(open.word) === undefined}
                  onChange={() => p.onFix(open.word, null)}
                />
                {t("word.auto")}
              </label>
              {analysis.readings.map((r, k) => (
                <label key={k}>
                  <input
                    type="radio"
                    name={`${group}-${open.word}`}
                    checked={p.fixed?.get(open.word) === k}
                    onChange={() => p.onFix(open.word, k)}
                  />
                  <span dir="ltr" class={k === open.reading ? "used" : undefined}>
                    {showWeights(r.weights, p.notation)}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {open.rules.length > 0 && (
            <p class="rules">
              {t("word.rules")}:{" "}
              <span dir="ltr" lang="en">
                {open.rules.join(", ")}
              </span>
            </p>
          )}
          <button type="button" class="quiet" onClick={() => setWord(null)}>
            {t("word.close")}
          </button>
        </div>
      )}
      {p.example !== undefined && (
        <p class="example">
          {t("metre.example")}: <span lang="ur">{p.example}</span>
        </p>
      )}
    </div>
  );
}
