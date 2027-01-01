// SPDX-License-Identifier: GPL-2.0-only
// The way in (#142): an empty page asks one thing, what the user came to do.
// What was written before waits under it; a page loaded again goes back to its
// verse instead (Writing.tsx).
import { T } from "../i18n/T.tsx";
import type { MessageKey } from "../i18n/messages.ts";
import { X } from "@phosphor-icons/react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Btn, IconBtn } from "../ui/controls.tsx";
import type { Saved } from "./useEditor.ts";

export type Mode = "live" | "check";
export const MODES = ["live", "check"] as const;

/** Ghalib's, to try the page with; the second misra of the sher is broken on purpose. */
const TRY: readonly (readonly [MessageKey, readonly string[]])[] = [
  [
    "home.tryGhazal",
    [
      "دلِ ناداں تجھے ہوا کیا ہے",
      "آخر اس درد کی دوا کیا ہے",
      "ہم ہیں مشتاق اور وہ بیزار",
      "یا الٰہی یہ ماجرا کیا ہے",
      "میں بھی منہ میں زبان رکھتا ہوں",
      "کاش پوچھو کہ مدعا کیا ہے",
    ],
  ],
  ["home.tryBroken", ["دلِ ناداں تجھے ہوا کیا ہے", "آخر اس بہت درد کی دوا کیا ہے"]],
  ["home.tryWord", ["محبت"]],
];

interface Props {
  readonly onMode: (mode: Mode) => void;
  readonly onTry: (lines: readonly string[]) => void;
  readonly recent: readonly Saved[];
  readonly onOpen: (saved: Saved) => void;
  readonly onForget: (saved: Saved) => void;
}

function Earlier({ recent, onOpen, onForget }: Pick<Props, "recent" | "onOpen" | "onForget">) {
  const { t, lang } = useTexts();
  return (
    <section className="earlier" aria-label={t("home.earlier")}>
      <h2>{t("home.earlier")}</h2>
      <ul>
        {recent.map((s) => {
          const lines = s.lines.filter((l) => l.trim() !== "");
          return (
            <li key={s.lines.join("\n")}>
              <button type="button" onClick={() => onOpen(s)}>
                <span lang="ur" dir="rtl">
                  {lines[0]}
                </span>
                <span lang="ur" dir="rtl">
                  {lines[1] ?? "\u00A0"}
                </span>
                <small>{t("home.misras").replace("N", formatNumber(lines.length, lang))}</small>
              </button>
              <IconBtn icon={<X />} label={t("home.forget")} onClick={() => onForget(s)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const Start = ({ onMode, onTry, ...earlier }: Props) => (
  <div className="start">
    <h1>
      <T k="home.ask" />
    </h1>
    <div className="ways">
      {MODES.map((m) => (
        <button type="button" key={m} className={m} onClick={() => onMode(m)}>
          <b>
            <T k={`mode.${m}`} />
          </b>
          <span>
            <T k={`mode.${m}Hint`} />
          </span>
        </button>
      ))}
    </div>
    {earlier.recent.length > 0 ? (
      <Earlier {...earlier} />
    ) : (
      <p className="tries">
        <T k="home.try" />
        {TRY.map(([k, lines]) => (
          <Btn key={k} label={<T k={k} />} onClick={() => onTry(lines)} />
        ))}
      </p>
    )}
    <p className="howto">
      <a href="/help/">
        <T k="home.help" />
      </a>
    </p>
  </div>
);
