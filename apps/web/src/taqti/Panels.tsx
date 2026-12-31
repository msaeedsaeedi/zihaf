// SPDX-License-Identifier: GPL-2.0-only
// What opens on a word (#142), and a word that stands alone.
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Info, User, X } from "@phosphor-icons/react";
import { useState } from "react";
import type { WordAnalysis } from "@zihaf/engine";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useNotation, useTexts } from "../prefs.ts";
import { Btn, glyph, IconBtn } from "../ui/controls.tsx";
import { breakText } from "./faults.ts";
import type { Weight } from "./model.ts";
import { type Choices, chosenWeight, isEverywhere, MAX_WORDS } from "./own.ts";
import { OwnWeight } from "./OwnWeight.tsx";
import { kindOf, useVerdict } from "./Verdict.tsx";
import { suppliedCols } from "./Rack.tsx";
import { phraseOf, phraseText, type View } from "./view.ts";
import { type OnAnswer, Zers } from "./ZerAnswer.tsx";

type Reading = WordAnalysis["readings"][number];
const lettersOf = (r: Reading, surface: string): readonly string[] | null =>
  r.syllables ?? r.ruleSyllables ?? (r.weights.length === 1 ? [surface] : null);

/** One reading of a word: its sounds, with their letters where they are known. */
function Sounds(p: {
  readonly reading: Reading;
  readonly surface: string;
  readonly named?: boolean;
}) {
  const { t } = useTexts();
  const notation = useNotation();
  const letters = lettersOf(p.reading, p.surface);
  return (
    <span className="weights" dir="rtl">
      {Array.from(p.reading.weights as string, (c, i) => {
        const name = t(c === "-" ? "sound.short" : c === "=" ? "sound.long" : "sound.either");
        return (
          <span key={i} className={`cell ${c === "-" ? "s" : c === "=" ? "l" : "x"}`}>
            {letters && <em lang="ur">{letters[i]}</em>}
            <b dir="ltr" aria-hidden="true">
              {glyph(c as Weight | "x", notation)}
            </b>
            <small className={p.named ? undefined : "vh"}>{name}</small>
          </span>
        );
      })}
    </span>
  );
}

const Hint = ({ k }: { readonly k: MessageKey }) => {
  const { t } = useTexts();
  return <p className="hint">{t(k)}</p>;
};

const RULE_KEY: Readonly<Record<string, MessageKey>> = {
  "R-CRW-010": "rule.izafat",
  "R-CRW-011": "rule.izafat",
  "R-CRW-012": "rule.izafatImplied",
  "R-CRW-013": "rule.doubledJoin",
  "R-CRW-020": "rule.ataf",
  "R-CRW-030": "rule.alifWasl",
  "R-CRW-040": "rule.arabicArticle",
  "R-WGT-020": "rule.flexFinal",
  "R-WGT-030": "rule.finalCluster",
  "R-WGT-050": "rule.noonGhunna",
  "R-WGT-070": "rule.tashdid",
  "R-WGT-080": "rule.glide",
  "R-LEX-010": "rule.diacritics",
  "R-LEX-020": "rule.derived",
  "R-LEX-025": "rule.derived",
  "R-LEX-026": "rule.derived",
  "R-LEX-030": "rule.compound",
  "R-LEX-040": "rule.spelling",
  "R-LEX-050": "rule.monosyllable",
  "R-LEX-060": "rule.alifFinal",
  "R-LEX-070": "rule.userWeight",
  "R-NRM-013": "rule.aspirateHe",
  "R-NRM-014": "rule.izafat",
  "R-NRM-016": "rule.izafat",
  "R-G2P-001": "rule.guessed",
};

/** Maps internal rule IDs to poet-facing prosody labels. */
export const prosodyRuleKey = (id: string): MessageKey | null => RULE_KEY[id] ?? null;

/**
 * The reading shown in OwnWeight: when a cross-word rule (e.g. izafat)
 * reshaped the word in this misra and the user has not overridden it yet,
 * start from the scanned syllables rather than the base lexicon entry.
 */
export function effectiveReading(
  view: View,
  at: number,
  hasOverride: boolean,
): { readonly weights: string; readonly letters: readonly string[] | null } {
  const w = view.result.words[at];
  const shown = view.taqti?.words[at];
  const chosen = view.chosen.get(at);
  const inUse = w?.readings[chosen ?? shown?.reading ?? 0];
  if (!hasOverride && shown?.cells.some((c) => c.joined) && view.taqti) {
    const cols = view.taqti.cols.filter((c) => c.word === at && c.has !== null);
    if (cols.length > 0) {
      return {
        weights: cols.map((c) => c.has).join(""),
        letters: cols.every((c) => c.letters !== null)
          ? cols.map((c) => c.letters as string)
          : null,
      };
    }
  }
  return {
    weights: inUse?.weights ?? "",
    letters: inUse && w ? lettersOf(inUse, w.surface) : null,
  };
}

