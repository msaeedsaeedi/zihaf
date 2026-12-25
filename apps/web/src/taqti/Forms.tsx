// SPDX-License-Identifier: GPL-2.0-only
// The forms of a bahr, whole and one under another: in some families a change of
// one foot needs a change of another, so none is offered foot by foot (ADR-046).
import { Check } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Digits, Tip } from "../ui/controls.tsx";
import { Pop } from "../ui/Pop.tsx";
import { familyOf, footWeights, otherForms } from "./metre-search.ts";
import type { Catalogue } from "./view.ts";

interface RowsProps {
  readonly cat: Catalogue;
  /** The metre the forms are compared with: a foot that is not its own is tinted. */
  readonly id: string;
  /** Lists that metre too, first. */
  readonly withOwn?: boolean;
  /** What only some of the forms allow, by metre. */
  readonly noted?: (id: string) => readonly string[];
  readonly onForm: (id: string) => void;
}
/** The forms of a metre's family, foot under foot. */
export function FormRows({ cat, id, withOwn = false, noted, onForm }: RowsProps) {
  const { lang } = useTexts();
  const own = { id, differs: [] as readonly boolean[] };
  return (
    <ul className="info-forms">
      {[...(withOwn ? [own] : []), ...otherForms(cat, id)].map((x) => {
        const m = cat.metres.get(x.id);
        return (
          <li key={x.id}>
            <button
              type="button"
              aria-current={x === own || undefined}
              onClick={() => onForm(x.id)}
            >
              <small>
                {lang === "ur" ? m?.nameUr : m?.nameEn}
                {x === own && <Check aria-hidden="true" />}
              </small>
              {footWeights(cat, x.id).map((f, i) => (
                // By place: the same foot may come again.
                <span key={i} className={x.differs[i] ? "other" : undefined}>
                  <b>{cat.names[f.id]?.[lang === "ur" ? 0 : 1] ?? f.id}</b>
                  <Digits pattern={f.pattern} />
                </span>
              ))}
              {noted?.(x.id).map((note) => (
                <small key={note}>{note}</small>
              ))}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Whether a published rule lets one poem mix the forms, or they are only close (C-08). */
export const formsTitle = (cat: Catalogue, id: string): "metre.mixing" | "metre.forms" =>
  cat.mixing.includes(id) ? "metre.mixing" : "metre.forms";

interface Props {
  readonly cat: Catalogue;
  /** The form the poem's bahr is named by. */
  readonly id: string;
  readonly onPin: (id: string) => void;
}
/** The list that opens from the number of forms (ADR-047). */
export function Forms({ cat, id, onPin }: Props) {
  const { t } = useTexts();
  const variantsOf = (x: string) => cat.metres.get(x)?.variants ?? [];
  // What every form allows is said once under them, the rest at its own form.
  const others = familyOf(cat, id);
  const shared = variantsOf(id).filter((v) => others.every((x) => variantsOf(x).includes(v)));
  return (
    <section className="forms">
      <h3>{t(formsTitle(cat, id))}</h3>
      <FormRows
        cat={cat}
        id={id}
        withOwn
        noted={(x) =>
          variantsOf(x)
            .filter((v) => !shared.includes(v))
            .map((v) => t(`variant.${v}`))
        }
        onForm={onPin}
      />
      {shared.length > 0 && (
        <dl>
          <dt>{t("metre.variants")}</dt>
          {shared.map((v) => (
            <dd key={v}>{t(`variant.${v}`)}</dd>
          ))}
        </dl>
      )}
    </section>
  );
}

/** How many forms the poem's bahr has, beside its name; a press lists them. None for a bahr with one. */
export function FormsLink({ cat, id, onPin }: Props) {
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
      <Tip label={t("bahr.forms")} side="bottom">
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
        <Forms
          cat={cat}
          id={id}
          onPin={(form) => {
            setOpen(false);
            onPin(form);
          }}
        />
      </Pop>
    </>
  );
}
