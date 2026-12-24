// SPDX-License-Identifier: GPL-2.0-only
// What is said of a misra: nothing but a tick when it fits; one sentence and a
// way past it when it does not. What else there is to say stands beside it.
import { CheckCircle, Flag, Question, User, WarningCircle } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, IconBtn, Tip } from "../ui/controls.tsx";
import type { Break } from "./model.ts";
import { Asides } from "./Asides.tsx";
import type { Catalogue, View } from "./view.ts";

/** The sign at the start of the misra's own row; null when there is nothing to say. */
export function Status({ view, ok }: { readonly view: View; readonly ok: boolean }) {
  const { t } = useTexts();
  const sign: readonly [MessageKey, string, ReactNode] | null = ok
    ? ["verdict.accepted", "ok", <User key="i" weight="fill" />]
    : view.level === "fits"
      ? ["verdict.fits", "fits", <CheckCircle key="i" weight="fill" />]
      : view.level === "notSure"
        ? ["verdict.notSure", "notSure", <Question key="i" weight="bold" />]
        : view.level === "broken"
          ? ["verdict.broken", "broken", <WarningCircle key="i" weight="fill" />]
          : null;
  if (!sign) return <>{t("row.yours")}</>;
  const [key, kind, icon] = sign;
  return (
    <Tip label={t(key)}>
      <span className={`st ${kind}`} role="img" aria-label={t(key)}>
        {icon}
      </span>
    </Tip>
  );
}

const breakKey = (b: Break): MessageKey =>
  b.edit === "sub"
    ? b.needs === "="
      ? "break.long"
      : "break.short"
    : b.edit === "ins"
      ? b.times > 1
        ? "break.lessN"
        : "break.less"
      : b.times > 1
        ? "break.moreN"
        : "break.more";

const PLAIN: Partial<Record<View["level"], MessageKey>> = {
  unfinished: "verdict.unfinished",
  unknown: "verdict.unknown",
  notSure: "verdict.notSure",
  unchecked: "verdict.unchecked",
};

interface Props {
  readonly id: number;
  /** Undefined while the misra is typed, or its result is on its way. */
  readonly view: View | undefined;
  readonly ok: boolean;
  readonly inFree: boolean;
  readonly cat: Catalogue;
  readonly onReport: () => void;
  readonly onPin: (metre: string) => void;
  readonly onText: (text: string) => void;
  readonly onAccept: () => void;
  readonly onWord: () => void;
}

export function Verdict(p: Props) {
  const { t, lang } = useTexts();
  const { view } = p;
  // Its place is kept, so a verdict moves nothing.
  if (!view || view.level === "pending") return <div className="verdict" />;
  const off = !p.ok && (view.level === "broken" || view.level === "unknown");
  const plain = PLAIN[view.level];

  const sentence = (): ReactNode => {
    if (p.ok) return t("verdict.accepted");
    if (view.level === "fits") return <span className="vh">{t("verdict.fits")}</span>;
    if (plain)
      return (
        <>
          {t(plain)}
          {view.reason && (
            <span lang="en" dir="ltr">
              {" "}
              {view.reason.en}
            </span>
          )}
        </>
      );
    const [b] = view.breaks;
    if (!b) return t(p.inFree ? "verdict.offFoot" : "verdict.offBahr");
    const others = [...new Set(view.breaks.map((x) => x.word))].filter((w) => w !== b.word);
    return (
      <>
        {view.hedged && `${t("verdict.perhaps")} `}
        <bdi lang="ur" className="w">
          {b.word}
        </bdi>{" "}
        {t(breakKey(b)).replace("N", formatNumber(b.times, lang))}
        {others.length > 0 && (
          <>
            {lang === "ur" ? "۔ " : ". "}
            {t("verdict.also")}{" "}
            <bdi lang="ur" className="w">
              {others.join("، ")}
            </bdi>
          </>
        )}
      </>
    );
  };

  return (
    <div className={`verdict ${p.ok ? "ok" : view.level}`} data-result={view.text}>
      <p role="status">
        {view.breaks.length > 0 && !p.ok ? (
          <Tip label={t("note.cause")}>
            <span>{sentence()}</span>
          </Tip>
        ) : (
          sentence()
        )}
        {view.chosen.size > 0 && !p.ok && <span className="mine">{t("verdict.yours")}</span>}
      </p>
      <div className="does">
        <Asides view={view} cat={p.cat} onPin={p.onPin} onText={p.onText} />
        {off && <Btn label={t("do.accept")} className="accept" onClick={p.onAccept} />}
        {off && view.breaks.length > 0 && (
          <Btn label={t("do.reading")} className="fix" onClick={p.onWord} />
        )}
        {p.ok && <Btn label={t("do.unaccept")} onClick={p.onAccept} />}
        <IconBtn
          icon={<Flag />}
          label={t("do.report")}
          className="report-btn"
          data-report={p.id}
          onClick={p.onReport}
        />
      </div>
    </div>
  );
}
