// SPDX-License-Identifier: GPL-2.0-only
// How to use Zihaf (WP-OPS-03): one sher step by step, the signs, a broken
// misra and how to report a mistake. The text says everything the screenshots
// show, since they are not in the offline copy. Controls are named by their own
// labels. The screenshots are made by `bun run --cwd apps/web shots`. The Urdu
// is provisional until the maintainer reads it (#62).
import { DIRECTION, type Lang, LANGUAGES, type MessageKey, messages } from "../i18n/messages.ts";
import { BAHR, FOOT, RIGHT, SAYS, SHER, type Shot, shotFile, WRONG } from "./help-example.ts";
import sizes from "./help-shots.json" with { type: "json" };
import { Prose, type Section } from "./prose.tsx";
import { SITE_PAGES } from "./site.ts";

const ur = (k: MessageKey): string => `”${messages.ur[k]}“`;
const en = (k: MessageKey): string => `“${messages.en[k]}”`;

const ALT: Readonly<Record<Shot, Readonly<Record<Lang, string>>>> = {
  taqti: {
    ur: "تقطیع کا صفحہ: ایک خانے میں شعر کے دونوں مصرعے، اور نیچے تقطیع کا بٹن۔",
    en: "The Taqti page: both misras of the sher in one box, with the button to check them below.",
  },
  fits: {
    ur: "لکھنے کا صفحہ: اوپر بحر کا نام، پھر دونوں مصرعے۔ ہر مصرعے کے نیچے چار رکن، ان کی آوازیں اور وزن، اور کنارے پر سبز نشان۔",
    en: "The Write page: the name of the bahr, then both misras. Under each are its four feet, their sounds and weights, and a green sign at the side.",
  },
  broken: {
    ur: "دوسرا مصرع: ایک لفظ کی پہلی آواز اور اس کا رکن سرخ ہیں، اور کنارے پر سرخ نشان ہے۔",
    en: "The second misra: the first sound of one word and its foot are red, with a red sign at the side.",
  },
  report: {
    ur: "سرخ نشان دبانے پر کھلنے والا خانہ، جس میں غلطی بتانے، مصرع درست ماننے اور مصرع مٹانے کے بٹن ہیں۔",
    en: "The box that opens from the red sign, with buttons to report, to accept the misra and to delete it.",
  },
};

/** The same picture in each language and theme; CSS shows one, and only that one is fetched. */
const Shots = ({ shot }: { readonly shot: Shot }) => (
  <div className="shots">
    {LANGUAGES.flatMap((lang) =>
      (["light", "dark"] as const).map((theme) => {
        const [width, height] = sizes[shot][`${lang}-${theme}`];
        return (
          <img
            key={`${lang}-${theme}`}
            className={`shot ${theme}`}
            lang={lang}
            dir={DIRECTION[lang]}
            src={`/${shotFile(shot, lang, theme)}`}
            alt={ALT[shot][lang]}
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
          />
        );
      }),
    )}
  </div>
);

