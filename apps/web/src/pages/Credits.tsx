// SPDX-License-Identifier: GPL-2.0-only
// The credits page (WP-OPS-03, §10 "Licensing and attribution"): Aruuz and
// its author, the licence, the sources, the fonts, and the packages the
// site's scripts carry. That last list is made by the build from what it
// bundled (Vite's `build.license`, integrations/static-pages.ts), so it
// cannot fall behind the dependencies. The Urdu is provisional until the
// maintainer reads it (#190).
import { Prose, type Section, type Words } from "./prose.tsx";

export const CREDITS_TITLE: Words = { ur: "اعتراف", en: "Credits" };

const REPO = "https://github.com/msaeedsaeedi/zihaf";
/** The file whose full texts the page links to; written by the build. */
export const LICENCES_FILE = "licences.txt";

/** A package the site's scripts carry, as the build found it. */
export interface Bundled {
  readonly name: string;
  readonly version: string;
  /** Its SPDX licence expression, where its package.json gives one. */
  readonly identifier?: string;
}

/** Text set left to right inside right-to-left text (Unicode LRI ... PDI). */
const LTR = (text: string): string => `\u2066${text}\u2069`;

function sections(bundled: readonly Bundled[]): Section[] {
  return [
    {
      id: "aruuz",
      paras: [
        [
          {
            ur: "زحاف Aruuz کی آزاد، نئی تعمیر ہے، جو Sayed Zeeshan Asghar کا تقطیع کا انجن اور لغت ہے (۲۰۱۴ سے ۲۰۱۵)۔ زحاف کے عروضی قاعدے، بحروں کی فہرست اور لغت ان کے کام سے آئے ہیں۔ زحاف میں Aruuz کا کوئی کوڈ نہیں؛ یہ شروع سے نئے سرے سے لکھا گیا۔ اصل کام کا پورا اعتراف انھی کا ہے: ",
            en: "Zihaf is an independent rebuild of Aruuz, the scansion engine and dictionary by Sayed Zeeshan Asghar (2014 to 2015). Zihaf's prosody rules, metre catalogue and dictionary come from his work. Zihaf has none of Aruuz's code; it was written again from the start. Full credit for the original work remains with him: ",
          },
          {
            ur: "Aruuz کا ذخیرہ",
            en: "the Aruuz repository",
            href: "https://github.com/sayedzeeshan/Aruuz",
          },
          { ur: "۔", en: "." },
        ],
      ],
    },
    {
      id: "licence",
      heading: { ur: "لائسنس", en: "Licence" },
      paras: [
        [
          {
            ur: "زحاف کا کوڈ، دستاویزات اور Aruuz سے آیا ڈیٹا (لغت اور بحروں کی فہرست) GNU General Public License کے نسخہ ۲ کے تحت ہیں، صرف اسی نسخے کے، جو Aruuz کا لائسنس ہے۔ جانچ کے کلام اور فونٹ کے لائسنس نیچے ہیں۔ ",
            en: "Zihaf's code, documentation and the data that comes from Aruuz (the dictionary and the metre catalogue) are under the GNU General Public License, version 2 only, the licence of Aruuz. The verse it is tested on and the fonts have their own licences, below. ",
          },
          { ur: "ماخذ", en: "The source", href: REPO },
          { ur: "، ", en: ", " },
          { ur: "NOTICE", en: "NOTICE", href: `${REPO}/blob/main/NOTICE` },
          { ur: " اور ", en: " and " },
          { ur: "AUTHORS", en: "AUTHORS", href: `${REPO}/blob/main/AUTHORS` },
          { ur: " دیکھیں۔", en: " say more." },
        ],
      ],
    },
    {
      id: "sources",
      heading: { ur: "ماخذ", en: "Sources" },
      paras: [
        [
          {
            ur: "۲۰۱۵ کے بعد شامل کیے گئے الفاظ اور بحروں کی شکلیں اس شائع شدہ کام کا حوالہ دیتی ہیں جس سے وہ لی گئیں؛ ڈیٹا کی ہر سطر میں اس کا نام ہے، اور سب کام ",
            en: "Words and bahr forms added since 2015 cite the published work they come from, named in each row of the data; all the works are listed in ",
          },
          {
            ur: "حوالوں کی فہرست",
            en: "the references",
            href: `${REPO}/blob/main/docs/appendices/e-references.md`,
          },
          { ur: " میں درج ہیں۔", en: "." },
        ],
        [
          {
            ur: "زحاف کی جانچ کا کلام عوامی ملکیت میں ہے۔ اس کا متن اردو ویکی ماخذ سے CC BY-SA 4.0 کے تحت لیا گیا ہے، اور ",
            en: "The verse Zihaf is tested on is in the public domain. Its text comes from Urdu Wikisource under CC BY-SA 4.0, and ",
          },
          {
            ur: "ہر صفحہ",
            en: "each page",
            href: `${REPO}/blob/main/data/corpus/sources.tsv`,
          },
          {
            ur: " ذخیرے میں درج ہے۔ غالب کی ہر غزل کی بحر وہ ہے جو Frances W. Pritchett بتاتی ہیں۔",
            en: " is listed in the repository. The bahr of each of Ghalib's ghazals is the one Frances W. Pritchett gives.",
          },
        ],
      ],
    },
    {
      id: "fonts",
      heading: { ur: "فونٹ", en: "Fonts" },
      paras: [
        [
          {
            ur: "Noto Nastaliq Urdu اور Noto Naskh Arabic (The Noto Project Authors)، اور Hanken Grotesk (The Hanken Grotesk Project Authors)، SIL Open Font License 1.1 کے تحت؛ اس کا متن بھی ",
            en: "Noto Nastaliq Urdu and Noto Naskh Arabic (The Noto Project Authors), and Hanken Grotesk (The Hanken Grotesk Project Authors), under the SIL Open Font License 1.1; its text is also in ",
          },
          { ur: "اسی فائل", en: "the licence file", href: `/${LICENCES_FILE}` },
          {
            ur: " میں ہے جس میں پیکجوں کے لائسنس ہیں۔",
            en: ".",
          },
        ],
      ],
    },
    {
      id: "software",
      heading: { ur: "سافٹ ویئر", en: "Software" },
      paras: [
        [
          {
            ur: "سائٹ کے اسکرپٹ ان پیکجوں کے کوڈ پر مشتمل ہیں۔ ان کے لائسنس کا پورا متن ",
            en: "The site's scripts carry code from these packages. The full text of their licences is in ",
          },
          { ur: "ایک فائل", en: "one file", href: `/${LICENCES_FILE}` },
          { ur: " میں ہے۔", en: "." },
        ],
      ],
    },
    {
      id: "packages",
      list: true,
      paras: bundled.map((b) => [
        {
          // Isolated left to right, or a scoped name shows its @ at the far end in Urdu.
          ur: `${LTR(`${b.name} ${b.version}`)}، ${b.identifier ? LTR(b.identifier) : "لائسنس درج نہیں"}`,
          en: `${b.name} ${b.version}, ${b.identifier ?? "licence not stated"}`,
        },
      ]),
    },
    {
      id: "contributors",
      heading: { ur: "شراکت دار", en: "Contributors" },
      paras: [
        [
          {
            ur: "ہر وہ شخص جس نے ذخیرے میں حصہ ڈالا؛ ",
            en: "Everyone who has contributed to the repository; see ",
          },
          { ur: "git کی تاریخ", en: "its history", href: `${REPO}/commits/main` },
          { ur: " دیکھیں۔", en: "." },
        ],
      ],
    },
  ];
}

export const Credits = (p: { readonly bundled: readonly Bundled[] }) => (
  <Prose title={CREDITS_TITLE} sections={sections(p.bundled)} />
);
