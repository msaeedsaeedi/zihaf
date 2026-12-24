// SPDX-License-Identifier: GPL-2.0-only
// What else there is to say of a misra (#142): a word or two beside the
// verdict, and the whole of it on hover, press or Enter.
import { Popover } from "@base-ui/react/popover";
import type { ReactNode } from "react";
import { formatNumber, type MessageKey } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, Digits } from "../ui/controls.tsx";
import { type Catalogue, type Note, otherBahrs, type View } from "./view.ts";

const NOTE: Readonly<Record<Note["kind"], readonly [MessageKey, MessageKey]>> = {
  guess: ["aside.guess", "note.guess"],
  zer: ["aside.zer", "note.zer"],
  short: ["aside.short", "note.short"],
  close: ["aside.close", "note.close"],
  ties: ["aside.ties", "note.ties"],
};

function Aside(p: {
  readonly name: string;
  readonly label: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className={`aside ${p.name}`} openOnHover delay={150} closeDelay={200}>
        {p.label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="pop-at" sideOffset={4} collisionPadding={16}>
          <Popover.Popup className="pop aside-pop" initialFocus={false}>
            {p.children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface Props {
  readonly view: View;
  readonly cat: Catalogue;
  readonly onPin: (id: string) => void;
  readonly onText: (text: string) => void;
}
export function Asides({ view, cat, onPin, onText }: Props) {
  const { t, lang } = useTexts();
  const nameOf = (id: string): string => {
    const m = cat.metres.get(id);
    return m ? (lang === "ur" ? m.nameUr : m.nameEn) : id;
  };
  const bahrs = (kind: "near" | "fits") => {
    const ids = otherBahrs(view, kind, nameOf);
    if (ids.length === 0) return null;
    return (
      <Aside name={kind} label={t(`aside.${kind}`).replace("N", formatNumber(ids.length, lang))}>
        <p className="hint">{t(`more.${kind}`)}</p>
        <div className="also">
          {ids.map((id) => (
            <button type="button" key={id} onClick={() => onPin(id)}>
              <span>{nameOf(id)}</span>
              <Digits pattern={cat.metres.get(id)?.pattern ?? ""} />
            </button>
          ))}
        </div>
      </Aside>
    );
  };
  return (
    <>
      {view.notes.map((n) => {
        const [short, whole] = NOTE[n.kind];
        const { text } = n;
        return (
          <Aside key={`${n.kind} ${n.words}`} name="noted" label={t(short)}>
            <p>
              {t(whole)}{" "}
              <bdi lang="ur" className="w">
                {n.words}
              </bdi>
            </p>
            {text !== undefined && <Btn label={t("do.put")} onClick={() => onText(text)} />}
          </Aside>
        );
      })}
      {bahrs("near")}
      {bahrs("fits")}
    </>
  );
}
