// SPDX-License-Identifier: GPL-2.0-only
// The sher the How to use page works through, and what the page says of it.
// The words are Ghalib's (1797–1869). The screenshots are taken of these lines
// (scripts/help-shots.ts), and test/help.test.tsx holds what is said of them
// to what the engine finds.

export const SHER = [
  "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے",
  "بہت نکلے مرے ارمان لیکن پھر بھی کم نکلے",
] as const;

/** One word changed for another of the same meaning, which breaks the misra. */
export const RIGHT = "لیکن";
export const WRONG = "مگر";
export const BROKEN = [SHER[0], SHER[1].replace(RIGHT, WRONG)] as const;

export const BAHR = { id: "hazaj-musamman-salim", ur: "ہزج مثمن سالم", en: "Hazaj musamman salim" };
/** Every foot of it: one short sound, then three long. */
export const FOOT = { ur: "مفاعیلن", en: "mafaaiilun", weights: "-===" };
/** What the editor says of the changed word. */
export const SAYS = {
  ur: "شاید «مگر» میں ایک لمبی آواز چاہیے، یہاں چھوٹی ہے",
  en: "Perhaps «مگر» is short where the bahr needs long",
};

export const SHOTS = ["taqti", "fits", "broken", "report"] as const;
export type Shot = (typeof SHOTS)[number];
export const shotFile = (shot: Shot, lang: string, theme: string): string =>
  `help/${shot}-${lang}-${theme}.webp`;
