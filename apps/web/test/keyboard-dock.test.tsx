// SPDX-License-Identifier: GPL-2.0-only
// The keyboard on screen (#142): the half space, the names of the marks, and
// the sign that English keys type Urdu.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { messages } from "../src/i18n/messages.ts";
import { KEYMAP } from "../src/taqti/keyboard.ts";
import { DIACRITICS } from "../src/taqti/model.ts";
import { Keys, WritingTools } from "../src/taqti/Tools.tsx";

const none = (): void => {};
const keys = renderToStaticMarkup(
  <Keys
    phonetic
    onPhonetic={none}
    onType={none}
    onEnter={none}
    onErase={none}
    onSize={none}
    onClose={none}
  />,
);
const tools = (phonetic: boolean): string =>
  renderToStaticMarkup(
    <WritingTools
      keys={false}
      phonetic={phonetic}
      canUndo={false}
      canRedo={false}
      canClear={false}
      acts={{ current: { onKeys: none, onUndo: none, onRedo: none, onClear: none, onSigns: none } }}
    />,
  );

describe("#142: the keyboard on screen", () => {
  test("R-TOK-010: a key of its own for the half space, which the 2015 map has not", () => {
    expect(keys).toMatch(/class="half"[^>]*>[^<]*نیم فاصلہ/);
    // The map is legacy's, key for key (FR-UI-02).
    expect(Object.values(KEYMAP)).not.toContain("\u200C");
  });
  test("each mark has its name to be seen, not in a tooltip alone", () => {
    for (const { key } of DIACRITICS)
      expect(keys).toContain(`<small>${messages.ur[`marks.${key}`]}</small>`);
  });
  test("the button says when English keys type Urdu, and only then", () => {
    expect(tools(true)).toContain(messages.ur["keyboard.on"]);
    expect(tools(true)).toContain('class="lit"');
    expect(tools(false)).not.toContain(messages.ur["keyboard.on"]);
    expect(tools(false)).not.toContain('class="lit"');
  });
});
