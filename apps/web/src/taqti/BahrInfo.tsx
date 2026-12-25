// SPDX-License-Identifier: GPL-2.0-only
// What is known of one bahr (FR-MTR-01, #254, #261), over the list of the dialog,
// which keeps its search and its place underneath.
import { ArrowRight, X } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { changedFeet, coupletFeet, footWeights, otherForms } from "./metre-search.ts";
import { type Catalogue, footColours } from "./view.ts";

/** The bahr's name, which has the focus when its details are shown, to be read out. */
export const INFO_NAME = "bahr-info";

interface Props {
  readonly cat: Catalogue;
  readonly id: string;
  /** The poem is held to this bahr already. */
  readonly kept: boolean;
  readonly onOther: (id: string) => void;
  readonly onPin: (id: string) => void;
  readonly onBack: () => void;
  readonly onClose: () => void;
}
export function BahrInfo({ cat, id, kept, onOther, onPin, onBack, onClose }: Props) {
  const { t, lang } = useTexts();
  const box = useRef<HTMLElement>(null);
  // Another form starts at its top too.
  useLayoutEffect(() => {
    box.current?.querySelector(".info-in")?.scrollTo({ top: 0 });
  }, [id]);
  const m = cat.metres.get(id);
  if (!m) return null;
  const nameOf = (x: { nameUr: string; nameEn: string }): string =>
    lang === "ur" ? x.nameUr : x.nameEn;
  const footName = (f: string): string => cat.names[f]?.[lang === "ur" ? 0 : 1] ?? f;
  const weights = footWeights(cat, id);
  const changed = changedFeet(cat, id);
  const forms = otherForms(cat, id);
  const count = coupletFeet(cat, id);
  const others = cat.aliases[id] ?? [];
  const colours = footColours(weights.map((f) => ({ ur: f.id, en: f.id })));
  return (
    <section ref={box} className="info" aria-labelledby={INFO_NAME}>
      <header>
        <IconBtn icon={<ArrowRight className="flip" />} label={t("metre.back")} onClick={onBack} />
        <IconBtn icon={<X />} label={t("do.close")} onClick={onClose} />
      </header>
      <div className="info-in">
        <h3 id={INFO_NAME} tabIndex={-1}>
          {nameOf(m)}
        </h3>
        <p className="info-line">
          {[
            cat.salim.includes(id) ? t("metre.basic") : "",
            count === null ? "" : t("metre.count").replace("N", formatNumber(count, lang)),
            t(`freq.${m.frequency}`),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <ol className="info-feet" aria-label={t("metre.feet")}>
          {weights.map((f, i) => {
            const was = changed?.[i];
            return (
              // By place: the same foot may come again.
              <li key={i}>
                <div className={`foot${colours[i] ?? 0}`}>
                  <b>{footName(f.id)}</b>
                  <Digits pattern={f.pattern} />
                </div>
                {was && <small>{t("metre.was").replace("N", footName(was))}</small>}
              </li>
            );
          })}
        </ol>
        <dl>
          {m.variants.length > 0 && (
            <>
              <dt>{t("metre.variants")}</dt>
              {m.variants.map((v) => (
                <dd key={v}>{t(`variant.${v}`)}</dd>
              ))}
            </>
          )}
          {others.length > 0 && (
            <>
              <dt>{t("metre.aliases")}</dt>
              <dd lang="ur" dir="rtl">
                {others.join("، ")}
              </dd>
            </>
          )}
        </dl>
        {forms.length > 0 && (
          <>
            <h4>{t(cat.mixing.includes(id) ? "metre.mixing" : "metre.forms")}</h4>
            <ul className="info-forms">
              {forms.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onOther(x.id)}>
                    <small>{nameOf(cat.metres.get(x.id) ?? m)}</small>
                    {footWeights(cat, x.id).map((f, i) => (
                      <span key={i} className={x.differs[i] ? "other" : undefined}>
                        {footName(f.id)}
                      </span>
                    ))}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {!kept && (
        <footer>
          <Btn kind="solid" label={t("bahr.pin")} onClick={() => onPin(id)} />
        </footer>
      )}
    </section>
  );
}
