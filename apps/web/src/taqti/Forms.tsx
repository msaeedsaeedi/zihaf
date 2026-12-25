// SPDX-License-Identifier: GPL-2.0-only
// The forms of a bahr, whole and one under another: in some families a change of
// one foot needs a change of another, so none is offered foot by foot (ADR-046).
import { Check } from "@phosphor-icons/react";
import { useTexts } from "../prefs.ts";
import { Digits } from "../ui/controls.tsx";
import { footWeights, otherForms } from "./metre-search.ts";
import type { Catalogue } from "./view.ts";

interface RowsProps {
  readonly cat: Catalogue;
  /** The metre the forms are compared with: a foot that is not its own is tinted. */
  readonly id: string;
  /** Lists that metre too, first. */
  readonly withOwn?: boolean;
  readonly onForm: (id: string) => void;
}
/** The forms of a metre's family, foot under foot. */
export function FormRows({ cat, id, withOwn = false, onForm }: RowsProps) {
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
  /** The form the bahr row shows. */
  readonly id: string;
  readonly onPin: (id: string) => void;
}
/** What opens from a marked foot of the bahr row (ADR-047). */
export function Forms({ cat, id, onPin }: Props) {
  const { t } = useTexts();
  const variants = cat.metres.get(id)?.variants ?? [];
  return (
    <section className="forms">
      <h3>{t(formsTitle(cat, id))}</h3>
      <FormRows cat={cat} id={id} withOwn onForm={onPin} />
      {variants.length > 0 && (
        <dl>
          <dt>{t("metre.variants")}</dt>
          {variants.map((v) => (
            <dd key={v}>{t(`variant.${v}`)}</dd>
          ))}
        </dl>
      )}
    </section>
  );
}
