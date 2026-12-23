// SPDX-License-Identifier: GPL-2.0-only
// One line's result in the taqti view (§8 "Web app views", FR-ISL-02, FR-TAQ-02,
// -03, -06): a head of fixed height that says one plain thing, and on demand
// the taqti. Every line with a word of known weight has a taqti: one that
// breaks its metre shows where, so a result is never a dead end.
import { useEffect, useId, useState } from "preact/hooks";
import type {
  Candidate,
  FreeLine,
  ImpliedIzafat,
  IslahResult,
  LineResult,
  MetreEntry,
} from "@zihaf/engine";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { lang, t } from "../i18n/store.ts";
import { ReportPanel } from "../report/ReportPanel.tsx";
import {
  type Break,
  breaks,
  brokenGrid,
  type Cell,
  distinctMatches,
  freeGrid,
  type Grid,
  grid,
  guessedWords,
  type Notation,
  plainGrid,
  poemFirst,
  showWeight,
  showWeights,
  suspects,
  zerPhrases,
} from "./model.ts";

export const metreName = (m: MetreEntry | undefined, id: string): string =>
  m === undefined ? id : lang.value === "ur" ? m.nameUr : m.nameEn;

const listed = (words: readonly string[]): string => words.join("، ");

const BREAK_KEY = (b: Break): MessageKey =>
  b.edit === "del"
    ? "break.extra"
    : b.edit === "ins"
      ? b.needs === "="
        ? "break.noLong"
        : "break.noShort"
      : b.needs === "="
        ? "break.beLong"
        : "break.beShort";

/** The islah lists up to ten metres; past the first few they are far and rare. */
const NEAR_SHOWN = 3;

interface LineProps {
  readonly result: LineResult;
  /** What breaks the line (R-ISL-010); null until it is known, or with nothing broken. */
  readonly islah: IslahResult | null;
  /** The result is for an older text, pin or choice; the new one is on its way. */
  readonly stale: boolean;
  /** The line is being written: a half-typed line breaks every metre, so nothing is claimed yet. */
  readonly typing: boolean;
  readonly metres: ReadonlyMap<string, MetreEntry>;
  /** The poem's metre family (R-POEM-010), and whether this line is off it. */
  readonly family: string | null;
  readonly off: boolean;
  /** The line as free verse, and whether the poem is (R-POEM-030). */
  readonly free: FreeLine | null;
  readonly inFree: boolean;
  /** Puts in the izafat marks the reading on screen supplies (R-CRW-012). */
  readonly onZer: (text: string) => void;
  readonly notation: Notation;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onFix: (word: number, reading: number | null) => void;
  /** Takes back every reading chosen on the line. */
  readonly onAuto: () => void;
  readonly fixed: ReadonlyMap<number, number> | undefined;
  readonly pin: string | null;
  /** Holds the whole verse to a metre. */
  readonly onPin: (metre: string) => void;
}

/** A metre the line can be shown in: one it fits, or one it comes near. */
interface Choice {
  readonly id: string;
  readonly candidate: Candidate | null;
  /** The izafats it reads though no mark is typed (R-CRW-012). */
  readonly izafat: ImpliedIzafat | null;
  readonly grid: () => Grid | null;
}

