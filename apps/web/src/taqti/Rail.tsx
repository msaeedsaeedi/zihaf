// SPDX-License-Identifier: GPL-2.0-only
// The poem at a glance (#142): a dash for each misra, longer and red where it
// is not in the bahr; in a long poem a dash for several, red if one of them is
// not. The dashes and the list that opens beside them are one thing: the dash
// under the pointer grows, and the list scrolls to its misra and brings it
// forward, a miss near the pointer before the misra under it. A press goes to
// the misra. On a phone the dashes lie along the foot of the bar, and a finger
// drawn along them does the same.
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
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { formatNumber } from "../i18n/messages.ts";
import { usePhone, useTexts } from "../prefs.ts";
import { byKeyboard } from "../ui/controls.tsx";
import { aimed, dashes, isMiss } from "./misses.ts";
import { rowOf } from "./useEditor.ts";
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
/** The rail's share of the window's height, its padding above and below, and the page's beside it on a phone, as in the styles. */
const [TALL, PAD, SIDE] = [0.62, 10, 16];
/** The room the filter takes beside it on a phone. */
const FILTER = 56;
/** Least room for a dash and the gap after it: down the page, and along a phone's bar. */
const [PITCH, PHONE_PITCH] = [4, 6];
/** A miss this near to the pointer is what it means, in pixels. */
const SNAP = 7;
/** The room for the rail, in pixels. */
const useRoom = (phone: boolean): number =>
  useSyncExternalStore(
    (fn) => {
      addEventListener("resize", fn);
      return () => removeEventListener("resize", fn);
    },
    () => (phone ? innerWidth - 2 * SIDE - FILTER : Math.floor(innerHeight * TALL) - 2 * PAD),
    () => 400,
  );
/** How much a dash grows, by its distance from the one pointed at. */
const NEAR = [1, 0.55, 0.2];
/** A finger that moves less than this has pressed, not drawn. */
const DRAWN = 8;

/** Drawn again only for new props: not at every key (#144). */
export const Rail = memo(function Rail({ lines, summary, acts, fields }: Props) {
  const { t } = useTexts();
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  /** The misra pointed at, and the one the page is at. */
  const [at, setAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const centre = Math.min(at ?? now, lines.length - 1);
  const room = useRoom(phone);
  const kinds = useMemo(() => lines.map((l) => l.kind), [lines]);
  const marks = useMemo(
    () => dashes(kinds, room / (phone ? PHONE_PITCH : PITCH)),
    [kinds, room, phone],
  );
  const markOf = (i: number): number => marks.findIndex((d) => i >= d.from && i < d.to);
  const [atMark, nowMark] = [at === null ? null : markOf(centre), markOf(now)];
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
        const r = rowOf(fields.current.get(l.id))?.getBoundingClientRect();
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
    const top = el.offsetTop - (box.clientHeight - el.offsetHeight) / 2;
    // A long way would still be scrolling when the pointer is elsewhere.
    const near = Math.abs(top - box.scrollTop) < box.clientHeight;
    box.scrollTo({ top, behavior: smooth && near && !calm ? "smooth" : "instant" });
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
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    if (!phone) {
      const long = r.height - 2 * PAD;
      return aimed((e.clientY - r.top - PAD) / long, kinds, (SNAP * kinds.length) / long);
    }
    // Along the bar, the way the page reads.
    const far = getComputedStyle(el).direction === "rtl" ? r.right - e.clientX : e.clientX - r.left;
    return aimed(far / r.width, kinds, (SNAP * kinds.length) / r.width);
  };
  const go = (i: number, focus: boolean): void => {
    const line = lines[i];
    if (!line) return;
    gone.current = true;
    acts.current.onGo(line.id, focus);
  };
  // The same for every row and render, so a row is drawn again only when it changes.
  const aim = useCallback((i: number): void => setAt(i), []);
  const latest = useRef(go);
  useLayoutEffect(() => {
    latest.current = go;
  });
  const pick = useCallback((i: number): void => latest.current(i, pointer.current === "mouse"), []);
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
        {marks.map((d, k) => (
          <i
            key={d.from}
            className={`${d.kind}${d.to - d.from > 1 ? " many" : ""}${k === nowMark ? " now" : ""}`}
            style={
              {
                "--near": atMark === null ? 0 : (NEAR[Math.abs(k - atMark)] ?? 0),
                "--missing": d.missing,
              } as CSSProperties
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
                <Row
                  key={l.id}
                  line={l}
                  text={acts.current.textOf(l.id)}
                  i={i}
                  off={Math.min(4, Math.abs(i - centre))}
                  now={i === now}
                  onAim={aim}
                  onPick={pick}
                />
              ))}
            </ol>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
});

interface RowProps {
  readonly line: RailLine;
  readonly text: string;
  readonly i: number;
  /** How far it is from the misra pointed at, 4 at most. */
  readonly off: number;
  /** The misra the page is at. */
  readonly now: boolean;
  readonly onAim: (i: number) => void;
  readonly onPick: (i: number) => void;
}
/** A misra of the list: a thousand of them are not drawn again as the pointer moves. */
const Row = memo(function Row({ line, text, i, off, now, onAim, onPick }: RowProps) {
  const { lang } = useTexts();
  const className = `${off === 0 ? "at" : ""}${isMiss(line.kind) ? " miss" : ""}`.trim();
  return (
    <li className={className || undefined} style={{ "--off": off } as CSSProperties}>
      <Popover.Close
        tabIndex={off === 0 ? 0 : -1}
        aria-current={now ? "location" : undefined}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && off !== 0) onAim(i);
        }}
        onClick={() => onPick(i)}
      >
        <Sign kind={line.kind} />
        <span className="num">{formatNumber(line.n, lang)}</span>
        <span className="words" lang="ur" dir="rtl">
          {text}
        </span>
      </Popover.Close>
    </li>
  );
});
