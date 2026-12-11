// SPDX-License-Identifier: GPL-2.0-only
// Legacy `Language` values (Urdu names) to the lexicon's `language`
// enumeration (App. B). Unknown or missing values become `unknown`; they are
// never guessed.

import { LANGUAGE_NAMES as NAMES } from "@zihaf/data/lexicon";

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