export const HELP: readonly Section[] = [
  {
    id: "ways",
    heading: { ur: "دو طریقے", en: "Two ways to use it" },
    paras: [
      [
        {
          ur: `${ur("mode.live")} اس وقت کے لیے ہے جب آپ شعر کہہ رہے ہوں۔ مصرع لکھتے جائیں، ہر لفظ کا وزن ساتھ ساتھ نیچے آتا جائے گا۔`,
          en: `${en("mode.live")} is for when you are composing. Type a misra, and the weight of each word appears under it as you go.`,
        },
      ],
      [
        {
          ur: `${ur("mode.check")} اس کلام کے لیے ہے جو پہلے سے لکھا ہوا ہو۔ پوری غزل، ایک شعر یا ایک لفظ خانے میں چسپاں کریں اور ${ur("draft.run")} دبائیں۔ نتیجہ دونوں طریقوں میں ایک سا ہے۔`,
          en: `${en("mode.check")} is for verse that is already written. Paste a whole ghazal, a sher or one word into the box and press ${en("draft.run")}. The result looks the same either way.`,
        },
      ],
    ],
    body: <Shots shot="taqti" />,
  },
  {
    id: "example",
    heading: { ur: "ایک شعر، قدم بہ قدم", en: "One sher, step by step" },
    lead: (
      <blockquote className="verse" lang="ur" dir="rtl">
        {SHER.map((misra) => (
          <p key={misra}>{misra}</p>
        ))}
      </blockquote>
    ),
    paras: [
      [
        {
          ur: "یہ شعر غالب کا ہے۔ اسے لکھیں، ہر مصرع اپنی سطر میں۔",
          en: "This sher is Ghalib's. Write it, each misra on its own line.",
        },
      ],
      [
        {
          ur: "ہر لفظ آوازوں میں بٹ جاتا ہے۔ ”ہزاروں“ تین آوازیں ہیں: ہَ چھوٹی، زا لمبی، روں لمبی۔",
          en: "Each word is split into sounds. ہزاروں has three: ہَ is short, زا is long and روں is long.",
        },
      ],
      [
        {
          ur: `آوازیں مل کر رکن بناتی ہیں، اور ہر رکن کا اپنا خانہ ہے۔ یہاں ہر رکن ${FOOT.ur} ہے: ایک چھوٹی آواز، پھر تین لمبی۔ ایک مصرعے میں ایسے چار رکن ہیں؛ فون پر یہ دو دو کر کے نیچے اوپر آتے ہیں۔`,
          en: `The sounds make up feet, and each foot has its own box. Here every foot is ${FOOT.en}: one short sound, then three long. A misra has four of them; on a phone they sit two above two.`,
        },
      ],
      [
        {
          ur: `بحر کا نام اوپر لکھا ہے: ${BAHR.ur}۔ زحاف اسے خود پہچانتا ہے: ایک شعر میں اس مصرعے سے جو پہلے کسی بحر میں بیٹھے، اور لمبے کلام میں سب مصرعوں سے۔ آپ نام دبا کر دوسری بحر بھی چن سکتے ہیں۔`,
          en: `The bahr is named at the top: ${BAHR.en}. Zihaf finds it by itself: in a single sher from the first misra that fits a bahr, and in a longer poem from all the misras. Press the name to choose another.`,
        },
      ],
      [
        {
          ur: "ہر مصرعے کے نیچے دو سطریں ہیں۔ اوپر والی بتاتی ہے کہ بحر کیا چاہتی ہے، اور نیچے والی یہ کہ آپ نے کیا لکھا۔ دونوں ملیں تو کنارے پر سبز نشان آتا ہے۔",
          en: "Under each misra are two rows. The upper one is what the bahr asks for, and the lower one is what you wrote. When they agree, a green sign appears at the side.",
        },
      ],
    ],
    body: <Shots shot="fits" />,
  },
  {
    id: "signs",
    heading: { ur: "نشانات", en: "The signs" },
    list: true,
    paras: [
      [
        {
          ur: "2 لمبی آواز ہے، جیسے ”دل“۔",
          en: "2 is a long sound, such as دل.",
        },
      ],
      [
        {
          ur: "1 چھوٹی آواز ہے، جیسے ”کہ“۔",
          en: "1 is a short sound, such as کہ.",
        },
      ],
      [
        {
          ur: "× وہ آواز ہے جو لمبی بھی ہو سکتی ہے اور چھوٹی بھی۔",
          en: "× is a sound that can be either long or short.",
        },
      ],
      [
        {
          ur: "سرخ + وہ جگہ ہے جہاں بحر کو ایک اور آواز چاہیے۔",
          en: "A red + is a place where the bahr needs one more sound.",
        },
      ],
      [
        {
          ur: "رنگ رکن کا ہے: وہی رکن دوبارہ آئے تو رنگ بھی وہی ہوتا ہے۔ سرخ رنگ وہاں آتا ہے جہاں وزن ٹوٹے۔",
          en: "The colour belongs to the foot: when a foot comes again, so does its colour. Red is where the metre breaks.",
        },
      ],
      [
        {
          ur: `یہی باتیں لکھتے ہوئے بھی دیکھی جا سکتی ہیں: ${ur("tools.menu")} میں ${ur("tools.key")}۔ وہیں 2 اور 1 کی جگہ = اور - بھی چنے جا سکتے ہیں۔`,
          en: `You can see this while you write: open ${en("tools.menu")}, then ${en("tools.key")}. There you can also choose = and - in place of 2 and 1.`,
        },
      ],
    ],
  },
  {
    id: "broken",
    heading: { ur: "جب مصرع وزن میں نہ ہو", en: "When a misra does not fit" },
    paras: [
      [
        {
          ur: `اب دوسرے مصرعے میں ”${RIGHT}“ کی جگہ ”${WRONG}“ لکھیں۔ معنی وہی رہتے ہیں، مگر وزن ٹوٹ جاتا ہے، اور وہ آواز سرخ ہو جاتی ہے جہاں سے ٹوٹا: بحر کو وہاں 2 چاہیے، اور مصرعے میں 1 ہے۔`,
          en: `Now write ${WRONG} in place of ${RIGHT} in the second misra. The meaning stays, but the metre breaks, and the sound where it breaks turns red: the bahr asks for 2 there, and the misra has 1.`,
        },
      ],
      [
        { ur: "سرخ لفظ دبائیں تو وجہ لکھی ملتی ہے: ", en: "Press the red word to see why: " },
        { ur: SAYS.ur, en: SAYS.en },
        {
          ur: `۔ ”${RIGHT}“ لمبی آواز سے شروع ہوتا ہے اور ”${WRONG}“ چھوٹی سے، اس لیے ”${RIGHT}“ واپس لکھنے سے مصرع پھر وزن میں آ جاتا ہے۔`,
          en: `. ${RIGHT} begins with a long sound and ${WRONG} with a short one, so writing ${RIGHT} again puts the misra right.`,
        },
      ],
      [
        {
          ur: "”شاید“ اس لیے لکھا ہے کہ سرخ لفظ وہ جگہ ہے جہاں گنتی بگڑتی ہے۔ بدلنے والا لفظ اس سے پہلے یا بعد کا بھی ہو سکتا ہے۔",
          en: "It says “perhaps” because the red word is where the count goes wrong. The word to change may be one before or after it.",
        },
      ],
    ],
    body: <Shots shot="broken" />,
  },
  {
    id: "report",
    heading: { ur: "جب غلطی زحاف کی ہو", en: "When the mistake is Zihaf's" },
    paras: [
      [
        {
          ur: `اگر آپ کو یقین ہو کہ مصرع درست ہے تو کنارے کا نشان دبائیں۔ ${ur("do.accept")} دبانے سے وہ مصرع درست مان لیا جاتا ہے۔`,
          en: `If you are sure the misra is right, press the sign at its side. ${en("do.accept")} accepts the misra as it is.`,
        },
      ],
      [
        {
          ur: `وہیں ${ur("do.report")} سے ایک چھوٹا فارم کھلتا ہے۔ اس میں چنیں کہ غلطی کسی لفظ میں ہے، پورے مصرعے میں یا بحر میں، اور بھیج دیں۔ مصرع صرف تب بھیجا جاتا ہے جب آپ اس کی اجازت دیں۔ مزید `,
          en: `${en("do.report")}, in the same box, opens a short form. Choose whether a word, the whole misra or the bahr is wrong, and send it. Your misra is sent only if you allow it. More in the `,
        },
        {
          ur: SITE_PAGES.privacy.title.ur,
          en: "privacy policy",
          href: `/${SITE_PAGES.privacy.path}`,
        },
        { ur: " میں۔", en: "." },
      ],
    ],
    body: <Shots shot="report" />,
  },
];

export const Help = () => <Prose title={SITE_PAGES.help.title} sections={HELP} />;
