// SPDX-License-Identifier: GPL-2.0-only
// The poem at a glance (#142): a dash for each misra, longer and red where it
// is not in the bahr. It opens into the list of misras, and one goes to its
// place. On a phone it lies along the foot of the bar.
import { Popover } from "@base-ui/react/popover";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { byKeyboard } from "../ui/controls.tsx";
import { kindOf, Sign } from "./Verdict.tsx";
import type { View } from "./view.ts";

export interface RailLine {
  readonly id: number;
  readonly n: number;
  readonly text: string;
  readonly view: View | undefined;
  readonly accepted: boolean;
}
interface Props {
  readonly lines: readonly RailLine[];
  /** The poem in one sentence, for the name and the head of the list. */
  readonly summary: string;
  readonly onGo: (id: number) => void;
}
export function Rail({ lines, summary, onGo }: Props) {
  const { t, lang } = useTexts();
  return (
    <Popover.Root>
      <Popover.Trigger
        className="rail"
        openOnHover
        delay={80}
        closeDelay={250}
        aria-label={`${t("rail.label")}${summary === "" ? "" : `: ${summary}`}`}
      >
        {lines.map((l) => (
          <i key={l.id} className={kindOf(l.view, l.accepted)} />
        ))}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="pop-at" side="left" sideOffset={6} collisionPadding={10}>
          <Popover.Popup className="pop overview" initialFocus={byKeyboard} finalFocus={false}>
            {summary !== "" && <p className="hint">{summary}</p>}
            <ol>
              {lines.map((l) => (
                <li key={l.id}>
                  <Popover.Close onClick={() => onGo(l.id)}>
                    <Sign kind={kindOf(l.view, l.accepted)} />
                    <span className="num">{formatNumber(l.n, lang)}</span>
                    <span className="words" lang="ur" dir="rtl">
                      {l.text}
                    </span>
                  </Popover.Close>
                </li>
              ))}
            </ol>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
