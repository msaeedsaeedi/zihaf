// SPDX-License-Identifier: GPL-2.0-only
// The poem at a glance (#142): a dash for each misra, longer and red where it
// is not in the bahr. The dashes and the list that opens beside them are one
// thing: the dash under the pointer grows, and the list scrolls to its misra
// and brings it forward. A press goes to the misra. On a phone the dashes lie
// along the foot of the bar, and a finger drawn along them does the same.
import { Popover } from "@base-ui/react/popover";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { formatNumber } from "../i18n/messages.ts";
import { usePhone, useTexts } from "../prefs.ts";
import { byKeyboard } from "../ui/controls.tsx";
import { type Kind, Sign } from "./Verdict.tsx";

export interface RailLine {
  readonly id: number;
  readonly n: number;
  readonly kind: Kind;
}
interface RailActs {
  /** `focus` is false for a finger: a phone's keyboard must not come up. */
  onGo(id: number, focus: boolean): void;
  /** A misra's text as it is now: the list alone shows it, when it opens. */
  textOf(id: number): string;
}
interface Props {
  readonly lines: readonly RailLine[];
  /** The poem in one sentence, for the name and the head of the list. */
  readonly summary: string;
  readonly acts: RefObject<RailActs>;
  readonly fields: RefObject<ReadonlyMap<number, HTMLElement>>;
}

/** Index of the place in `places` nearest to `at`; -1 for none. */
export function nearest(places: readonly number[], at: number): number {
  let best = -1;
  places.forEach((p, i) => {
    if (best < 0 || Math.abs(p - at) < Math.abs((places[best] ?? 0) - at)) best = i;
  });
  return best;
}
/** Where a key goes in a list of `n` from `at`; null for a key that is not the list's. */
export function rowAfter(key: string, at: number, n: number): number | null {
  if (n === 0) return null;
  if (key === "ArrowDown") return Math.min(n - 1, at + 1);
  if (key === "ArrowUp") return Math.max(0, at - 1);
  return key === "Home" ? 0 : key === "End" ? n - 1 : null;
}
/** How much a dash grows, by its distance from the one pointed at. */
const NEAR = [1, 0.55, 0.2];
/** A finger that moves less than this has pressed, not drawn. */
const DRAWN = 8;

