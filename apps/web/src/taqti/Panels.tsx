// SPDX-License-Identifier: GPL-2.0-only
// What opens on a word (#142), and a word that stands alone.
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Info, User, X } from "@phosphor-icons/react";
import type { WordAnalysis } from "@zihaf/engine";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useNotation, useTexts } from "../prefs.ts";
import { glyph, IconBtn } from "../ui/controls.tsx";
import { breakText } from "./faults.ts";
import type { Weight } from "./model.ts";
import { type Choices, chosenWeight, isEverywhere, MAX_WORDS } from "./own.ts";
import { OwnWeight } from "./OwnWeight.tsx";
import { kindOf, useVerdict } from "./Verdict.tsx";
import type { View } from "./view.ts";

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

/** Keeps the height it opens with: a press on a sound must not move the sound. */
const hold = (el: HTMLElement | null): void => {
  if (el && el.style.height === "") el.style.height = `${el.offsetHeight}px`;
};

interface WordProps {
  readonly view: View;
  readonly word: number;
  /** The user says the misra is right: no fault is named. */
  readonly accepted: boolean;
  readonly inFree: boolean;
  readonly choices: Choices;
  /** Gives the word (by its lexicon key) a weight, or lets it go. */
  readonly onChoose: (key: string, weights: string | null) => void;
  readonly onEverywhere: (key: string, on: boolean) => void;
  readonly onReport: () => void;
  readonly onClose: () => void;
}
export function WordPanel(p: WordProps) {
  const { t, lang } = useTexts();
  const verdict = useVerdict(p.view, p.accepted, p.inFree);
  const w = p.view.result.words[p.word];
  const shown = p.view.taqti?.words[p.word];
  if (!w) return null;
  const chosen = p.view.chosen.get(p.word);
  // What the engine knows; the user's own weight is in its place below.
  const known = w.readings.filter((r) => r.source !== "user");
  const { text } = p.view;
  const given = chosenWeight(p.choices, text, p.word, w.key);
  const inUse = w.readings[chosen ?? shown?.reading ?? 0];
  // Of a weight of their own there is nothing to explain.
  const own = inUse?.source === "user";
  const broken = p.accepted ? undefined : p.view.breaks.find((b) => b.at === p.word);
  return (
    <div className="panel" ref={hold}>
      <header>
        <h3 lang="ur">{w.surface}</h3>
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
      {w.confidence === "model" && (
        <p className="note">
          <Info aria-hidden="true" />
          {t("word.guessed")}
        </p>
      )}
      {known.length > 1 ? (
        <section>
          <h4>{t("word.readings")}</h4>
          <RadioGroup
            className="reads"
            value={chosen ?? shown?.reading ?? -1}
            onValueChange={(v: number) => p.onChoose(w.key, known[v]?.weights ?? null)}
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
        weights={given ?? inUse?.weights ?? ""}
        letters={inUse ? lettersOf(inUse, w.surface) : null}
        chosen={given !== null}
        unlisted={own}
        everywhere={isEverywhere(p.choices, text, p.word, w.key)}
        full={p.choices.everywhere.size >= MAX_WORDS}
        onChange={(weights) => p.onChoose(w.key, weights)}
        onEverywhere={(on) => p.onEverywhere(w.key, on)}
        onReport={p.onReport}
      />
      {!p.accepted && p.view.doubts.has(p.word) && <Hint k="word.doubt" />}
      {!own && shown?.cells.some((c) => c.flexible) && <Hint k="word.flexible" />}
      {shown?.cells.some((c) => c.joined) && <Hint k="word.joined" />}
      {!own && shown?.cells.some((c) => c.byRule) && <Hint k="word.byRule" />}
      {!own && shown && shown.rules.length > 0 && (
        <p className="hint rules">
          {t("word.rules")}:{" "}
          <span lang="en" dir="ltr">
            {shown.rules.join(", ")}
          </span>
        </p>
      )}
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
