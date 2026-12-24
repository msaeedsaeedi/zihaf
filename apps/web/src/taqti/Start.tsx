// SPDX-License-Identifier: GPL-2.0-only
// The way in (#142): an empty page asks one thing, what the user came to do.
// Someone with a verse in the browser never sees it.
import { T } from "../i18n/T.tsx";
import type { MessageKey } from "../i18n/messages.ts";
import { Btn } from "../ui/controls.tsx";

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
}
export const Start = ({ onMode, onTry }: Props) => (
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
    <p className="tries">
      <T k="home.try" />
      {TRY.map(([k, lines]) => (
        <Btn key={k} label={<T k={k} />} onClick={() => onTry(lines)} />
      ))}
    </p>
  </div>
);
