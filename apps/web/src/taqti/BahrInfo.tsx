// SPDX-License-Identifier: GPL-2.0-only
// What is known of one bahr (FR-MTR-01, #254, ADR-045), over the list it was
// opened from, which keeps its search and its place underneath.
import { ArrowRight, X } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import { useTexts } from "../prefs.ts";
import { Btn, Digits, IconBtn } from "../ui/controls.tsx";
import { familyOf, feetOf, footWeights } from "./metre-search.ts";
import { type Catalogue, footColours } from "./view.ts";

interface Props {
  readonly cat: Catalogue;
  readonly id: string;
  readonly onOther: (id: string) => void;
  readonly onPin: (id: string) => void;
  readonly onBack: () => void;
  readonly onClose: () => void;
}
export function BahrInfo({ cat, id, onOther, onPin, onBack, onClose }: Props) {
  const { t, lang } = useTexts();
  const box = useRef<HTMLElement>(null);
  // Another of the family starts at its top too, and is read out by its name.
  useLayoutEffect(() => {
    box.current?.querySelector("button")?.focus();
    box.current?.querySelector(".info-in")?.scrollTo({ top: 0 });
  }, [id]);
  const m = cat.metres.get(id);
  if (!m) return null;
  const nameOf = (x: { nameUr: string; nameEn: string }): string =>
    lang === "ur" ? x.nameUr : x.nameEn;
  const feet = feetOf(cat, id);
  const weights = footWeights(cat, id);
  const colours = footColours(feet.map(([ur, en]) => ({ ur, en })));
  const others = cat.aliases[id] ?? [];
  const family = familyOf(cat, id).flatMap((x) => cat.metres.get(x) ?? []);
  return (
    <section ref={box} className="info" aria-labelledby="bahr-info">
      <header>
        <IconBtn icon={<ArrowRight className="flip" />} label={t("metre.back")} onClick={onBack} />
        <IconBtn icon={<X />} label={t("do.close")} onClick={onClose} />
      </header>
      <div className="info-in">
        <h3 id="bahr-info">{nameOf(m)}</h3>
        <ol className="info-feet" aria-label={t("metre.feet")}>
          {feet.map(([ur, en], i) => (
            // By place: the same foot may come again.
            <li key={i} className={`foot${colours[i] ?? 0}`}>
              <b>{lang === "ur" ? ur : en}</b>
              <Digits pattern={weights[i]?.pattern ?? ""} />
            </li>
          ))}
        </ol>
        <dl>
          <dt>{t("metre.frequency")}</dt>
          <dd>{t(`freq.${m.frequency}`)}</dd>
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
        {family.length > 0 && (
          <>
            <h4>{t("metre.related")}</h4>
            <ul>
              {family.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onOther(x.id)}>
                    <span>{nameOf(x)}</span>
                    <Digits pattern={x.pattern} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <footer>
        <Btn kind="solid" label={t("bahr.pin")} onClick={() => onPin(id)} />
      </footer>
    </section>
  );
}