export function LineView(p: LineProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const { result } = p;
  useEffect(() => setPicked(null), [result.input, p.family, p.pin]);

  const level = p.free?.level ?? result.level;
  // A line in another metre than its poem's is broken too, for the poem.
  const broken = level === "noFit" || p.off;
  // A line of free verse is read in the poem's foot alone: that it also has
  // the length of some metre says nothing.
  const matches = p.free
    ? []
    : distinctMatches(poemFirst(result.matches, p.family), (id) => metreName(p.metres.get(id), id));
  const fits: Choice[] = matches.map((m) => ({
    id: m.metreId,
    candidate: null,
    izafat: m.impliedIzafat,
    grid: () => grid(result, m, p.metres.get(m.metreId)),
  }));
  const near: Choice[] = broken
    ? distinctMatches(p.islah?.candidates ?? [], (id) => metreName(p.metres.get(id), id))
        .slice(0, NEAR_SHOWN)
        .map((c) => ({
          id: c.metreId,
          candidate: c,
          izafat: c.impliedIzafat,
          grid: () => brokenGrid(result, c),
        }))
    : [];
  const choices = [...near, ...fits.filter((f) => !near.some((n) => n.id === f.id))];
  const choice = choices.find((c) => c.id === picked) ?? choices[0];
  const shown = p.open
    ? ((p.free ? freeGrid(result, p.free) : choice?.grid()) ?? plainGrid(result, p.fixed))
    : null;
  const viewable = result.words.some((w) => w.readings.length > 0);

  const reason = result.diagnostics.find((d) => d.severity === "error") ?? result.diagnostics[0];
  const guessed = guessedWords(result);
  const first = near[0]?.candidate;
  // With no metre settled the first candidate is right too seldom to name a
  // word by (generated-corpora.md, "Islah"): the head says only that it fails.
  const look = broken && first && p.islah?.basis !== "line" ? suspects(result, first) : [];
  // Of the metre on screen, and not of a guess at a broken line's.
  const izafat = p.free || choice?.candidate ? null : (choice?.izafat ?? null);
  const zer = izafat && !p.stale && !p.typing ? zerPhrases(result, izafat) : null;
  const verdict: MessageKey =
    p.off && level !== "noFit"
      ? p.inFree
        ? "result.offFoot"
        : "result.offPoem"
      : (`level.${level}` as MessageKey);
  const quiet = (id: string): string => metreName(p.metres.get(id), id);

  const choose = (xs: readonly Choice[]) =>
    xs.map((c) => (
      <button
        key={c.id}
        type="button"
        class="quiet"
        aria-pressed={c.id === choice?.id}
        onClick={() => setPicked(c.id)}
      >
        {quiet(c.id)}
      </button>
    ));

  return (
    // data-input names the text this result is for: the browser checks
    // (WP-QA-04) time a keystroke to its own result, not an older one.
    <div
      class={`result ${broken ? "broken" : level}${p.stale ? " stale" : ""}${p.typing ? " typing" : ""}`}
      aria-busy={p.stale}
      data-input={result.input}
    >
      <div class="head">
        <p class="level">
          <span class="badge" aria-hidden="true">
            {broken ? "✗" : level === "fits" ? "✓" : level === "notSure" ? "?" : "–"}
          </span>{" "}
          <span class="verdict">{t(verdict)}</span>{" "}
          {zer && (
            // Nothing is changed until the writer asks.
            <span class="cause">
              {t("zer.maybe")} <bdi lang="ur">{listed(zer)}</bdi>
            </span>
          )}
          {broken ? (
            look.length > 0 &&
            !p.typing && (
              <span class="cause">
                · {t("result.look")} <bdi lang="ur">{look.join(` ${t("result.or")} `)}</bdi>
              </span>
            )
          ) : guessed.length > 0 ? (
            // FR-TAQ-07: a guessed word is named without opening the grid.
            <span class="guessed">
              {t("result.guessed")} <bdi lang="ur">{listed(guessed)}</bdi>
            </span>
          ) : level === "notChecked" && reason ? (
            <span class="reason" lang="en" dir="ltr">
              {reason.message.en}
              {reason.span && ` (${result.input.slice(reason.span.start, reason.span.end)})`}
            </span>
          ) : (
            fits[0] && <span class="metre">{quiet(fits[0].id)}</span>
          )}
        </p>
        <p class="actions">
          {zer && (
            <button
              type="button"
              class="quiet"
              // Several lines may have this button: its name says which words.
              aria-label={`${t("zer.add")}: ${listed(zer)}`}
              onClick={() => izafat && p.onZer(izafat.text)}
            >
              {t("zer.add")}
            </button>
          )}
          {viewable && (
            <button type="button" class="quiet" aria-expanded={p.open} onClick={p.onToggle}>
              {t(p.open ? "result.hide" : broken ? "result.where" : "result.show")}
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
      </div>
      {p.open && shown && (
        <div class="detail">
          {p.fixed && p.fixed.size > 0 && (
            <p class="chosen">
              {t("word.chosen")}{" "}
              <bdi lang="ur">
                {listed([...p.fixed.keys()].map((w) => result.words[w]?.surface ?? ""))}
              </bdi>
              <button type="button" onClick={p.onAuto}>
                {t("word.undoChoice")}
              </button>
            </p>
          )}
          {near.length > 0 && (
            <p class="also">
              {t(`basis.${p.islah?.basis ?? "line"}` as MessageKey)} {choose(near)}
            </p>
          )}
          {fits.length > (broken ? 0 : 1) && (
            <p class="also">
              {t(broken ? "result.fitsOwn" : "result.also")} {choose(fits)}
            </p>
          )}
          {choice?.candidate && (
            <ul class="breaks">
              {breaks(result, choice.candidate).map((b, i) => (
                <li key={i}>
                  <bdi lang="ur">{b.word}</bdi> {t(BREAK_KEY(b))}
                  {b.times > 1 && ` (×${formatNumber(b.times, lang.value)})`}
                </li>
              ))}
              {choice.candidate.ties.length > 0 && (
                // Another word put right would mend the line as cheaply (R-ISL-030).
                <li class="muted">
                  {t("break.orIn")}{" "}
                  <bdi lang="ur">{listed(suspects(result, choice.candidate).slice(1))}</bdi>
                </li>
              )}
              {choice.candidate.impliedIzafat && (
                <li class="muted">
                  {t("zer.maybe")}{" "}
                  <bdi lang="ur">{listed(zerPhrases(result, choice.candidate.impliedIzafat))}</bdi>
                </li>
              )}
              <li class="muted">{t("break.guess")}</li>
            </ul>
          )}
          {broken && !p.free && !choice && <p class="muted">{t("break.unknown")}</p>}
          <GridView
            key={result.input}
            grid={shown}
            result={result}
            notation={p.notation}
            onFix={p.onFix}
            fixed={p.fixed}
            example={choice && p.metres.get(choice.id)?.examples[0]}
          />
          {choice && p.pin === null && (
            <button type="button" class="quiet" onClick={() => p.onPin(choice.id)}>
              {t("result.hold")}: {quiet(choice.id)}
            </button>
          )}
        </div>
      )}
      {reporting && (
        // Keyed by the line: consent and a note given for one text do not
        // carry over to an edited line.
        <ReportPanel
          key={result.input}
          result={result}
          metres={p.metres}
          nameOf={quiet}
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
      ...(c.edit === "ins"
        ? [t(c.needs === "=" ? "cell.noLong" : "cell.noShort")]
        : [
            c.weight === "=" ? t("cell.long") : c.weight === "-" ? t("cell.short") : t("cell.open"),
          ]),
      ...(c.edit === "del" ? [t("cell.extra")] : []),
      ...(c.edit === "sub" ? [t(c.needs === "=" ? "cell.beLong" : "cell.beShort")] : []),
      ...(c.flexible && c.weight !== null ? [t("cell.flexible")] : []),
      ...(c.joined ? [t("cell.joined")] : []),
      ...(c.byRule ? [t("cell.byRule")] : []),
    ].join(" · ");
  // Without letters on the whole line the row would be empty.
  const spelt = p.grid.words.some((w) => w.cells.some((c) => c.letters !== null));
  const open = word === null ? undefined : p.grid.words[word];
  const analysis = word === null ? undefined : p.result.words[word];
  const weight = (c: Cell) => (
    // Never colour alone (§10): a wrong weight is struck out, beside the one
    // the metre needs, and each break has its own sign.
    <span class="weight" dir="ltr">
      {c.edit === "ins" ? (
        <>+{showWeight(c.needs, p.notation)}</>
      ) : c.edit === null ? (
        showWeight(c.weight, p.notation)
      ) : (
        <>
          <s>{showWeight(c.weight, p.notation)}</s>
          {c.edit === "del" ? "×" : `→${showWeight(c.needs, p.notation)}`}
        </>
      )}
    </span>
  );
  return (
    <div class="grid-wrap">
      {/* The grid scrolls on a narrow screen; the word's panel under it does not. */}
      <div class="grid-scroll">
        <div class="grid" dir="rtl">
          {shown.map((w) => {
            const from = (w.cells[0]?.at ?? 0) + 1;
            const to = (w.cells[w.cells.length - 1]?.at ?? 0) + 2;
            return (
              <button
                key={`w${w.word}`}
                type="button"
                class={`word${w.cells.some((c) => c.edit) ? " at-fault" : ""}${w.readings > 1 ? " ambiguous" : ""}${w.guessed ? " guessed" : ""}${word === w.word ? " active" : ""}`}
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
                class={`cell ${c.weight === "=" ? "long" : c.weight === "-" ? "short" : "open"}${c.flexible ? " flexible" : ""}${c.edit ? ` edit ${c.edit}` : ""}`}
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
                {weight(c)}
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
      </div>
      {open && analysis && (
        <div class="word-panel">
          <p class="word-title" lang="ur">
            {analysis.surface}
          </p>
          <ol class="cells" dir="ltr">
            {open.cells.map((c) => (
              <li key={c.at}>
                <span class="wt">{weight(c)}</span>{" "}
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
