// SPDX-License-Identifier: GPL-2.0-only
// The origins that behave as Persian and Arabic do in Urdu: their words may
// stand in izafat (R-CRW-012), and in ـا they do not inflect (R-LEX-025).

/** Persian and Arabic, and the languages whose words reached Urdu through them. */
export const PERSO_ARABIC: ReadonlySet<string> = new Set([
  "persian",
  "arabic",
  "turkish",
  "greek",
  "hebrew",
  "pahlavi",
  "avestan",
]);
