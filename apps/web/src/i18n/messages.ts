// SPDX-License-Identifier: GPL-2.0-only
// UI strings in both languages (FR-UI-01, §10 "Internationalisation"). Every
// page carries both, and the language switch shows one in place: there are
// no per-language page copies. Urdu wording of result levels is set with the
// expert (§8 "Web app views"); these are the site's own labels, provisional
// until then (WP-ENG-11, #35). Diagnostics are English only until WP-ENG-11.

export const LANGUAGES = ["ur", "en"] as const;
export type Lang = (typeof LANGUAGES)[number];

const ur = {
  "site.name": "زحاف",
  "site.tagline": "اردو شاعری کی تقطیع",
  "nav.skip": "مواد پر جائیں",
  "lang.switch": "English",
  "home.lead": "زحاف اردو شعر کی تقطیع کرتا ہے: ہر لفظ کا وزن، ارکان اور بحر۔",
  "taqti.noscript": "تقطیع کے لیے جاوا اسکرپٹ درکار ہے۔",
  "nav.taqti": "تقطیع",
  "nav.metres": "بحریں",
  "metres.title": "بحریں",
  "metres.lead": "زحاف کی فہرست کی ہر بحر: نام، ارکان، وزن اور زحافات۔",
  "metre.back": "سب بحریں",
  "metre.pin": "اس بحر میں تقطیع کریں",
  "metre.pattern": "وزن",
  "metre.feet": "ارکان",
  "metre.zihafat": "زحافات",
  "metre.noZihafat": "کوئی نہیں",
  "metre.variants": "اجازت",
  "variant.final_short": "آخر میں ایک زائد ہجائے کوتاہ",
  "variant.caesura_short": "وقفے سے پہلے ایک زائد ہجائے کوتاہ",
  "metre.group": "قسم",
  "metre.frequency": "رواج",
  "freq.common": "عام",
  "freq.occasional": "کبھی کبھار",
  "freq.rare": "نادر",
  "metre.family": "خاندان",
  "metre.related": "اسی خاندان کی بحریں",
  "metre.aliases": "دوسرے نام",
  "metre.examples": "مثالیں",
  "metre.noExamples": "مثالیں ماہرِ عروض کی جانچ کے بعد شامل ہوں گی۔",
  "update.ready": "زحاف کا نیا نسخہ تیار ہے۔",
  "update.reload": "دوبارہ لوڈ کریں",
  "taqti.editor": "اشعار",
  "taqti.line": "مصرع",
  "taqti.placeholder": "یہاں مصرع لکھیں",
  "taqti.loading": "تقطیع کا انجن لوڈ ہو رہا ہے…",
  "taqti.failed": "تقطیع کا انجن لوڈ نہیں ہو سکا۔ صفحہ دوبارہ کھولیں۔",
  "pin.label": "بحر",
  "pin.auto": "کوئی بھی بحر",
  "pin.clear": "بحر ہٹائیں",
  "pin.regular": "عام بحریں",
  "pin.rubai": "رباعی",
  "pin.hindi": "ہندی",
  "pin.zamzama": "زمزمہ",
  "marks.label": "اعراب",
  "marks.zer": "زیر (اضافت)",
  "marks.zabar": "زبر",
  "marks.pesh": "پیش",
  "marks.jazm": "جزم",
  "marks.tashdid": "تشدید",
  "marks.khariZabar": "کھڑا زبر",
  "marks.hamza": "ہمزہ (اضافت)",
  "notation.label": "علامت",
  "keyboard.label": "اردو کی بورڈ",
  "keyboard.hint": "انگریزی کی بورڈ پر اردو لکھیں: ہر کلید کا صوتی حرف (aruuz.com والا خاکہ)",
  "keyboard.layout": "کی بورڈ کا خاکہ",
  "level.fits": "وزن میں ہے",
  "level.noFit": "وزن میں نہیں",
  "level.notChecked": "جانچا نہیں گیا",
  "result.also": "یہ بحریں بھی:",
  "result.show": "تقطیع",
  "result.hide": "تقطیع چھپائیں",
  "summary.allFit": "سب مصرعے وزن میں ہیں۔",
  "summary.break": "پہلا مصرع جو وزن میں نہیں:",
  "cell.long": "ہجائے بلند",
  "cell.short": "ہجائے کوتاہ",
  "cell.open": "لچک دار ہجا",
  "cell.flexible": "لفظ میں لچک دار؛ یہاں بحر نے طے کیا",
  "word.readings": "قرأتیں",
  "word.auto": "خودکار",
  "word.ambiguous": "اس لفظ کی ایک سے زیادہ قرأتیں ہیں۔ اعراب لگانے سے بھی ایک چنی جاتی ہے۔",
  "word.rules": "قواعد",
  "word.close": "بند کریں",
  "metre.example": "مثال",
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
  "home.lead": "Zihaf scans Urdu verse: the weight of each word, the feet and the metre.",
  "taqti.noscript": "Taqti needs JavaScript.",
  "nav.taqti": "Taqti",
  "nav.metres": "Metres",
  "metres.title": "Metres",
  "metres.lead": "Every metre in Zihaf's catalogue: names, feet, pattern and zihafat.",
  "metre.back": "All metres",
  "metre.pin": "Scan in this metre",
  "metre.pattern": "Pattern",
  "metre.feet": "Feet",
  "metre.zihafat": "Zihafat",
  "metre.noZihafat": "None",
  "metre.variants": "Allowed",
  "variant.final_short": "An extra short syllable at the end",
  "variant.caesura_short": "An extra short syllable before the caesura",
  "metre.group": "Group",
  "metre.frequency": "Use",
  "freq.common": "Common",
  "freq.occasional": "Occasional",
  "freq.rare": "Rare",
  "metre.family": "Family",
  "metre.related": "Metres in the same family",
  "metre.aliases": "Other names",
  "metre.examples": "Examples",
  "metre.noExamples": "Examples will be added once the prosody expert has checked them.",
  "update.ready": "A new version of Zihaf is ready.",
  "update.reload": "Reload",
  "taqti.editor": "Verse",
  "taqti.line": "Line",
  "taqti.placeholder": "Type a line here",
  "taqti.loading": "Loading the taqti engine…",
  "taqti.failed": "The taqti engine could not load. Reload the page.",
  "pin.label": "Metre",
  "pin.auto": "Any metre",
  "pin.clear": "Unpin",
  "pin.regular": "Regular",
  "pin.rubai": "Rubai",
  "pin.hindi": "Hindi",
  "pin.zamzama": "Zamzama",
  "marks.label": "Diacritics",
  "marks.zer": "zer (izafat)",
  "marks.zabar": "zabar",
  "marks.pesh": "pesh",
  "marks.jazm": "jazm",
  "marks.tashdid": "tashdid",
  "marks.khariZabar": "khari zabar",
  "marks.hamza": "hamza (izafat)",
  "notation.label": "Notation",
  "keyboard.label": "Urdu keyboard",
  "keyboard.hint":
    "Type Urdu on a Latin keyboard: each key gives its phonetic letter (aruuz.com's layout)",
  "keyboard.layout": "Keyboard layout",
  "level.fits": "Fits",
  "level.noFit": "Does not fit",
  "level.notChecked": "Not checked",
  "result.also": "Also fits:",
  "result.show": "Taqti",
  "result.hide": "Hide taqti",
  "summary.allFit": "Every line fits.",
  "summary.break": "First line that does not fit:",
  "cell.long": "Long syllable",
  "cell.short": "Short syllable",
  "cell.open": "Flexible syllable",
  "cell.flexible": "Flexible in the word; the metre decides it here",
  "word.readings": "Readings",
  "word.auto": "Automatic",
  "word.ambiguous": "This word has more than one reading. A diacritic also chooses one.",
  "word.rules": "Rules",
  "word.close": "Close",
  "metre.example": "Example",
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
