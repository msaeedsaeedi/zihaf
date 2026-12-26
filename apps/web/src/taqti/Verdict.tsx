// SPDX-License-Identifier: GPL-2.0-only
// What is said of a misra (#142): a sign at the start of its own row. All there
// is to say and to do about the misra opens from the sign, and the other bahrs
// from the bahr row's name; what is wrong with a word is on the word (Rack.tsx).
import { Popover } from "@base-ui/react/popover";
import {
  CheckCircle,
  CircleDashed,
  MinusCircle,
  Question,
  User,
  WarningCircle,
} from "@phosphor-icons/react";
import type { MouseEvent, ReactNode } from "react";
import type { MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, byKeyboard, Digits } from "../ui/controls.tsx";
import { breakText } from "./faults.ts";
import { type Catalogue, type Note, otherBahrs, type View, type Zer } from "./view.ts";

/** `zer`: it fits, but only with an izafat that nobody typed (R-CRW-012). */
export type Kind = View["level"] | "ok" | "zer";
export const kindOf = (view: View | undefined, ok: boolean): Kind => {
  if (view === undefined) return "pending";
  if (ok) return "ok";
  return view.level === "fits" && view.zers.some((z) => z.text !== null) ? "zer" : view.level;
};

const SIGN: Readonly<Record<Exclude<Kind, "pending">, readonly [MessageKey, ReactNode]>> = {
  ok: ["verdict.accepted", <User key="i" weight="fill" />],
  fits: ["verdict.fits", <CheckCircle key="i" weight="fill" />],
  zer: ["verdict.zer", <Question key="i" weight="bold" />],
  notSure: ["verdict.notSure", <Question key="i" weight="bold" />],
  broken: ["verdict.broken", <WarningCircle key="i" weight="fill" />],
  unknown: ["verdict.unknown", <Question key="i" weight="bold" />],
  unfinished: ["verdict.unfinished", <CircleDashed key="i" weight="bold" />],
  unchecked: ["verdict.unchecked", <MinusCircle key="i" weight="bold" />],
};
export const Sign = ({ kind }: { readonly kind: Kind }) => (
  <span className={`st ${kind}`} aria-hidden="true">
    {kind === "pending" ? <CircleDashed weight="bold" /> : SIGN[kind][1]}
  </span>
);

const NOTE: Readonly<Record<Note["kind"], MessageKey>> = {
  guess: "note.guess",
  zer: "note.zer",
  short: "note.short",
  close: "note.close",
  ties: "note.ties",
};

/** The verdict in words. */
export function useVerdict(view: View | undefined, ok: boolean, inFree: boolean): string {
  const { t, lang } = useTexts();
  const kind = kindOf(view, ok);
  if (!view || kind === "pending") return "";
  if (kind === "broken") {
    if (view.breaks.length === 0) return t(inFree ? "verdict.offFoot" : "verdict.offBahr");
    return view.breaks
      .map((b) => breakText(b, view.hedged, t, lang))
      .join(lang === "ur" ? "۔ " : ". ");
  }
  return `${t(SIGN[kind][0])}${view.reason ? ` ${view.reason.en}` : ""}`;
}