/** Drawn again only for new props: not at every key (#144). */
export const Rail = memo(function Rail({ lines, summary, acts, fields }: Props) {
  const { t, lang } = useTexts();
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  /** The misra pointed at, and the one the page is at. */
  const [at, setAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const centre = Math.min(at ?? now, lines.length - 1);
  const list = useRef<HTMLOListElement>(null);
  const finger = useRef<{ x: number; drawn: boolean } | null>(null);
  const pointer = useRef("mouse");
  /** The list closed because a misra was chosen, which has the focus now. */
  const gone = useRef(false);

  const ids = lines.map((l) => l.id).join();
  useEffect(() => {
    let frame = 0;
    const look = (): void => {
      frame = 0;
      const inSight = (r: DOMRect): boolean => r.bottom > 0 && r.top < innerHeight;
      // The misra being written, if it can be seen; else the one in the middle,
      // or the first or last at an end of the page, which never get there.
      const written = lines.findIndex((l) => fields.current.get(l.id) === document.activeElement);
      const field = fields.current.get(lines[written]?.id ?? -1);
      if (field && inSight(field.getBoundingClientRect())) return setNow(written);
      if (scrollY < 8) return setNow(0);
      if (scrollY + innerHeight > document.documentElement.scrollHeight - 8)
        return setNow(lines.length - 1);
      const middles = lines.map((l) => {
        const r = fields.current.get(l.id)?.closest("li")?.getBoundingClientRect();
        return r ? r.top + r.height / 2 : Infinity;
      });
      // The middle of what the bar and the keyboard leave, where a misra is taken to.
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
      const [top, foot] = [
        Number.parseFloat(scrollPaddingTop),
        Number.parseFloat(scrollPaddingBottom),
      ];
      return setNow(Math.max(0, nearest(middles, (top + innerHeight - foot) / 2)));
    };
    const soon = (): void => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    addEventListener("scroll", soon, { passive: true });
    addEventListener("resize", soon);
    document.addEventListener("focusin", soon);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", soon);
      removeEventListener("resize", soon);
      document.removeEventListener("focusin", soon);
    };
    // The misras by their IDs: `lines` is new at every render.
  }, [ids]);

  const row = (i: number): HTMLElement | null =>
    list.current?.children[i]?.querySelector("button") ?? null;
  /** Brings a misra to the middle of the list. */
  const reveal = (i: number, smooth: boolean): void => {
    const box = list.current;
    const el = row(i)?.parentElement;
    if (!box || !el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({
      top: el.offsetTop - (box.clientHeight - el.offsetHeight) / 2,
      behavior: smooth && !calm ? "smooth" : "auto",
    });
  };
  const point = (i: number): void => {
    if (i < 0 || i === at) return;
    setAt(i);
    reveal(i, true);
  };
  // The list opens at the misra pointed at, or the one on the page. It comes
  // into the page a render after `open`, so this waits for the list itself.
  const [shown, setShown] = useState(false);
  const place = useCallback((el: HTMLOListElement | null): void => {
    list.current = el;
    setShown(el !== null);
  }, []);
  useLayoutEffect(() => {
    if (shown) reveal(centre, false);
  }, [shown]);

  const dashAt = (e: PointerEvent<HTMLElement>): number => {
    const dashes = [...e.currentTarget.querySelectorAll("i")].map((d) => d.getBoundingClientRect());
    return phone
      ? nearest(
          dashes.map((r) => r.left + r.width / 2),
          e.clientX,
        )
      : nearest(
          dashes.map((r) => r.top + r.height / 2),
          e.clientY,
        );
  };
  const go = (i: number, focus: boolean): void => {
    const line = lines[i];
    if (!line) return;
    gone.current = true;
    acts.current.onGo(line.id, focus);
  };
  const change = (next: boolean): void => {
    setOpen(next);
    if (next) gone.current = false;
    else setAt(null);
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const to = rowAfter(e.key, centre, lines.length);
    if (to === null) return;
    e.preventDefault();
    row(to)?.focus({ preventScroll: true });
    point(to);
  };

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger
        className="rail"
        openOnHover
        delay={60}
        closeDelay={250}
        aria-label={`${t("rail.label")}${summary === "" ? "" : `: ${summary}`}`}
        onPointerDown={(e) => {
          pointer.current = e.pointerType;
          if (e.pointerType === "mouse") return;
          finger.current = { x: e.clientX, drawn: false };
          e.currentTarget.setPointerCapture(e.pointerId);
          setAt(dashAt(e));
        }}
        onPointerMove={(e) => {
          const f = finger.current;
          if (e.pointerType !== "mouse") {
            if (!f) return;
            f.drawn ||= Math.abs(e.clientX - f.x) > DRAWN;
            if (!f.drawn) return;
            setOpen(true);
          }
          point(dashAt(e));
        }}
        onPointerUp={(e) => {
          if (finger.current?.drawn) {
            go(dashAt(e), false);
            change(false);
          }
        }}
        onPointerCancel={() => {
          finger.current = null;
          change(false);
        }}
        onPointerLeave={(e) => {
          // The mouse may be on its way to the list, which keeps the place; a
          // finger leaves with every tap, before the list opens.
          if (!open && e.pointerType === "mouse") setAt(null);
        }}
        onClick={(e) => {
          const drawn = finger.current?.drawn === true;
          finger.current = null;
          // A key, or a finger's tap, opens the list; the mouse has it open already.
          if (e.detail === 0 || (pointer.current !== "mouse" && !drawn)) return;
          e.preventBaseUIHandler();
          if (!drawn) go(centre, true);
        }}
      >
        {lines.map((l, i) => (
          <i
            key={l.id}
            className={`${l.kind}${i === now ? " now" : ""}`}
            style={
              { "--near": at === null ? 0 : (NEAR[Math.abs(i - centre)] ?? 0) } as CSSProperties
            }
          />
        ))}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="pop-at"
          side={phone ? "bottom" : "left"}
          sideOffset={6}
          collisionPadding={10}
        >
          <Popover.Popup
            className="pop overview"
            initialFocus={(how) => (byKeyboard(how) ? row(centre) : false)}
            finalFocus={(how) => !gone.current && byKeyboard(how)}
          >
            {summary !== "" && <p className="hint">{summary}</p>}
            {/* The keys move between its buttons, as in a toolbar. */}
            <ol ref={place} onKeyDown={onKeyDown}>
              {lines.map((l, i) => (
                <li
                  key={l.id}
                  className={i === centre ? "at" : undefined}
                  style={{ "--off": Math.min(4, Math.abs(i - centre)) } as CSSProperties}
                >
                  <Popover.Close
                    tabIndex={i === centre ? 0 : -1}
                    aria-current={i === now ? "location" : undefined}
                    onPointerMove={(e) => {
                      if (e.pointerType === "mouse" && i !== at) setAt(i);
                    }}
                    onClick={() => go(i, pointer.current === "mouse")}
                  >
                    <Sign kind={l.kind} />
                    <span className="num">{formatNumber(l.n, lang)}</span>
                    <span className="words" lang="ur" dir="rtl">
                      {acts.current.textOf(l.id)}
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
});
