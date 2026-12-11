// SPDX-License-Identifier: GPL-2.0-only
// UI strings in both languages (FR-UI-01, §10 "Internationalisation"). Every
// page carries both, and the language switch shows one in place: there are
// no per-language page copies. Urdu wording of result levels is set with the
// expert (§8 "Web app views"); these are the site's own labels.

export const LANGUAGES = ["ur", "en"] as const;
export type Lang = (typeof LANGUAGES)[number];

const ur = {
  "site.name": "زحاف",
  "site.tagline": "اردو شاعری کی تقطیع",
  "nav.skip": "مواد پر جائیں",
  "lang.switch": "English",
  "lang.switchLabel": "زبان بدلیں",
  "home.lead": "زحاف اردو شعر کی تقطیع کرتا ہے: ہر لفظ کا وزن، ارکان اور بحر۔",
  "home.status": "تقطیع کا صفحہ ابھی تیار نہیں ہوا۔",
  "notFound.title": "یہ صفحہ نہیں ملا",
  "notFound.back": "سرورق پر واپس جائیں",
  "footer.source": "ماخذ",
  "footer.version": "ڈیٹا کا نسخہ",
} as const;

export type MessageKey = keyof typeof ur;

const en: Record<MessageKey, string> = {
  "site.name": "Zihaf",
  "site.tagline": "Taqti' of Urdu poetry",
  "nav.skip": "Skip to content",
  "lang.switch": "اردو",
  "lang.switchLabel": "Change language",
  "home.lead": "Zihaf scans Urdu verse: the weight of each word, the feet and the metre.",
  "home.status": "The taqti page is not ready yet.",
  "notFound.title": "Page not found",
  "notFound.back": "Back to the home page",
  "footer.source": "Source",
  "footer.version": "Data version",
};

export const messages: Record<Lang, Record<MessageKey, string>> = { ur, en };

export const DIRECTION: Record<Lang, "rtl" | "ltr"> = { ur: "rtl", en: "ltr" };

/** A stored or requested language if it is one the site has, else Urdu. */
export function pickLanguage(stored: string | null | undefined): Lang {
  return stored === "en" || stored === "ur" ? stored : "ur";
}

const URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/**
 * Numbers in the UI language's digits (§10): Extended Arabic-Indic for Urdu.
 * Weights and IDs are not numbers in this sense and stay ASCII.
 */
export function formatNumber(n: number, lang: Lang): string {
  const ascii = String(n);
  return lang === "ur" ? ascii.replace(/[0-9]/g, (d) => URDU_DIGITS[Number(d)] ?? d) : ascii;
}
