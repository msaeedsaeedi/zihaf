// SPDX-License-Identifier: GPL-2.0-only
// Legacy `Language` values (Urdu names) to the lexicon's `language`
// enumeration (App. B). Unknown or missing values become `unknown`; they are
// never guessed.

// A Map, so names like `constructor` find nothing instead of Object.prototype.
const NAMES: ReadonlyMap<string, string> = new Map(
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
export const LANGUAGES: ReadonlySet<string> = new Set([...NAMES.values(), "unknown"]);

export interface Language {
  /** Comma-separated enumeration values, or `unknown`. */
  readonly value: string;
  /** Why the raw value needed cleaning, if it did. */
  readonly cleaned?: "markup" | "whitespace" | "list" | "missing" | "unrecognised";
}

export function mapLanguage(raw: string | null): Language {
  if (raw === null || raw.trim() === "") return { value: "unknown", cleaned: "missing" };
  let s = raw;
  let cleaned: Language["cleaned"];
  if (/<[^>]+>/.test(s)) {
    s = s.replace(/<[^>]+>/g, "");
    cleaned = "markup";
  }
  if (s !== s.trim()) {
    s = s.trim();
    cleaned ??= "whitespace";
  }
  const parts = s.split(/\s*[،,+]\s*/u).filter((p) => p !== "");
  // Markup or separators with no name inside: as good as missing.
  if (parts.length === 0) return { value: "unknown", cleaned: "missing" };
  if (parts.length > 1) cleaned ??= "list";
  const values = parts.map((p) => NAMES.get(p));
  if (values.some((v) => v === undefined)) return { value: "unknown", cleaned: "unrecognised" };
  const value = values.join(",");
  return cleaned ? { value, cleaned } : { value };
}
