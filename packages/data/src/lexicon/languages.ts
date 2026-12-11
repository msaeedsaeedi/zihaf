// SPDX-License-Identifier: GPL-2.0-only
// The lexicon's `language` enumeration (App. B) and the Urdu name of each
// value, as the legacy dictionary wrote them.

// A Map, so names like `constructor` find nothing instead of Object.prototype.
export const LANGUAGE_NAMES: ReadonlyMap<string, string> = new Map(
  Object.entries({
    عربی: "arabic",
    فارسی: "persian",
    سنسکرت: "sanskrit",
    انگریزی: "english",
    ہندی: "hindi",
    مقامی: "local",
    پراکرت: "prakrit",
    اردو: "urdu",
    ترکی: "turkish",
    یونانی: "greek",
    پنجابی: "punjabi",
    عبرانی: "hebrew",
    پرتگالی: "portuguese",
    لاطینی: "latin",
    سندھی: "sindhi",
    فرانسیسی: "french",
    جاپانی: "japanese",
    پہلوی: "pahlavi",
    پشتو: "pashto",
    اوستائی: "avestan",
    چینی: "chinese",
    سریانی: "syriac",
    اطالوی: "italian",
    ہسپانوی: "spanish",
    جرمن: "german",
    پالی: "pali",
    بنگلہ: "bengali",
  }),
);

/** The `language` enumeration (App. B); a base row holds one or more, comma-separated. */
export const LANGUAGES: ReadonlySet<string> = new Set([...LANGUAGE_NAMES.values(), "unknown"]);
