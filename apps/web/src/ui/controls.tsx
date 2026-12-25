// SPDX-License-Identifier: GPL-2.0-only
// The buttons of the site (ADR-042): an icon with its name in a tooltip, or a
// word alone; never the two side by side.
import { Tooltip } from "@base-ui/react/tooltip";
import { type ComponentProps, Fragment, type ReactElement, type ReactNode } from "react";
import { useTexts } from "../prefs.ts";
import { type Notation, showWeight, type Weight } from "../taqti/model.ts";

export function Tip({
  label,
  side = "top",
  children,
}: {
  readonly label: string;
  /** Where it opens, so that it covers no button beside its own. */
  readonly side?: "top" | "bottom";
  readonly children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner className="tip-at" side={side} sideOffset={6}>
          <Tooltip.Popup className="tip">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** A panel that also opens on hover takes the focus only when it is opened by keyboard. */
export const byKeyboard = (how: string): boolean => how === "keyboard";

interface IconBtnProps extends Omit<ComponentProps<"button">, "children"> {
  readonly icon: ReactNode;
  readonly label: string;
}
export const IconBtn = ({ icon, label, className, ...rest }: IconBtnProps) => (
  <Tip label={label}>
    <button type="button" className={`ib ${className ?? ""}`} aria-label={label} {...rest}>
      {icon}
    </button>
  </Tip>
);

interface BtnProps extends Omit<ComponentProps<"button">, "children"> {
  readonly label: ReactNode;
  readonly kind?: "plain" | "solid" | "bad";
}
export const Btn = ({ label, kind = "plain", className, ...rest }: BtnProps) => (
  <button type="button" className={`btn ${kind} ${className ?? ""}`} {...rest}>
    {label}
  </button>
);

/** A metre's weights as poets write them, foot by foot: 2122 1212 22. */
export const Digits = ({ pattern }: { readonly pattern: string }) => (
  <span className="digits" dir="ltr">
    {digits(pattern)}
  </span>
);
export const digits = (pattern: string): string =>
  pattern.replace(/\(=\)/g, "2").replace(/=/g, "2").replace(/-/g, "1").replace(/[/+]+/g, " ");

export const glyph = (w: Weight | "x" | null, notation: Notation): string =>
  w === null ? "" : w === "x" ? "×" : showWeight(w, notation);

/** The names of feet in a row, set apart by room alone. */
export function FootNames({ feet }: { readonly feet: readonly (readonly [string, string])[] }) {
  const { lang } = useTexts();
  return feet.map(([ur, en], i) => (
    // By place: the same foot may come again. The space is for a screen reader.
    <Fragment key={i}>
      <span className="foot-name">{lang === "ur" ? ur : en}</span>{" "}
    </Fragment>
  ));
}
