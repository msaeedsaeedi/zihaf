// SPDX-License-Identifier: GPL-2.0-only
// A bahr of the user's own (R-RNK-061, ADR-042): its feet stand on top as they
// will over the misras, and under them are the feet to build it of. A press on
// one adds it; a foot of the bahr that is pressed first is replaced by it.
import { Dialog } from "@base-ui/react/dialog";
import { Backspace, CheckCircle, Plus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { type BahrFoot, bahrFeet, MAX_FEET, ownFeet, pinForFeet } from "./own.ts";
import { type Catalogue, footColours } from "./view.ts";

/** By the number of sounds, which is how one looks for a foot. */
const SIZES: readonly (readonly [MessageKey, (n: number) => boolean])[] = [
  ["own.upTo3", (n) => n <= 3],
  ["own.of4", (n) => n === 4],
  ["own.of5", (n) => n >= 5],
];

interface Props {
  readonly cat: Catalogue;
  readonly feet: readonly string[];
  readonly onChange: (feet: readonly string[]) => void;
  readonly onUse: (feet: readonly string[]) => void;
}
export function OwnBahr({ cat, feet, onChange, onUse }: Props) {
  const { t, lang } = useTexts();
  const known = useMemo(() => bahrFeet(cat), [cat]);
  const patterns = useMemo(() => new Map(known.map((f) => [f.id, f.pattern])), [known]);
  /** The foot of the bahr to be replaced; null to add one at the end. */
  const [at, setAt] = useState<number | null>(null);
  const nameOf = (id: string): string => cat.names[id]?.[lang === "ur" ? 0 : 1] ?? id;
  const colours = footColours(feet.map((id) => ({ ur: id, en: id })));
  const full = feet.length >= MAX_FEET;

  const pin = feet.length === 0 ? null : pinForFeet(cat, feet);
  const ours = pin === null || ownFeet(pin) !== null ? undefined : cat.metres.get(pin);
  const name = ours ? (lang === "ur" ? ours.nameUr : ours.nameEn) : t("bahr.own");

  const put = (id: string): void => {
    onChange(at === null ? [...feet, id] : feet.toSpliced(at, 1, id));
    setAt(null);
  };
  const drop = (): void => {
    onChange(feet.toSpliced(at ?? feet.length - 1, 1));
    setAt(null);
  };
  const tile = (f: BahrFoot) => {
    const used = feet.indexOf(f.id);
    return (
      <button
        type="button"
        key={f.id}
        className={used < 0 ? "" : `foot${colours[used] ?? 0}`}
        disabled={at === null && full}
        onClick={() => put(f.id)}
      >
        <b>{nameOf(f.id)}</b>
        <Digits pattern={f.pattern} />
      </button>
    );
  };
  return (
    <div className="own-bahr">
      <h3 className={ours ? "ours" : ""} aria-live="polite">
        {ours && <CheckCircle weight="fill" aria-hidden="true" />}
        <span>{name}</span>
      </h3>
      <ol className="own-feet" aria-label={t("own.feet")}>
        {feet.map((id, i) => (
          // By place: the same foot may come again.
          <li key={i}>
            <button
              type="button"
              className={`foot${colours[i] ?? 0}`}
              aria-pressed={at === i}
              onClick={() => setAt(at === i ? null : i)}
            >
              <span className="vh">{`${formatNumber(i + 1, lang)}: `}</span>
              <b>{nameOf(id)}</b>
              <Digits pattern={patterns.get(id) ?? ""} />
            </button>
          </li>
        ))}
        {!full && (
          <li>
            <button
              type="button"
              className="next"
              aria-pressed={at === null}
              aria-label={t("own.add")}
              onClick={() => setAt(null)}
            >
              <Plus aria-hidden="true" />
            </button>
          </li>
        )}
        {/* The room that is left: a bahr has eight feet at most. */}
        {Array.from({ length: Math.max(0, MAX_FEET - 1 - feet.length) }, (_, i) => (
          <li key={`free${i}`} className="free" aria-hidden="true" />
        ))}
      </ol>
      <div className="own-say">
        <p className="hint" role="status">
          {t(at !== null ? "own.swap" : full ? "own.full" : "own.hint")}
        </p>
        <IconBtn
          icon={<Backspace className="flip" />}
          label={t("own.drop")}
          disabled={feet.length === 0}
          onClick={drop}
        />
      </div>
      <div className="all-feet">
        {SIZES.map(([k, fits]) => (
          <section key={k} aria-label={t(k)}>
            <h4>{t(k)}</h4>
            <div>{known.filter((f) => fits(f.pattern.length)).map(tile)}</div>
          </section>
        ))}
      </div>
      <footer>
        <Dialog.Close
          disabled={feet.length === 0}
          render={<Btn kind="solid" label={t("own.use")} />}
          onClick={() => onUse(feet)}
        />
      </footer>
    </div>
  );
}
