// SPDX-License-Identifier: GPL-2.0-only
// Misras folded away between the shers with a miss (ADR-042): a band like a
// stack of them, which opens a sher or two at a time from either end.
import { CaretDown, CaretUp } from "@phosphor-icons/react";
import type { MouseEvent, ReactNode } from "react";
import { formatNumber } from "../i18n/messages.ts";
import { useTexts } from "../prefs.ts";
import { Tip } from "../ui/controls.tsx";
import { type End, endsOf, few, type Fold } from "./misses.ts";

interface Props {
  readonly lines: readonly Fold[];
  /** Its lines: `from` up to `to`. */
  readonly from: number;
  readonly to: number;
  /** `keys`: it was opened from the keyboard. */
  readonly onOpen: (ids: readonly number[], keys: boolean) => void;
}
export function FoldBand({ lines, from, to, onOpen }: Props) {
  const { t, lang } = useTexts();
  const count = lines.slice(from, to).filter((l) => l.text.trim() !== "").length;
  const part = (end: End, icon: ReactNode) => {
    const ids = few(lines, from, to, end);
    const label = t(end === "start" ? "miss.next" : "miss.before").replace(
      "N",
      formatNumber(ids.length, lang),
    );
    return (
      <Tip label={label}>
        <button
          type="button"
          aria-label={label}
          onClick={(e: MouseEvent) => onOpen(ids, e.detail === 0)}
        >
          {icon}
        </button>
      </Tip>
    );
  };
  const ends = endsOf(lines, from, to);
  return (
    <li className="folded">
      {ends.includes("start") && part("start", <CaretDown />)}
      <span>{t("miss.folded").replace("N", formatNumber(count, lang))}</span>
      {ends.includes("end") && part("end", <CaretUp />)}
    </li>
  );
}
