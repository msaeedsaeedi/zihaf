// SPDX-License-Identifier: GPL-2.0-only
// The phonetic Urdu keyboard (FR-UI-02, WP-WEB-06): legacy's key map, so a
// poet who typed on aruuz.com types the same here. A key not in the map is
// typed as it is, as legacy does for its exempt keys (space, digits, `(`,
// `.`, quotes and the like). Two deviations: legacy inserts a NUL for a key
// it has no entry for (`@`, `#`, `_`…), which types itself here; and legacy
// exempts only Ctrl, while here Alt and Meta are exempt too, so AltGr
// characters of other layouts and Mac shortcuts reach the browser.
// Checked against legacy's own code by apps/web/test/keyboard.test.ts.

/** Printable ASCII key to the Urdu text it types. */
export const KEYMAP: Readonly<Record<string, string>> = {
  "+": "\u06E4",
  ",": "\u060C",
  "/": "\u00F7",
  ";": "\u061B",
  "<": "\u0650",
  "=": "\u0653",
  ">": "\u064E",
  "?": "\u061F",
  A: "\u0622",
  B: "\uFDFD",
  C: "\u062B",
  D: "\u0688",
  E: "\u0611",
  F: "\u0656",
  G: "\u063A",
  H: "\u062D",
  I: "\u0670",
  J: "\u0636",
  K: "\u062E",
  L: "\u0612",
  M: "\u0610",
  N: "\u06BA",
  O: "\u06C3",
  P: "\u064F",
  Q: "\uFDFA",
  R: "\u0691",
  S: "\u0635",
  T: "\u0679",
  U: "\u0621",
  V: "\u0638",
  W: "\u0624",
  X: "\u0698",
  Y: "\u06D3",
  Z: "\u0630",
  "[": "\u064C",
  "\\": "\u060E",
  "]": "\u0652",
  "^": "\u06C2",
  "`": "\u064D",
  a: "\u0627",
  b: "\u0628",
  c: "\u0686",
  d: "\u062F",
  e: "\u0639",
  f: "\u0641",
  g: "\u06AF",
  h: "\u06BE",
  i: "\u06CC",
  j: "\u062C",
  k: "\u06A9",
  l: "\u0644",
  m: "\u0645",
  n: "\u0646",
  o: "\u06C1",
  p: "\u067E",
  q: "\u0642",
  r: "\u0631",
  s: "\u0633",
  t: "\u062A",
  u: "\u0626",
  v: "\u0637",
  w: "\u0648",
  x: "\u0634",
  y: "\u06D2",
  z: "\u0632",
  "{": "\u0657",
  "|": "\u0614",
  "}": "\u0651",
  "~": "\u064B",
};

/** The keys as they lie on a Latin keyboard, for the one on screen. */
export const KEY_ROWS: Readonly<Record<"plain" | "shift", readonly string[]>> = {
  plain: ["qwertyuiop[]", "asdfghjkl;", "zxcvbnm,/"],
  shift: ["QWERTYUIOP{}", "ASDFGHJKL", "ZXCVBNM<>?", "`~^=+\\|"],
};

/**
 * The text a keystroke types with the keyboard on, or null to let the
 * browser type it: a key with a modifier (shortcuts), during an input
 * method's composition, or not in the map.
 */
export function phonetic(e: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly isComposing: boolean;
}): string | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
  return KEYMAP[e.key] ?? null;
}