/** Never lower than it opens: a press on a sound must not move what is under it. */
const hold = (el: HTMLElement | null): void => {
  if (el && el.style.minHeight === "") el.style.minHeight = `${el.offsetHeight}px`;
};

interface FixesProps {
  readonly view: View;
  readonly at: number;
  readonly accepted: boolean;
  /** The word breaks the misra, or may; false once it was mended while the panel is open. */
  readonly faulty: boolean;
  /** How sure it is that the word is at fault; null where a close word says enough. */
  readonly hint: MessageKey | null;
  readonly onPut: (text: string) => void;
  readonly onAccept: () => void;
  readonly onReport: () => void;
}
/**
 * What can be done about a word that breaks the misra, before its weights:
 * write the close word that fits (R-ISL-040), say the misra is right as it is,
 * or that the engine is wrong. Mended, its place is kept, so no sound moves.
 */
function Fixes(p: FixesProps) {
  const { t } = useTexts();
  const close = p.view.notes.filter((n) => n.kind === "close" && n.at?.includes(p.at));
  return (
    <section className={`fixes${p.faulty || p.accepted ? "" : " unset"}`}>
      {!p.accepted && p.hint && <Hint k={p.hint} />}
      {close.map(({ words, text }) => (
        <div className="put" key={words}>
          <span>
            {t("note.close")}{" "}
            <bdi lang="ur" className="w">
              {words}
            </bdi>
          </span>
          {text !== undefined && <Btn label={t("do.put")} onClick={() => p.onPut(text)} />}
        </div>
      ))}
      <footer>
        <Btn
          label={t(p.accepted ? "do.unaccept" : "word.accept")}
          className="accept"
          onClick={p.onAccept}
        />
        <Btn label={t("do.report")} className="report-btn" onClick={p.onReport} />
      </footer>
    </section>
  );
}

interface PartsProps {
  readonly view: View;
  readonly words: readonly number[];
  readonly at: number;
  readonly onAt: (word: number) => void;
}
/**
 * A phrase as the misra reads it, word by word (R-CRW-012): the sounds of both
 * words and the izafat between them. The word pressed is the one worked on below.
 */