interface OpenProps {
  readonly className: string;
  readonly label: string;
  readonly report?: number;
  readonly icon: ReactNode;
  readonly children: ReactNode;
}
const Opens = (p: OpenProps) => (
  <Popover.Root>
    <Popover.Trigger
      className={p.className}
      openOnHover
      delay={120}
      closeDelay={220}
      aria-label={p.label}
      data-report={p.report}
    >
      {p.icon}
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner className="pop-at" sideOffset={4} collisionPadding={12} align="start">
        <Popover.Popup className="pop about" initialFocus={byKeyboard}>
          {p.children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
);

interface BahrProps {
  readonly view: View;
  readonly cat: Catalogue;
  readonly onPin: (metre: string) => void;
}
function useOthers({ view, cat }: Pick<BahrProps, "view" | "cat">) {
  const { lang } = useTexts();
  const nameOf = (id: string): string => {
    const m = cat.metres.get(id);
    return m ? (lang === "ur" ? m.nameUr : m.nameEn) : id;
  };
  const lists = (["near", "fits"] as const).flatMap((kind) => {
    const ids = otherBahrs(view, kind, nameOf);
    return ids.length === 0 ? [] : [{ kind, ids }];
  });
  return { nameOf, lists };
}
function Bahrs(p: BahrProps) {
  const { t } = useTexts();
  const { nameOf, lists } = useOthers(p);
  return lists.map(({ kind, ids }) => (
    <section key={kind}>
      <p className="hint">{t(`more.${kind}`)}</p>
      <div className="also">
        {ids.map((id) => (
          <Popover.Close key={id} onClick={() => p.onPin(id)}>
            <span>{nameOf(id)}</span>
            <Digits pattern={p.cat.metres.get(id)?.pattern ?? ""} />
          </Popover.Close>
        ))}
      </div>
    </section>
  ));
}

/** The name of the bahr row: other bahrs for the poem open from it, where there are any. */
export function BahrName(p: BahrProps) {
  const { t } = useTexts();
  const { lists } = useOthers(p);
  if (lists.length === 0) return <>{t("row.bahr")}</>;
  return (
    <Opens
      className="row-name"
      label={t("row.others")}
      icon={<span aria-hidden="true">{t("row.bahr")}</span>}
    >
      <Bahrs {...p} />
    </Opens>
  );
}

interface ZersProps {
  readonly zers: readonly Zer[];
  readonly onYes: (to: string) => void;
  readonly onNo: (word: number) => void;
  readonly onBack: (word: number) => void;
}
/** A yes and a no for each izafat the misra rests on, and what the user refused. */
export function Zers(p: ZersProps) {
  const { t } = useTexts();
  // The button pressed goes away, so the pop-up has the focus and stays open for the next.
  const answer = (act: () => void) => (e: MouseEvent<HTMLElement>) => {
    e.currentTarget.closest<HTMLElement>(".about")?.focus();
    act();
  };
  return p.zers.map(({ word, words, text }) => (
    <div className="zer-ask" key={word} role="group" aria-label={words}>
      <bdi lang="ur" className="w">
        {words}
      </bdi>
      {text === null ? (
        <>
          <span className="hint">{t("zer.refused")}</span>
          <Btn label={t("zer.back")} onClick={answer(() => p.onBack(word))} />
        </>
      ) : (
        <>
          <Btn label={t("zer.yes")} onClick={answer(() => p.onYes(text))} />
          <Btn label={t("zer.no")} onClick={answer(() => p.onNo(word))} />
        </>
      )}
    </div>
  ));
}

interface StatusProps extends BahrProps {
  readonly id: number;
  readonly ok: boolean;
  readonly inFree: boolean;
  readonly onReport: () => void;
  readonly onText: (text: string) => void;
  readonly onZer: (to: string) => void;
  readonly onRefuse: (word: number, on: boolean) => void;
  readonly onAccept: () => void;
  readonly onDelete: () => void;
}
export function Status(p: StatusProps) {
  const { t } = useTexts();
  const { view, ok } = p;
  const kind = kindOf(view, ok);
  const text = useVerdict(view, ok, p.inFree);
  if (kind === "pending") return <>{t("row.yours")}</>;
  const off = kind === "broken" || kind === "unknown";
  // With no bahr row there is no name to open the bahrs from.
  const bare = view.taqti?.cols.every((c) => c.need === null) ?? true;
  return (
    <Opens
      className={`sign${view.notes.length > 0 && !ok ? " noted" : ""}`}
      label={text}
      report={p.id}
      icon={<Sign kind={kind} />}
    >
      <p className={`said ${kind}`}>{text}</p>
      {kind === "broken" && view.breaks.length > 0 && <p className="hint">{t("note.cause")}</p>}
      {!ok && (
        <Zers
          zers={view.zers}
          onYes={p.onZer}
          onNo={(word) => p.onRefuse(word, true)}
          onBack={(word) => p.onRefuse(word, false)}
        />
      )}
      {!ok &&
        view.notes.map((n) => {
          const { text: put } = n;
          return (
            <div className="note" key={`${n.kind} ${n.words}`}>
              <span>
                {t(NOTE[n.kind])}{" "}
                <bdi lang="ur" className="w">
                  {n.words}
                </bdi>
              </span>
              {put !== undefined && (
                <Popover.Close render={<Btn label={t("do.put")} />} onClick={() => p.onText(put)} />
              )}
            </div>
          );
        })}
      {bare && <Bahrs view={view} cat={p.cat} onPin={p.onPin} />}
      <footer>
        {(off || ok) && (
          <Popover.Close
            render={<Btn label={t(ok ? "do.unaccept" : "do.accept")} className="accept" />}
            onClick={p.onAccept}
          />
        )}
        <Popover.Close
          render={<Btn label={t("do.report")} className="report-btn" />}
          onClick={p.onReport}
        />
        <Popover.Close
          render={<Btn kind="bad" label={t("misra.delete")} className="delete" />}
          onClick={p.onDelete}
        />
      </footer>
    </Opens>
  );
}
