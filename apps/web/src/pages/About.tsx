// SPDX-License-Identifier: GPL-2.0-only
// The about page (WP-OPS-03): what Zihaf does, why it was built and by whom,
// its limits and how to write. It claims only what the site does today, gives
// no accuracy figure, and names nobody else, so that none seems to endorse it
// (test/about.test.tsx); whose work it builds on is the credits page's to say.
// The first person is the maintainer's; the Urdu keeps to forms that show no
// gender. The Urdu is provisional until the maintainer reads it (#62).
import { messages } from "../i18n/messages.ts";
import { builder, email, REPO } from "./contact.ts";
import { Prose, type Section } from "./prose.tsx";
import { SITE_PAGES } from "./site.ts";

export const ABOUT: readonly Section[] = [
  {
    id: "what",
    paras: [
      [
        {
          ur: "زحاف اردو شعر کا وزن دیکھنے کا مفت اوزار ہے۔ شعر لکھیں یا چسپاں کریں: یہ ہر لفظ کا وزن، مصرعے کے ارکان اور بحر دکھاتا ہے، اور اگر مصرع بحر سے نکل جائے تو وہ جگہ بتاتا ہے جہاں سے وزن ٹوٹا۔",
          en: "Zihaf is a free tool for seeing the metre of Urdu verse. Write or paste a sher: it shows the weight of each word, the feet of each misra and the bahr, and if a misra leaves the bahr, it points to the place where the metre breaks.",
        },
      ],
      [
        {
          ur: "تقطیع عروض کے لکھے ہوئے قاعدوں اور ایک لغت سے ہوتی ہے۔ یہ آپ کے اپنے براؤزر میں چلتا ہے، اس لیے کھاتے کی ضرورت نہیں، اور ایک بار کھلنے کے بعد انٹرنیٹ کے بغیر بھی کام کرتا ہے۔ ",
          en: "The taqti is worked out from written rules of prosody and a dictionary. It runs in your own browser, so it needs no account, and once it has loaded it also works without the internet. ",
        },
        { ur: "لکھنا شروع کریں", en: "Start writing", href: "/" },
        { ur: "۔", en: "." },
      ],
    ],
  },
  {
    id: "why",
    heading: { ur: "یہ کیوں بنا", en: "Why I built it" },
    paras: [
      [
        {
          ur: "غزل لکھتے ہوئے وزن جانچنے کے لیے بار بار رکنا پڑتا تھا، اور ہر بار خیال کا سلسلہ ٹوٹ جاتا تھا۔ زحاف اسی لیے بنا کہ وزن لکھنے کے ساتھ ساتھ نظر آتا رہے اور لکھنا نہ رکے۔",
          en: "When I wrote a ghazal, I had to keep stopping to check the metre, and each time I lost the thought. I built Zihaf so that the metre shows beside the verse as you write it, and you can go on writing.",
        },
      ],
    ],
  },
  {
    id: "who",
    heading: { ur: "میرا تعارف", en: "Who I am" },
    paras: [
      [
        { ur: "میرا نام ", en: "I am " },
        builder,
        {
          ur: " ہے۔ پیشہ سافٹ ویئر انجینئرنگ، شوق اردو غزل، اور تخلص سعیدی۔",
          en: ", a software engineer. I write Urdu ghazals under the pen name Saeedi.",
        },
      ],
      [
        {
          ur: "زحاف جن لوگوں کے کام پر کھڑا ہے، ان کے نام ",
          en: "The people whose work Zihaf builds on are named on the ",
        },
        { ur: "اعتراف", en: "credits page", href: `/${SITE_PAGES.credits.path}` },
        { ur: " کے صفحے پر ہیں۔", en: "." },
      ],
    ],
  },
  {
    id: "limits",
    heading: { ur: "حدود", en: "Its limits" },
    list: true,
    paras: [
      [
        {
          ur: "اس سے غلطی ہو سکتی ہے۔ یہ درست مصرعے کو بے وزن بتا سکتا ہے، اور بے وزن کو درست۔ آخری فیصلہ آپ کے کان اور علم کا ہے۔",
          en: "It can make mistakes. It may mark a sound misra as broken, or pass a broken one. The last word belongs to your own ear and knowledge.",
        },
      ],
      [
        {
          ur: "جو لفظ اس کی لغت میں نہیں، اس کا وزن اندازے سے لگایا جاتا ہے، اور یہ بات اس لفظ کے ساتھ لکھی ہوتی ہے۔",
          en: "The weight of a word that is not in its dictionary is a guess, and the site says so at that word.",
        },
      ],
      [
        {
          ur: "اردو میں زیر، زبر اور پیش عام طور پر لکھے نہیں جاتے، اس لیے ایک لفظ کئی طرح پڑھا جا سکتا ہے۔ جہاں شک ہو، وہاں انھیں لکھ دینے سے مدد ملتی ہے۔",
          en: "Urdu is usually written without zer, zabar and pesh, so one word can be read in several ways. Where there is doubt, typing them helps.",
        },
      ],
      [
        {
          ur: "یہ صرف وزن دیکھتا ہے۔ قافیہ، ردیف، زبان اور خیال کی جانچ یہ نہیں کرتا۔",
          en: "It looks only at metre. It does not check the qafiya, the radif, the language or the thought.",
        },
      ],
      [
        {
          ur: "یہ مفت ہے اور اس کا کوڈ کھلا ہے، مگر اس کی کوئی ضمانت نہیں۔",
          en: "It is free and its code is open, and it comes without any warranty.",
        },
      ],
    ],
  },
  {
    id: "contact",
    heading: { ur: "رابطہ", en: "Contact" },
    paras: [
      [
        {
          ur: "سوال، تجویز یا شکایت ہو تو ",
          en: "For a question, an idea or a complaint, write to ",
        },
        email,
        {
          ur: ` پر لکھیں۔ اگر کوئی نتیجہ غلط لگے تو مصرعے کے نشان کو کھول کر ”${messages.ur["do.report"]}“ کا بٹن دبائیں۔ GitHub پر `,
          en: `. If a result looks wrong, open the sign beside the misra and press “${messages.en["do.report"]}”. If you use GitHub, you can also `,
        },
        { ur: "مسئلہ درج کرنا", en: "open an issue there", href: `${REPO}/issues` },
        { ur: " بھی ممکن ہے۔", en: "." },
      ],
    ],
  },
];

export const About = () => <Prose title={SITE_PAGES.about.title} sections={ABOUT} />;