function Parts({ view, words, at, onAt }: PartsProps) {
  const { t } = useTexts();
  const notation = useNotation();
  const cols = view.taqti?.cols ?? [];
  const supplied = suppliedCols(cols, view.zers);
  return (
    <div className="parts" dir="rtl" role="group" aria-label={t("word.parts")}>
      {words.map((word) => {
        const own = cols.filter((c) => c.word === word && c.has !== null);
        const surface = view.result.words[word]?.surface ?? "";
        const spelt = own.every((c) => c.letters !== null);
        return (
          <button
            type="button"
            key={word}
            className="part"
            style={{ flexGrow: own.length }}
            aria-pressed={word === at}
            onClick={() => onAt(word)}
          >
            <span className="vh">{surface}</span>
            {own.map((c, k) => (
              <span key={k} className="cell" aria-hidden="true">
                <em lang="ur" className={supplied.has(c) ? "zer" : undefined}>
                  {spelt ? c.letters : k === 0 ? surface : ""}
                </em>
                <b dir="ltr">{glyph(c.has, notation)}</b>
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}

interface WordProps {
  readonly view: View;
  /** The word pressed: joined to others by izafat, the panel is the phrase's. */
  readonly word: number;
  /** The user says the misra is right: no fault is named. */
  readonly accepted: boolean;
  readonly inFree: boolean;
  readonly choices: Choices;
  /** Gives a word (its index and lexicon key) a weight, or lets it go. */
  readonly onChoose: (word: number, key: string, weights: string | null) => void;
  readonly onEverywhere: (word: number, key: string, on: boolean) => void;
  readonly onZer: OnAnswer;
  readonly onReport: (word: number) => void;
  /** Writes the misra with a word put right. */
  readonly onPut: (text: string) => void;
  /** The misra is right as it is, or is to be checked again. */
  readonly onAccept: () => void;
  readonly onClose: () => void;
}
export function WordPanel(p: WordProps) {
  const { t, lang } = useTexts();
  const verdict = useVerdict(p.view, p.accepted, p.inFree);
  // A mistyped word is often not the one the break falls on (R-ISL-040).
  const faulty = (word: number): boolean =>
    p.view.breaks.some((b) => b.at === word) ||
    p.view.doubts.has(word) ||
    p.view.notes.some((n) => n.at?.includes(word) === true);
  const [chosenAt, setChosenAt] = useState(p.word);
  // As the word was when it was opened: a sound that is pressed must not bring
  // these in over itself.
  const [mends, setMends] = useState(() => faulty(p.word));
  const setAt = (word: number): void => {
    setChosenAt(word);
    setMends(faulty(word));
  };
  const words = phraseOf(p.view.zers, p.word);
  // A word no longer in the phrase is not worked on.
  const at = words.includes(chosenAt) ? chosenAt : p.word;
  const w = p.view.result.words[at];
  const shown = p.view.taqti?.words[at];
  if (!w) return null;
  const chosen = p.view.chosen.get(at);
  // What the engine knows; the user's own weight is in its place below.
  const known = w.readings.filter((r) => r.source !== "user");
  const { text } = p.view;
  const given = chosenWeight(p.choices, text, at, w.key);
  const inUse = w.readings[chosen ?? shown?.reading ?? 0];
  // Of a weight of their own there is nothing to explain.
  const own = inUse?.source === "user";
  const eff = effectiveReading(p.view, at, given !== null);
  const ruleLabels = [
    ...new Set(
      (shown?.rules ?? [])
        .map(prosodyRuleKey)
        .filter((k): k is MessageKey => k !== null)
        .map((k) => t(k)),
    ),
  ];
  const broken = p.accepted ? undefined : p.view.breaks.find((b) => b.at === at);
  return (
    <div className="panel" ref={hold}>
      <header>
        <h3 lang="ur">{phraseText(p.view, words)}</h3>
        {chosen !== undefined && (
          <span className="mine">
            <User aria-hidden="true" />
            {t("verdict.yours")}
          </span>
        )}
        <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
      </header>
      <div className="says" role="status">
        {/* One line whatever a change does: the first fault of the word, or how the misra
            stands, since on a phone the panel may lie over it. */}
        <p className={`said ${broken ? "broken" : kindOf(p.view, p.accepted)}`}>
          {broken ? breakText(broken, p.view.hedged, t, lang) : verdict}
        </p>
      </div>
      <div className="side">
        {words.length > 1 && (
          <>
            <Zers zers={p.view.zers.filter((z) => words.includes(z.word))} onAnswer={p.onZer} />
            <Parts view={p.view} words={words} at={at} onAt={setAt} />
          </>
        )}
        {w.confidence === "model" && (
          <p className="note">
            <Info aria-hidden="true" />
            {t("word.guessed")}
          </p>
        )}
        {mends && (
          <Fixes
            view={p.view}
            at={at}
            accepted={p.accepted}
            faulty={faulty(at)}
            hint={p.view.doubts.has(at) ? "word.doubt" : broken ? "note.cause" : null}
            onPut={p.onPut}
            onAccept={p.onAccept}
            onReport={() => p.onReport(at)}
          />
        )}
        {!own && shown?.cells.some((c) => c.flexible) && <Hint k="word.flexible" />}
        {shown?.cells.some((c) => c.joined) && <Hint k="word.joined" />}
        {!own && shown?.cells.some((c) => c.byRule) && <Hint k="word.byRule" />}
        {!own && ruleLabels.length > 0 && (
          <p className="hint rules">
            {t("word.rules")}: <a href="/help/">{ruleLabels.join(lang === "ur" ? "، " : ", ")}</a>
          </p>
        )}
      </div>
      <div className="side">
        {known.length > 1 ? (
          <section>
            <h4>{t("word.readings")}</h4>
            <RadioGroup
              className="reads"
              value={chosen ?? shown?.reading ?? -1}
              onValueChange={(v: number) => p.onChoose(at, w.key, known[v]?.weights ?? null)}
              aria-label={t("word.readings")}
            >
              {known.map((r, k) => (
                <Radio.Root key={k} value={k} className="read">
                  <span className="dot">
                    <Radio.Indicator />
                  </span>
                  <Sounds reading={r} surface={w.surface} />
                </Radio.Root>
              ))}
            </RadioGroup>
          </section>
        ) : known.length === 1 ? null : (
          <Hint k="word.none" />
        )}
        <OwnWeight
          weights={given ?? eff.weights}
          letters={eff.letters}
          chosen={given !== null}
          unlisted={own || broken !== undefined}
          everywhere={isEverywhere(p.choices, text, at, w.key)}
          full={p.choices.everywhere.size >= MAX_WORDS}
          onChange={(weights) => p.onChoose(at, w.key, weights)}
          onEverywhere={(on) => p.onEverywhere(at, w.key, on)}
          onReport={() => p.onReport(at)}
        />
      </div>
    </div>
  );
}

/** One word alone: its weights, each way it is read. Not a misra, so never "broken". */
export function LoneWord({ word }: { readonly word: WordAnalysis }) {
  const { t, lang } = useTexts();
  const n = word.readings.length;
  return (
    <div className="lone" role="status">
      {word.confidence === "model" && <Hint k="word.guessed" />}
      {n === 0 && <Hint k="word.none" />}
      {n > 1 && <p className="hint">{t("word.ways").replace("N", formatNumber(n, lang))}</p>}
      <ul>
        {word.readings.map((r, k) => (
          <li key={k}>
            <Sounds reading={r} surface={word.surface} named />
          </li>
        ))}
      </ul>
      <Hint k="word.hint" />
    </div>
  );
}
