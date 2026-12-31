// SPDX-License-Identifier: GPL-2.0-only
// Undo and Redo (#142): the caret goes back to where it was, and a change that
// no text shows is named.
import { describe, expect, test } from "bun:test";
import { type Past, remember, UNDO_PAUSE_MS } from "../src/taqti/model.ts";
import { chooseWeight, NO_CHOICES, refuseIzafat } from "../src/taqti/own.ts";
import { unseenChange, type Verse } from "../src/taqti/useEditor.ts";

const verse = (lines: string[], more: Partial<Verse> = {}): Verse => ({
  lines,
  ids: lines.map((_, i) => i),
  pin: null,
  accepted: new Set(),
  ...NO_CHOICES,
  ...more,
});
const spot = (start: number, id = 0, end = start) => ({ id, start, end });

describe("#142: the caret is kept with each step", () => {
  test("a step has the caret before the change and after it", () => {
    const [step] = remember([], verse(["دل"]), verse(["دلِ"]), 0, {
      from: spot(2),
      to: spot(3),
    });
    expect([step?.from, step?.to]).toEqual([spot(2), spot(3)]);
  });
  test("keys typed together are one step, from the first caret to the last", () => {
    let past: Past<Verse>[] = [];
    // دل typed in the middle of a line, not at its end.
    const texts = ["ہم  ہیں", "ہم د ہیں", "ہم دل ہیں"];
    for (const i of [0, 1])
      past = remember(past, verse([texts[i] ?? ""]), verse([texts[i + 1] ?? ""]), i * 100, {
        from: spot(3 + i),
        to: spot(4 + i),
      });
    expect(past).toHaveLength(1);
    expect([past[0]?.doc.lines, past[0]?.from, past[0]?.to]).toEqual([
      ["ہم  ہیں"],
      spot(3),
      spot(5),
    ]);
    // After a pause it is a step of its own, with its own caret.
    past = remember(past, verse(["ہم دل ہیں"]), verse(["ہم ہیں"]), 100 + UNDO_PAUSE_MS, {
      from: spot(3, 0, 6),
      to: spot(3),
    });
    expect(past.map((p) => p.from)).toEqual([spot(3), spot(3, 0, 6)]);
  });
});

describe("#142: what Undo took back is said where no text shows it", () => {
  const a = verse(["دل ناداں"]);
  test("a bahr, a word's weight, an accepted misra, an answer on an izafat", () => {
    expect(unseenChange(a, { ...a, pin: "hazaj-musamman-salim" })).toBe("pin");
    expect(unseenChange({ ...a, accepted: new Set(["دل ناداں"]) }, a)).toBe("accepted");
    expect(unseenChange(a, { ...a, ...chooseWeight(a, "دل ناداں", 0, "دل", "-") })).toBe("weight");
    expect(unseenChange(a, { ...a, ...refuseIzafat(a, "دل ناداں", 0, true) })).toBe("zer");
  });
  test("a change of the text is seen, and is not named", () => {
    expect(unseenChange(a, verse(["دلِ ناداں"]))).toBeNull();
    expect(unseenChange(a, { ...verse(["دلِ ناداں"]), pin: "x" })).toBeNull();
  });
  test("two verses the same in all but identity have no change", () => {
    expect(unseenChange(a, { ...a, accepted: new Set() })).toBeNull();
  });
});
