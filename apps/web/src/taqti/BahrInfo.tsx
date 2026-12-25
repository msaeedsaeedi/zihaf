// SPDX-License-Identifier: GPL-2.0-only
// What is known of one bahr (FR-MTR-01, #254, #261), over the list of the dialog,
// which keeps its search and its place underneath.
import { ArrowRight, X } from "@phosphor-icons/react";
import { useId } from "react";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { changedFeet, coupletFeet, footWeights, otherForms } from "./metre-search.ts";
import { type Catalogue, footColours } from "./view.ts";

/** The name of the bahr on top, which has the focus when it is shown, to be read out. */
export const infoName = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(".info h3")].at(-1) ?? null;

interface Props {
  readonly cat: Catalogue;
  readonly id: string;
  /** The poem is held to this bahr already. */
  readonly kept: boolean;
  /** Another bahr's details lie over these, which keep their place for Back. */
  readonly under: boolean;
  /** Back leads to another bahr's details, not to the list. */
  readonly deep: boolean;
  readonly onOther: (id: string) => void;
  readonly onPin: (id: string) => void;
  /** To build a bahr that starts as this one; null if its feet are not among those to build of. */
  readonly onBuild: (() => void) | null;
  readonly onBack: () => void;
  readonly onClose: () => void;
}
export function BahrInfo(p: Props) {
  const { cat, id, onBuild } = p;
  const { t, lang } = useTexts();
  const name = useId();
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
  const facts: (readonly [MessageKey, string])[] = [];
  if (cat.salim.includes(id)) facts.push(["metre.form", t("metre.isBasic")]);
  if (count !== null)
    facts.push(["metre.couplet", t("metre.count").replace("N", formatNumber(count, lang))]);
  facts.push(["metre.use", t(`freq.${m.frequency}`)]);
  return (
    <section className="info" aria-labelledby={name} inert={p.under}>
      <header>
        <IconBtn
          icon={<ArrowRight className="flip" />}
          label={t(p.deep ? "metre.prev" : "metre.back")}
          onClick={p.onBack}
        />
        <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
      </header>
      <div className="info-in">
        <h3 id={name} tabIndex={-1}>
          {nameOf(m)}
        </h3>
        <dl className="info-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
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
        <dl className="info-more">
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
                  <button type="button" onClick={() => p.onOther(x.id)}>
                    <small>{nameOf(cat.metres.get(x.id) ?? m)}</small>
                    {footWeights(cat, x.id).map((f, i) => (
                      <span key={i} className={x.differs[i] ? "other" : undefined}>
                        <b>{footName(f.id)}</b>
                        <Digits pattern={f.pattern} />
                      </span>
                    ))}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {(!p.kept || onBuild) && (
        <footer>
          {!p.kept && <Btn kind="solid" label={t("bahr.pin")} onClick={() => p.onPin(id)} />}
          {onBuild && <Btn label={t("own.from")} onClick={onBuild} />}
        </footer>
      )}
    </section>
  );
}
