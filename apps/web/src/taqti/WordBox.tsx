// SPDX-License-Identifier: GPL-2.0-only
// Where a word's panel opens on a wide screen: in the page, under its misra, so
// that no word is covered while its weight is changed (ADR-042, amended). On a
// phone it is a sheet (ui/Pop.tsx).
import { type ReactNode, useEffect, useRef } from "react";

interface Props {
  readonly label: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}
export function WordBox({ label, onClose, children }: Props) {
  const box = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    // The box comes next for the Tab key and a screen reader.
    box.current?.focus({ preventScroll: true });
    // Escape shuts it wherever the focus is, but what lies over the page goes first.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[role=dialog],[role=menu]")) return;
      close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <section
      ref={box}
      className="word-box"
      aria-label={label}
      tabIndex={-1}
      onAnimationEnd={(e) => {
        if (e.target !== e.currentTarget) return;
        // The end of it may be under the foot of the screen.
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        e.currentTarget.scrollIntoView({ block: "nearest", behavior: calm ? "instant" : "smooth" });
      }}
    >
      <div>{children}</div>
    </section>
  );
}
