// SPDX-License-Identifier: GPL-2.0-only
// Text in both languages (FR-UI-01). Both are in the built page and CSS shows
// the one that matches <html lang>, so a reader who chose English never sees
// Urdu first, and a page without its script can still be read. Each has its
// own lang and dir for screen readers.
import { DIRECTION, LANGUAGES, type Lang, type MessageKey, messages } from "./messages.ts";

export const Both = (p: Readonly<Record<Lang, string>>) =>
  LANGUAGES.map((l) => (
    <span key={l} className="t" lang={l} dir={DIRECTION[l]}>
      {p[l]}
    </span>
  ));

export const T = ({ k }: { readonly k: MessageKey }) => (
  <Both ur={messages.ur[k]} en={messages.en[k]} />
);
