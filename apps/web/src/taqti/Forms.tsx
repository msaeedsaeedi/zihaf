// SPDX-License-Identifier: GPL-2.0-only
// The forms of the poem's bahr, to read: the bahr is kept in the form it is
// named by, and a misra may be in any of them (ADR-046, ADR-047). Each is whole,
// since in some families a change of one foot needs a change of another.
import { useEffect, useRef, useState } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Digits, Tip } from "../ui/controls.tsx";
import { Pop } from "../ui/Pop.tsx";
import { familyOf, footWeights, otherForms } from "./metre-search.ts";
import type { Catalogue } from "./view.ts";

interface Props {
  readonly cat: Catalogue;
  /** The form the poem's bahr is named by. */
  readonly id: string;
}
/** The list that opens from the number of forms: the bahr's own, and what each other one changes. */
export function Forms({ cat, id }: Props) {
  const { t, lang } = useTexts();
  const others = otherForms(cat, id);
  const variantsOf = (x: string) => cat.metres.get(x)?.variants ?? [];
  // What every form allows is said once under them, the rest at its own form.
  const shared = variantsOf(id).filter((v) => others.every((x) => variantsOf(x.id).includes(v)));
  const row = (form: string, differs: readonly boolean[] | null) => {
    const m = cat.metres.get(form);
    return (
      <li key={form}>
        {/* The names say the same words again and again: for a screen reader alone. */}
        <span className="vh">{lang === "ur" ? m?.nameUr : m?.nameEn}</span>
        {footWeights(cat, form).map((f, i) => (
          // By place: the same foot may come again.
          <span key={i} className={differs === null ? "own" : differs[i] ? "other" : undefined}>
            <b>{cat.names[f.id]?.[lang === "ur" ? 0 : 1] ?? f.id}</b>
            {(differs === null || differs[i]) && <Digits pattern={f.pattern} />}
          </span>
        ))}
        {variantsOf(form)
          .filter((v) => !shared.includes(v))
          .map((v) => (
            <small key={v}>{t(`variant.${v}`)}</small>
          ))}
      </li>
    );
  };
  return (
    // A stop for the keyboard, which scrolls a long list from here.
    <section className="forms" tabIndex={0} aria-label={t("bahr.forms")}>
      {/* Mixing is claimed only where a published rule lets one poem mix them (C-08). */}
      <h3>{t(cat.mixing.includes(id) ? "metre.mixing" : "metre.forms")}</h3>
      <ul>
        {row(id, null)}
        {others.map((x) => row(x.id, x.differs))}
      </ul>
      {shared.map((v) => (
        <p key={v}>
          {t("metre.variants")}: {t(`variant.${v}`)}
        </p>
      ))}
    </section>
  );
}

/** How many forms the poem's bahr has, beside its name; a press lists them. None for a bahr with one. */
export function FormsLink({ cat, id }: Props) {
  const { t, lang } = useTexts();
  const [open, setOpen] = useState(false);
  const link = useRef<HTMLButtonElement>(null);
  const shut = useRef(0);
  // The list is of the bahr it was opened from.
  useEffect(() => setOpen(false), [id]);
  const count = familyOf(cat, id).length + 1;
  if (count === 1) return null;
  return (
    <>
      <Tip label={t("bahr.forms")}>
        <button
          ref={link}
          type="button"
          className="forms-link"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            // The press that closed the list is on the link: it must not open it again.
            if (Date.now() - shut.current > 350) setOpen(true);
          }}
        >
          {t("picker.forms").replace("N", formatNumber(count, lang))}
        </button>
      </Tip>
      <Pop
        open={open}
        onClose={() => {
          shut.current = Date.now();
          setOpen(false);
        }}
        title={t("bahr.forms")}
        anchor={() => link.current}
      >
        <Forms cat={cat} id={id} />
      </Pop>
    </>
  );
}
