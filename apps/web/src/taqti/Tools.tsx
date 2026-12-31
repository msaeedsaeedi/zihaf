// SPDX-License-Identifier: GPL-2.0-only
// The writing tools that open: the menu of what is seldom needed, the key to
// the taqti's signs, and the keyboard on screen (§8).
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Switch } from "@base-ui/react/switch";
import {
  ArrowElbowDownLeft,
  ArrowUUpLeft,
  ArrowUUpRight,
  Backspace,
  DotsThree,
  Keyboard,
  Trash,
  X,
} from "@phosphor-icons/react";
import { memo, type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { MessageKey } from "../i18n/messages.ts";
import { setNotation, useNotation, usePhone, useTexts } from "../prefs.ts";
import { glyph, IconBtn, Tip } from "../ui/controls.tsx";
import { Toolbar } from "../ui/Toolbar.tsx";
import { KEY_ROWS, KEYMAP } from "./keyboard.ts";
import { DIACRITICS, type Notation } from "./model.ts";

interface MenuTool {
  readonly name: MessageKey;
  readonly className: string;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}
const SIGNS: readonly (readonly [Notation, string])[] = [
  ["digits", "2 1"],
  ["marks", "= -"],
];
/** How weights are written, in the menu itself: it stays open, so the change is seen. */
export function NotationItems() {
  const { t } = useTexts();
  const notation = useNotation();
  return (
    <Menu.RadioGroup
      className="menu-signs"
      value={notation}
      onValueChange={(v: Notation) => setNotation(v)}
      aria-label={t("key.notation")}
    >
      <span aria-hidden="true">{t("key.notation")}</span>
      {SIGNS.map(([value, signs]) => (
        <Menu.RadioItem key={value} value={value} closeOnClick={false} dir="ltr">
          {signs}
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  );
}

function ToolMenu({ tools }: { readonly tools: readonly MenuTool[] }) {
  const { t } = useTexts();
  return (
    <Menu.Root modal={false}>
      <Tip label={t("tools.menu")}>
        <Menu.Trigger className="ib menu-btn" aria-label={t("tools.menu")}>
          <DotsThree weight="bold" />
        </Menu.Trigger>
      </Tip>
      <Menu.Portal>
        <Menu.Positioner className="pop-at" sideOffset={6} align="end">
          <Menu.Popup className="pop menu">
            <NotationItems />
            {tools.map((x) => (
              <Menu.Item
                key={x.name}
                className={`menu-item ${x.className}`}
                disabled={x.disabled}
                onClick={x.onClick}
              >
                {t(x.name)}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

interface ToolActs {
  onKeys(): void;
  onUndo(): void;
  onRedo(): void;
  onClear(): void;
  onSigns(): void;
}
interface WritingToolsProps {
  /** The keyboard on screen is open. */
  readonly keys: boolean;
  /** A Latin key types its Urdu letter. */
  readonly phonetic: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly canClear: boolean;
  readonly acts: RefObject<ToolActs>;
}
/** The tools beside the bahr. Drawn again only for new props (#144). */
export const WritingTools = memo(function WritingTools(p: WritingToolsProps) {
  const { t, lang } = useTexts();
  const { keys, acts } = p;
  // Beside a bahr's name a phone has room for four.
  const phone = usePhone();
  const clear = (): void => acts.current.onClear();
  return (
    <Toolbar label={t("tools.label")}>
      <IconBtn
        icon={
          <>
            <Keyboard weight={keys ? "fill" : "regular"} />
            {/* Seen before a letter comes out in Urdu unasked. */}
            {p.phonetic && <span className="lit" aria-hidden="true" />}
          </>
        }
        className={`keys-btn${keys ? " in" : ""}`}
        label={
          p.phonetic
            ? `${t("tools.keyboard")}${lang === "ur" ? "، " : ", "}${t("keyboard.on")}`
            : t("tools.keyboard")
        }
        aria-expanded={keys}
        onClick={() => acts.current.onKeys()}
      />
      <IconBtn
        icon={<ArrowUUpRight className="flip" />}
        className="undo"
        label={t("tools.undo")}
        disabled={!p.canUndo}
        onClick={() => acts.current.onUndo()}
      />
      <IconBtn
        icon={<ArrowUUpLeft className="flip" />}
        className="redo"
        label={t("tools.redo")}
        disabled={!p.canRedo}
        onClick={() => acts.current.onRedo()}
      />
      {!phone && (
        <IconBtn
          icon={<Trash />}
          className="clear"
          label={t("tools.clear")}
          disabled={!p.canClear}
          onClick={clear}
        />
      )}
      <ToolMenu
        tools={[
          { name: "tools.key", className: "key-btn", onClick: () => acts.current.onSigns() },
          ...(phone
            ? [
                {
                  name: "tools.clear",
                  className: "clear bad",
                  disabled: !p.canClear,
                  onClick: clear,
                } as const,
              ]
            : []),
        ]}
      />
    </Toolbar>
  );
});

/** Keeps the caret in the misra being written. */
const keepFocus = (e: { preventDefault: () => void }): void => e.preventDefault();

interface KeysProps {
  readonly phonetic: boolean;
  readonly onPhonetic: (on: boolean) => void;
  readonly onType: (text: string) => void;
  readonly onEnter: () => void;
  readonly onErase: () => void;
  /** The keys take more room, or less. */
  readonly onSize: () => void;
  readonly onClose: () => void;
}
/**
 * The keyboard, along the foot of the screen, so the misra being written stays
 * in sight. Each key types its letter and shows the Latin key that does too.
 */
export function Keys(p: KeysProps) {
  const { t } = useTexts();
  const [shift, setShift] = useState(false);
  const dock = useRef<HTMLElement>(null);
  const size = useRef(p.onSize);
  useLayoutEffect(() => {
    size.current = p.onSize;
  });
  // The page keeps as much room under the verse as the keys take, whatever that
  // is: a row comes with Shift, and the names are longer in Urdu.
  useLayoutEffect(() => {
    const el = dock.current;
    if (!el) return undefined;
    const page = document.documentElement.style;
    const say = (): void => {
      page.setProperty("--dock", `${el.offsetHeight}px`);
      size.current();
    };
    const watch = new ResizeObserver(say);
    watch.observe(el);
    return () => {
      watch.disconnect();
      page.removeProperty("--dock");
    };
  }, []);
  const shown = (urdu: string): string => (/\p{M}/u.test(urdu) ? `\u25CC${urdu}` : urdu);
  return (
    <section ref={dock} className="dock" aria-label={t("tools.keyboard")}>
      <div className="dock-in">
        <header>
          <span className="for-touch">{t("tools.keyboard")}</span>
          <label className="switch-row">
            <Switch.Root className="switch" checked={p.phonetic} onCheckedChange={p.onPhonetic}>
              <Switch.Thumb />
            </Switch.Root>
            {t("keyboard.phonetic")}
          </label>
          <IconBtn icon={<X />} label={t("do.close")} className="shut" onClick={p.onClose} />
        </header>
        <div className="keys" dir="ltr">
          <div className="marks" role="group" aria-label={t("tools.marks")}>
            {DIACRITICS.map((d) => (
              <button
                type="button"
                key={d.key}
                onMouseDown={keepFocus}
                onClick={() => p.onType(d.mark)}
              >
                <span lang="ur" aria-hidden="true">{`ب${d.mark}`}</span>
                <small>{t(`marks.${d.key}`)}</small>
              </button>
            ))}
          </div>
          {KEY_ROWS[shift ? "shift" : "plain"].map((row) => (
            <div key={row}>
              {Array.from(row, (key) => {
                const urdu = KEYMAP[key] ?? key;
                return (
                  <button
                    type="button"
                    key={key}
                    aria-label={shown(urdu)}
                    // The two Arabic ligatures (U+FDFA, U+FDFD) are many letters wide.
                    className={/[\uFDF0-\uFDFF]/u.test(urdu) ? "wide" : undefined}
                    onMouseDown={keepFocus}
                    onClick={() => p.onType(urdu)}
                  >
                    <span lang="ur">{shown(urdu)}</span>
                    <kbd aria-hidden="true">{key}</kbd>
                  </button>
                );
              })}
            </div>
          ))}
          <div>
            <button
              type="button"
              className="shift"
              aria-pressed={shift}
              onMouseDown={keepFocus}
              onClick={() => setShift(!shift)}
            >
              Shift
            </button>
            <button
              type="button"
              className="space"
              onMouseDown={keepFocus}
              onClick={() => p.onType(" ")}
            >
              {t("keyboard.space")}
            </button>
            {/* Parts a compound without a space (R-TOK-010). Not in the 2015 map, so not in KEYMAP. */}
            <button
              type="button"
              className="half"
              onMouseDown={keepFocus}
              onClick={() => p.onType("\u200C")}
            >
              {t("keyboard.half")}
            </button>
            <button
              type="button"
              className="erase"
              aria-label={t("keyboard.erase")}
              onMouseDown={keepFocus}
              onClick={p.onErase}
            >
              <Backspace />
            </button>
            <button
              type="button"
              className="enter"
              aria-label={t("misra.add")}
              onMouseDown={keepFocus}
              onClick={p.onEnter}
            >
              <ArrowElbowDownLeft />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** What the taqti's signs mean, and the choice between the two ways to write them. */
export function Key(p: { readonly open: boolean; readonly onClose: () => void }) {
  const { t } = useTexts();
  const notation = useNotation();
  const sample = (
    kind: "l" | "s" | "l bad",
    letters: string,
    name: MessageKey,
    hint: MessageKey,
  ) => (
    <li>
      <span className={`cell foot0 ${kind}`} aria-hidden="true">
        <em lang="ur">{letters}</em>
        <b dir="ltr">{glyph(kind === "s" ? "-" : "=", notation)}</b>
      </span>
      <p>
        {t(name)}
        <small>{t(hint)}</small>
      </p>
    </li>
  );
  return (
    <Dialog.Root
      open={p.open}
      onOpenChange={(open) => {
        if (!open) p.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="scrim" />
        <Dialog.Popup className="picker key">
          <header>
            <Dialog.Title>{t("tools.key")}</Dialog.Title>
            <IconBtn icon={<X />} label={t("do.close")} onClick={p.onClose} />
          </header>
          <ul>
            {sample("l", "دل", "sound.long", "sound.longHint")}
            {sample("s", "کہ", "sound.short", "sound.shortHint")}
            {sample("l bad", "بہت", "key.bad", "key.badHint")}
            <li>
              <span className="seg guess" aria-hidden="true">
                <span className="cell foot0 l" />
              </span>
              <p>
                {t("key.guess")}
                <small>{t("word.guessed")}</small>
              </p>
            </li>
          </ul>
          <p className="hint">{t("key.feet")}</p>
          <RadioGroup
            className="signs"
            value={notation}
            onValueChange={(v: Notation) => setNotation(v)}
            aria-label={t("key.notation")}
          >
            <span className="hint">{t("key.notation")}</span>
            {SIGNS.map(([value, signs]) => (
              <Radio.Root key={value} value={value} aria-label={signs} dir="ltr">
                {signs}
              </Radio.Root>
            ))}
          </RadioGroup>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
