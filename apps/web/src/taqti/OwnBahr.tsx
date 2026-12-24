// SPDX-License-Identifier: GPL-2.0-only
// A bahr of the user's own (#142, R-RNK-061): its feet in a row, and the feet
// there are under it. One place in the row is chosen at a time; a foot goes there.
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Backspace, Plus, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { bahrFeet, MAX_FEET } from "./own.ts";
import { type Catalogue, footColours } from "./view.ts";

interface Props {
  readonly cat: Catalogue;
  /** The feet to begin with. */
  readonly start: readonly string[];
  readonly onUse: (feet: readonly string[]) => void;
  readonly onBack: () => void;
  readonly onClose: () => void;
}
export function OwnBahr(p: Props) {
  const { t, lang } = useTexts();
  const known = useMemo(() => bahrFeet(p.cat), [p.cat]);
  const patterns = useMemo(() => new Map(known.map((f) => [f.id, f.pattern])), [known]);
  const [feet, setFeet] = useState(p.start);
  /** The place a foot goes to; past the last one, it is added. */
  const [at, setAt] = useState(p.start.length < MAX_FEET ? p.start.length : 0);
  // The button that led here is gone: the focus goes to the chosen place.
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => row.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus(), []);
  const nameOf = (id: string): string => p.cat.names[id]?.[lang === "ur" ? 0 : 1] ?? id;
  const colours = footColours(feet.map((id) => ({ ur: id, en: id })));

  const put = (id: string): void => {
    const next = feet.toSpliced(at, 1, id);
    setFeet(next);
    // Adding goes on to the next place; a swap stays, to try another.
    if (at === feet.length) setAt(Math.min(at + 1, MAX_FEET - 1));
  };
  const drop = (): void => {
    // At the empty place it is the last foot that goes, as a backspace does.
    const gone = Math.min(at, feet.length - 1);
    setFeet(feet.toSpliced(gone, 1));
    setAt(gone);
  };
  return (
    <div className="own-bahr">
      <header>
        <IconBtn icon={<ArrowRight className="flip" />} label={t("own.back")} onClick={p.onBack} />
        <h2>{t("own.title")}</h2>
        <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
      </header>
      <ol ref={row} className="own-feet" aria-label={t("own.feet")}>
        {feet.map((id, i) => (
          // By place: the same foot may come again.
          <li key={i}>
            <button
              type="button"
              className={`foot${colours[i] ?? 0}`}
              aria-pressed={at === i}
              onClick={() => setAt(i)}
            >
              <span className="vh">{`${formatNumber(i + 1, lang)}: `}</span>
              <b>{nameOf(id)}</b>
              <Digits pattern={patterns.get(id) ?? ""} />
            </button>
          </li>
        ))}
        {feet.length < MAX_FEET && (
          <li>
            <button
              type="button"
              className="next"
              aria-pressed={at === feet.length}
              aria-label={t("own.add")}
              onClick={() => setAt(feet.length)}
            >
              <Plus aria-hidden="true" />
            </button>
          </li>
        )}
      </ol>
      <p className="hint" id="own-hint">
        {t("own.hint")}
      </p>
      <div className="all-feet" role="group" aria-labelledby="own-hint">
        {known.map((f) => (
          <button
            type="button"
            key={f.id}
            aria-pressed={feet[at] === f.id}
            onClick={() => put(f.id)}
          >
            <b>{nameOf(f.id)}</b>
            <Digits pattern={f.pattern} />
          </button>
        ))}
      </div>
      <footer>
        <IconBtn
          icon={<Backspace className="flip" />}
          label={t("own.drop")}
          disabled={feet.length === 0}
          onClick={drop}
        />
        <Dialog.Close
          disabled={feet.length === 0}
          render={<Btn kind="solid" label={t("own.use")} />}
          onClick={() => p.onUse(feet)}
        />
      </footer>
    </div>
  );
}
