// SPDX-License-Identifier: GPL-2.0-only
// What opens on a word, and on "More" (#142): one kind of panel for each, so
// the page itself stays quiet.
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Info, User, X } from "@phosphor-icons/react";
import type { WordAnalysis } from "@zihaf/engine";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useNotation, useTexts } from "../prefs.ts";
import { Btn, Digits, glyph, IconBtn } from "../ui/controls.tsx";
import type { Weight } from "./model.ts";
import type { Catalogue, Note, View } from "./view.ts";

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
  readonly onChoose: (reading: number | null) => void;
  readonly onClose: () => void;
}
export function WordPanel(p: WordProps) {
  const { t } = useTexts();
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

const NOTE: Readonly<Record<Note["kind"], MessageKey>> = {
  guess: "note.guess",
  zer: "note.zer",
  short: "note.short",
  close: "note.close",
  ties: "note.ties",
};

interface MoreProps {
  readonly view: View;
  readonly cat: Catalogue;
  readonly nameOf: (id: string) => string;
  readonly onPin: (id: string) => void;
  readonly onText: (text: string) => void;
  readonly onReport: () => void;
  readonly onClose: () => void;
}
export function MorePanel(p: MoreProps) {
  const { t } = useTexts();
  const { view } = p;
  const own = view.metreId === null ? null : p.nameOf(view.metreId);
  const others = (ids: readonly string[]) =>
    ids.filter((id) => view.level === "broken" || p.nameOf(id) !== own).slice(0, 5);
  const lists = [
    ["more.near", others(view.near)],
    ["more.fits", others(view.fits)],
  ] as const;
  const empty =
    view.notes.length === 0 &&
    view.level !== "broken" &&
    lists.every(([, ids]) => ids.length === 0);
  return (
    <div className="panel">
      <header>
        <h3 className="small">{t("do.more")}</h3>
        <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
      </header>
      {view.breaks.length > 0 && (
        <p className="note">
          <Info aria-hidden="true" />
          {t("note.cause")}
        </p>
      )}
      {view.notes.map((n) => (
        <div className="note" key={`${n.kind} ${n.words}`}>
          <Info aria-hidden="true" />
          <span>
            {t(NOTE[n.kind])}{" "}
            <bdi lang="ur" className="w">
              {n.words}
            </bdi>
          </span>
          {n.text !== undefined && (
            <Btn label={t("do.put")} onClick={() => p.onText(n.text ?? "")} />
          )}
        </div>
      ))}
      {lists.map(
        ([title, ids]) =>
          ids.length > 0 && (
            <section key={title}>
              <h4>{t(title)}</h4>
              <div className="also">
                {ids.map((id) => (
                  <button type="button" key={id} onClick={() => p.onPin(id)}>
                    <span>{p.nameOf(id)}</span>
                    <Digits pattern={p.cat.metres.get(id)?.pattern ?? ""} />
                  </button>
                ))}
              </div>
            </section>
          ),
      )}
      {empty && <Hint k="note.none" />}
      <footer>
        <Btn label={t("do.report")} onClick={p.onReport} />
      </footer>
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
