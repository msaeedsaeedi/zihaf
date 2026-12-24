// SPDX-License-Identifier: GPL-2.0-only
// The writing tools that open: the diacritics and the Urdu keyboard (§8), and
// the key to the taqti's signs.
import { Popover } from "@base-ui/react/popover";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Switch } from "@base-ui/react/switch";
import { Info, Keyboard } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import type { MessageKey } from "../i18n/messages.ts";
import { setNotation, useNotation, useTexts } from "../prefs.ts";
import { glyph, Tip } from "../ui/controls.tsx";
import { KEYMAP, KEY_ROWS } from "./keyboard.ts";
import { DIACRITICS, type Notation } from "./model.ts";

/** Keeps the caret in the misra being written. */
const keepFocus = (e: { preventDefault: () => void }): void => e.preventDefault();

interface ToolProps {
  readonly name: MessageKey;
  readonly className: string;
  readonly popup: string;
  readonly icon: ReactNode;
  readonly children: ReactNode;
}
const Tool = (p: ToolProps) => {
  const { t } = useTexts();
  return (
    <Popover.Root>
      <Tip label={t(p.name)}>
        <Popover.Trigger
          className={`ib ${p.className}`}
          aria-label={t(p.name)}
          onMouseDown={keepFocus}
        >
          {p.icon}
        </Popover.Trigger>
      </Tip>
      <Popover.Portal>
        <Popover.Positioner className="pop-at" sideOffset={6} align="end" collisionPadding={10}>
          <Popover.Popup
            className={`pop ${p.popup}`}
            aria-label={t(p.name)}
            initialFocus={false}
            finalFocus={false}
          >
            {p.children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export function Marks({ onMark }: { readonly onMark: (mark: string) => void }) {
  const { t } = useTexts();
  return (
    <Tool name="tools.marks" className="marks-btn" popup="marks" icon={<i aria-hidden="true" />}>
      {DIACRITICS.map((d) => (
        <button type="button" key={d.key} onMouseDown={keepFocus} onClick={() => onMark(d.mark)}>
          <b lang="ur" aria-hidden="true">{`ب${d.mark}`}</b>
          <span>{t(`marks.${d.key}`)}</span>
        </button>
      ))}
    </Tool>
  );
}

interface KeysProps {
  readonly phonetic: boolean;
  readonly onPhonetic: (on: boolean) => void;
  readonly onType: (text: string) => void;
}
/** The keyboard's switch, and its keys: each shows the Latin key and types its letter. */
export function Keys(p: KeysProps) {
  const { t } = useTexts();
  const [shift, setShift] = useState(false);
  const name = (urdu: string): string => (/\p{M}/u.test(urdu) ? `\u25CC${urdu}` : urdu);
  return (
    <Tool
      name="tools.keyboard"
      className={`keys-btn${p.phonetic ? " in" : ""}`}
      popup="keyboard"
      icon={<Keyboard weight={p.phonetic ? "fill" : "regular"} />}
    >
      <label className="switch-row">
        <span>
          {t("keyboard.phonetic")}
          <small>{t("keyboard.hint")}</small>
        </span>
        <Switch.Root className="switch" checked={p.phonetic} onCheckedChange={p.onPhonetic}>
          <Switch.Thumb />
        </Switch.Root>
      </label>
      <div className="keys" dir="ltr">
        {KEY_ROWS[shift ? "shift" : "plain"].map((row) => (
          <div key={row}>
            {Array.from(row, (key) => {
              const urdu = KEYMAP[key] ?? key;
              return (
                <button
                  type="button"
                  key={key}
                  aria-label={name(urdu)}
                  // The two Arabic ligatures (U+FDFA, U+FDFD) are many letters wide.
                  className={/[\uFDF0-\uFDFF]/u.test(urdu) ? "wide" : undefined}
                  onMouseDown={keepFocus}
                  onClick={() => p.onType(urdu)}
                >
                  <span lang="ur">{name(urdu)}</span>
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
        </div>
      </div>
    </Tool>
  );
}

const SIGNS: readonly (readonly [Notation, string])[] = [
  ["digits", "2 1"],
  ["marks", "= -"],
];
/** What the taqti's signs mean, and the choice between the two ways to write them. */
export function Key() {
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
    <Tool name="tools.key" className="key-btn" popup="key" icon={<Info />}>
      <ul>
        {sample("l", "دل", "sound.long", "sound.longHint")}
        {sample("s", "کہ", "sound.short", "sound.shortHint")}
        {sample("l bad", "بہت", "key.bad", "key.badHint")}
        <li>
          <span className="seg guess" aria-hidden="true">
            <span className="cell foot0 l" />
          </span>
          <p>
            {t("aside.guess")}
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
    </Tool>
  );
}
