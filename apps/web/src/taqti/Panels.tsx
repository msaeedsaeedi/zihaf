// SPDX-License-Identifier: GPL-2.0-only
// What opens on a word (#142), and a word that stands alone.
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Info, User, X } from "@phosphor-icons/react";
import type { WordAnalysis } from "@zihaf/engine";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useNotation, useTexts } from "../prefs.ts";
import { Btn, glyph, IconBtn } from "../ui/controls.tsx";
import { breakText } from "./faults.ts";
import type { Weight } from "./model.ts";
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

interface WordProps {
  readonly view: View;
  readonly word: number;
  /** The user says the misra is right: no fault is named. */
  readonly accepted: boolean;
  readonly onChoose: (reading: number | null) => void;
  readonly onClose: () => void;
}
export function WordPanel(p: WordProps) {
  const { t, lang } = useTexts();
  const w = p.view.result.words[p.word];
  const shown = p.view.taqti?.words[p.word];
  if (!w) return null;
  const chosen = p.view.chosen.get(p.word);
  const [only] = w.readings;
  return (
    <div className="panel">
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
      {!p.accepted &&
        p.view.breaks
          .filter((b) => b.at === p.word)
          .map((b) => (
            <p className="said broken" key={b.edit + b.needs}>
              {breakText(b, p.view.hedged, t, lang)}
            </p>
          ))}
      {!p.accepted && p.view.doubts.has(p.word) && <Hint k="word.doubt" />}
      {w.confidence === "model" && (
        <p className="note">
          <Info aria-hidden="true" />
          {t("word.guessed")}
        </p>
      )}
      {w.readings.length > 1 ? (
        <section>
          <h4>{t("word.readings")}</h4>
          <RadioGroup
            className="reads"
            value={chosen ?? shown?.reading ?? -1}
            onValueChange={(v) => p.onChoose(v)}
            aria-label={t("word.readings")}
          >
            {w.readings.map((r, k) => (
              <Radio.Root key={k} value={k} className="read">
                <span className="dot">
                  <Radio.Indicator />
                </span>
                <Sounds reading={r} surface={w.surface} />
              </Radio.Root>
            ))}
          </RadioGroup>
        </section>
      ) : only ? (
        <section>
          <Sounds reading={only} surface={w.surface} />
          <Hint k="word.one" />
        </section>
      ) : (
        <Hint k="word.none" />
      )}
      {shown?.cells.some((c) => c.flexible) && <Hint k="word.flexible" />}
      {shown?.cells.some((c) => c.joined) && <Hint k="word.joined" />}
      {shown?.cells.some((c) => c.byRule) && <Hint k="word.byRule" />}
      {shown && shown.rules.length > 0 && (
        <p className="hint rules">
          {t("word.rules")}:{" "}
          <span lang="en" dir="ltr">
            {shown.rules.join(", ")}
          </span>
        </p>
      )}
      {chosen !== undefined && (
        <footer>
          <Btn label={t("bahr.auto")} onClick={() => p.onChoose(null)} />
        </footer>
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
