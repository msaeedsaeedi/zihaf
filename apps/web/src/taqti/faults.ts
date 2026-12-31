// SPDX-License-Identifier: GPL-2.0-only
// What is wrong with a word, in one sentence (#142).
import { formatNumber, type Lang, type MessageKey } from "../i18n/messages.ts";
import type { Break } from "./model.ts";
import type { View } from "./view.ts";

const keyOf = (b: Break): MessageKey =>
  b.edit === "sub"
    ? b.needs === "="
      ? "break.long"
      : "break.short"
    : b.edit === "ins"
      ? b.times > 1
        ? "break.lessN"
        : "break.less"
      : b.times > 1
        ? "break.moreN"
        : "break.more";

type Say = (key: MessageKey) => string;

/** What a broken misra's sign says; one sentence where the bahr is itself a guess. */
export const brokenText = (hedged: boolean, t: Say): string => {
  const text = t("verdict.broken");
  if (!hedged) return text;
  return `${t("verdict.perhaps")} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
};

/** One break; `perhaps` where the bahr is itself a guess. */
export const breakText = (b: Break, hedged: boolean, t: Say, lang: Lang): string =>
  `${hedged ? `${t("verdict.perhaps")} ` : ""}«${b.word}» ${t(keyOf(b)).replace("N", formatNumber(b.times, lang))}`;

/** What to say on each word that has something said of it. */
export function wordTexts(view: View, t: Say, lang: Lang): Map<number, string> {
  const out = new Map<number, string>();
  const add = (word: number, text: string): void => {
    const before = out.get(word);
    out.set(word, before === undefined ? text : `${before}${lang === "ur" ? "۔ " : ". "}${text}`);
  };
  for (const b of view.breaks) add(b.at, breakText(b, view.hedged, t, lang));
  for (const w of view.doubts) add(w, t("word.doubt"));
  view.result.words.forEach((w, i) => {
    if (w.confidence === "model") add(i, t("word.guessed"));
  });
  return out;
}
