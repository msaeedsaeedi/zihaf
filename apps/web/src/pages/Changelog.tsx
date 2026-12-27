// SPDX-License-Identifier: GPL-2.0-only
// The what's new page (WP-OPS-03): what a poet would notice, by the day it
// went live, in plain words. It is written by hand from the pull requests;
// what only a developer would notice stays in the repository's history. When
// an entry is added: CONTRIBUTING.md, "What's new". The Urdu is provisional
// until the maintainer reads it (#62).
import { Prose, type Section, type Words } from "./prose.tsx";

export const CHANGELOG_TITLE: Words = { ur: "نیا کیا ہے", en: "What's new" };

const REPO = "https://github.com/msaeedsaeedi/zihaf";

export interface Entry {
  /** The day the changes went live, `YYYY-MM-DD` in UTC. */
  readonly date: string;
  readonly changes: readonly Words[];
}

/** Newest first. */
export const ENTRIES: readonly Entry[] = [
  {
    date: "2026-12-27",
    changes: [
      {
        ur: "انہوں، مہندی، مینہ اور روپے کا وزن اب لغات کے مطابق ہے، اس لیے ان لفظوں والے کچھ درست مصرعے اب غلط نہیں بتائے جاتے۔",
        en: "The words انہوں, مہندی, مینہ and روپے now have the weights that dictionaries give, so some correct misras with them are no longer marked wrong.",
      },
      {
        ur: "محب جیسے عربی لفظ کا آخری حرف اضافت سے پہلے ایک بار بھی پڑھا جا سکتا ہے اور دو بار بھی۔ اگر آپ تشدید لکھیں تو دو بار ہی پڑھا جائے گا۔",
        en: "The last letter of an Arabic word such as محب can be read once or twice before an izafat. If you type the shadda, it is read twice.",
      },
      {
        ur: "اگر کسی لفظ کی ایک سے زیادہ قراءتیں ہوں تو آپ کے لکھے ہوئے زیر، زبر اور پیش سے طے ہوتا ہے کہ کون سی لی جائے۔",
        en: "Where a word can be read in more than one way, the zer, zabar and pesh you type now decide which reading is used.",
      },
      {
        ur: "رازداری کی پالیسی آسان لفظوں میں دوبارہ لکھی گئی ہے۔ آپ کی بھیجی ہوئی اطلاعات اب صرف ہمارے ڈیٹابیس میں رہتی ہیں۔",
        en: "The privacy policy is rewritten in plain words. The reports you send are now kept only in our database.",
      },
    ],
  },
  {
    date: "2026-12-26",
    changes: [
      {
        ur: "جب مصرع صرف اضافت کا زیر لگانے سے وزن میں آتا ہو تو زحاف یہ بتاتا ہے، اور آپ طے کرتے ہیں کہ زیر ہے یا نہیں۔",
        en: "When a misra fits only if an izafat's zer is added, Zihaf says so, and you decide whether the zer is there.",
      },
      {
        ur: "غلطی کی اطلاع میں اب ایک لفظ کے بجائے پورا مرکب بھی چنا جا سکتا ہے۔",
        en: "When you report a mistake, you can now choose a whole phrase, not only one word.",
      },
    ],
  },
  {
    date: "2026-12-25",
    changes: [
      {
        ur: "ایک بحر کی سب صورتیں اب ایک ساتھ ہیں۔ نظم کے لیے بحر رکھیں تو اس کی ہر صورت کے مصرعے درست مانے جاتے ہیں۔",
        en: "All the forms of a bahr are now shown together. When you keep a bahr for a poem, misras in any of its forms are accepted.",
      },
      {
        ur: "ایک ہزار مصرعوں تک کی نظم جانچی جا سکتی ہے؛ پہلے حد دو سو تھی۔",
        en: "A poem of up to 1,000 misras can be checked; the limit was 200.",
      },
    ],
  },
  {
    date: "2026-12-24",
    changes: [
      {
        ur: "سائٹ کا نیا ڈیزائن: ”لکھیں“ میں ہر مصرعے کی تقطیع اس کے نیچے ساتھ ساتھ بنتی ہے، اور ”تقطیع“ میں پوری غزل ایک ساتھ جانچی جاتی ہے۔",
        en: "A new design: Write shows each misra's taqti under it as you type, and Taqti checks a whole ghazal at once.",
      },
      {
        ur: "آپ کسی لفظ کا وزن خود طے کر سکتے ہیں، اور اپنی بحر بھی بنا سکتے ہیں۔",
        en: "You can set a word's weight yourself, and build a bahr of your own.",
      },
    ],
  },
  {
    date: "2026-12-23",
    changes: [
      {
        ur: "اضافت کا زیر لکھا نہ ہو تب بھی پڑھا جاتا ہے: ”دل ناداں تجھے ہوا کیا ہے“ اب وزن میں ہے۔",
        en: "An izafat is read even when its zer is not typed: دل ناداں تجھے ہوا کیا ہے now fits.",
      },
    ],
  },
  {
    date: "2026-12-17",
    changes: [
      {
        ur: "جو مصرع وزن میں نہ ہو، اس میں اب دکھایا جاتا ہے کہ وزن کہاں ٹوٹتا ہے۔",
        en: "A misra that does not fit now shows where the metre breaks.",
      },
    ],
  },
  {
    date: "2026-12-13",
    changes: [
      {
        ur: "زحاف پہلی بار آن لائن آیا: ہر مصرعے کی تقطیع اور بحر، انگریزی کی بورڈ سے اردو لکھنے کی سہولت، اور پہلی بار کھولنے کے بعد انٹرنیٹ کے بغیر بھی استعمال۔",
        en: "Zihaf first went online, with the taqti and bahr of each misra, Urdu typing on an English keyboard, and use without the internet after the first visit.",
      },
    ],
  },
];

const day = (date: string, locale: string): string =>
  new Date(date).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** The version: the commit, where the build knows it, and the data files. */
function version(commit: string | null): Section {
  const known = commit !== null && /^[0-9a-f]{40}$/.test(commit) ? commit : undefined;
  const short = known?.slice(0, 7) ?? "";
  return {
    id: "version",
    heading: { ur: "نسخہ", en: "Version" },
    paras: [
      [
        ...(known === undefined
          ? []
          : [
              { ur: "یہ سائٹ کوڈ کے نسخے ", en: "This site was built from version " },
              { ur: short, en: short, href: `${REPO}/commit/${known}` },
              { ur: " سے بنی ہے۔ ", en: " of the code. " },
            ]),
        {
          ur: "لغت اور بحروں کی فائلوں کے نسخے ",
          en: "The versions of its dictionary and metre files are in ",
        },
        { ur: "version.json", en: "version.json", href: "/version.json" },
        { ur: " میں ہیں۔", en: "." },
      ],
    ],
  };
}

export const Changelog = (p: { readonly commit: string | null }) => (
  <Prose
    title={CHANGELOG_TITLE}
    sections={[
      ...ENTRIES.map((e): Section => ({
        id: `d-${e.date}`,
        heading: { ur: day(e.date, "ur-PK-u-nu-arabext"), en: day(e.date, "en-GB") },
        paras: e.changes.map((c) => [c]),
        list: true,
      })),
      version(p.commit),
    ]}
  />
);
