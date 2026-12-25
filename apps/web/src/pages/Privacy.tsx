// SPDX-License-Identifier: GPL-2.0-only
// The privacy policy (WP-OPS-03). It states the table in §10 "Privacy" and
// nothing more; a new data flow changes both in the same pull request, and
// test/privacy.test.ts fails if a row of the table has no section here. What
// each sentence rests on: apps/worker/src/app.ts (rate limit by address,
// never stored), report.ts and migrations/ (what a report holds),
// triage.ts (clearing at resolution, 24 months), log.ts and wrangler.jsonc
// (log lines, request logs off), src/report/ (consent, Turnstile),
// src/taqti/useEditor.ts and prefs.ts (browser storage), src/offline/.
// The Urdu is provisional until the maintainer reads it (#190).
import { Prose, type Section, type Words } from "./prose.tsx";

export const PRIVACY_TITLE: Words = { ur: "رازداری", en: "Privacy" };

const REPO = "https://github.com/msaeedsaeedi/zihaf";

export const PRIVACY: readonly Section[] = [
  {
    id: "local",
    paras: [
      [
        {
          ur: "زحاف میں نہ کھاتے ہیں نہ کوکیز۔ تقطیع آپ کے براؤزر میں ہوتی ہے: جو کلام آپ لکھتے ہیں وہ کہیں نہیں بھیجا جاتا، اور جو الفاظ انجن نہیں جانتا وہ بھی جمع نہیں کیے جاتے۔",
          en: "Zihaf has no accounts and sets no cookies. Scansion runs in your browser: the verse you type is not sent anywhere, and the words the engine does not know are not collected either.",
        },
      ],
    ],
  },
  {
    id: "device",
    heading: { ur: "اس آلے پر", en: "On this device" },
    paras: [
      [
        {
          ur: "آپ کا کلام، الگ رکھے ہوئے زیادہ سے زیادہ ۲۰ کلام، اور آپ کی ترتیبات (زبان، رنگ، علامتیں، کی بورڈ) اسی براؤزر میں رہتے ہیں۔ یہ آلے سے باہر نہیں جاتے۔ انھیں مٹانے کے لیے براؤزر میں اس سائٹ کا ڈیٹا صاف کریں۔",
          en: "Your verse, up to 20 verses you put away, and your settings (language, theme, notation, keyboard) are kept in this browser. They do not leave the device. To remove them, clear this site's data in your browser.",
        },
      ],
      [
        {
          ur: "سائٹ کے صفحے، اسکرپٹ، فونٹ اور ڈیٹا کی فائلیں بھی براؤزر میں رکھی جاتی ہیں، تاکہ سائٹ انٹرنیٹ کے بغیر بھی چلے۔",
          en: "The site's pages, scripts, fonts and data files are also kept in the browser, so that the site works offline.",
        },
      ],
    ],
  },
  {
    id: "reports",
    heading: { ur: "اطلاعات", en: "Reports" },
    list: true,
    paras: [
      [
        {
          ur: "اطلاع صرف تب جاتی ہے جب آپ اطلاع کے فارم میں ”بھیجیں“ دبائیں۔",
          en: "A report is sent only when you press Send in the report form.",
        },
      ],
      [
        {
          ur: "ہر اطلاع میں: آپ نے کیا غلط بتایا، اگر چنی ہو تو درست بحر یا اوزان، مصرع کے متن کے بغیر انجن کا نتیجہ (اوزان اور بحروں کی شناخت)، اور انجن اور اس کے ڈیٹا کے نسخے۔",
          en: "Every report holds what you marked as wrong, the right bahr or weights if you chose them, the engine's result without the text (weights and metre IDs), and the versions of the engine and its data.",
        },
      ],
      [
        {
          ur: "صرف ”مصرع اور نوٹ بھی بھیجیں“ کھولنے پر: مصرع، چنا ہوا لفظ اور آپ کا نوٹ۔",
          en: "Only if you turn on “Send the misra and a note too”: the misra, the chosen word and your note.",
        },
      ],
      [
        {
          ur: "اطلاع ہمارے ڈیٹا بیس (Cloudflare D1) میں رکھی جاتی ہے، اور GitHub کے ایک نجی ذخیرے میں issue بن کر جاتی ہے جسے صرف منتظم پڑھ سکتا ہے۔ اطلاع نمٹنے پر مصرع، لفظ اور نوٹ دونوں جگہ سے مٹا دیے جاتے ہیں؛ ڈیٹا بیس کے بیک اپ میں یہ سات دن تک رہ سکتے ہیں۔ issue مٹانے سے بھی اطلاع نمٹ جاتی ہے۔ GitHub کسی issue کے پچھلے نسخے اس کی ترامیم کی تاریخ میں رکھتا ہے، جب تک منتظم انھیں نہ مٹائے۔",
          en: "The report is stored in our database (Cloudflare D1) and copied to an issue in a private GitHub repository that only the maintainer can read. When the report is resolved, the misra, the word and the note are removed from both; the database's backups can hold them for 7 more days. Deleting the issue also resolves the report. GitHub keeps earlier versions of an issue in its edit history until the maintainer deletes them.",
        },
      ],
      [
        {
          ur: "اس میں ایک استثنا ہے: جو مصرع انجن کی جانچ میں کام آئے، وہ جانچ کی سطر کے طور پر رکھا جا سکتا ہے؛ تب اس کی اطلاع میں مصرع، لفظ اور نوٹ رہتے ہیں، اور مصرع زحاف کے عوامی ذخیرے میں شائع ہوتا ہے۔",
          en: "There is one exception: a misra that helps test the engine may be kept as a test line; its report then keeps the misra, the word and the note, and the misra is published in Zihaf's public repository.",
        },
      ],
      [
        {
          ur: "اطلاع کا باقی حصہ ڈیٹا بیس میں نمٹنے تک رہتا ہے، اور نمٹنے کے ۲۴ مہینے بعد مٹ جاتا ہے۔ نجی issue میں یہ تب تک رہتا ہے جب تک منتظم issue نہ مٹائے۔",
          en: "The rest of the report stays in the database until it is resolved, and is deleted 24 months after that. In the private issue it stays until the maintainer deletes the issue.",
        },
      ],
      [
        {
          ur: "اطلاع میں آپ کی پہچان کی کوئی چیز نہیں: نہ IP پتا، نہ براؤزر کی تفصیل، نہ کھاتا۔ اس لیے کسی اطلاع کو اس کے بھیجنے والے سے نہیں ڈھونڈا جا سکتا۔",
          en: "A report holds nothing that identifies you: no IP address, no browser details, no account. So a report cannot be found by who sent it.",
        },
      ],
      [
        {
          ur: "بھیجنے سے پہلے Cloudflare Turnstile جانچتا ہے کہ براؤزر بوٹ نہیں۔ اس کا اسکرپٹ Cloudflare سے صرف اطلاع کا فارم کھلنے پر لوڈ ہوتا ہے۔ Turnstile جو پڑھتا ہے اس پر ",
          en: "Before a report is sent, Cloudflare Turnstile checks that the browser is not a bot. Its script loads from Cloudflare only when the report form opens. What Turnstile reads is covered by ",
        },
        {
          ur: "Cloudflare کی Turnstile کی رازداری کی پالیسی",
          en: "Cloudflare's Turnstile privacy policy",
          href: "https://www.cloudflare.com/turnstile-privacy-policy/",
        },
        { ur: " لاگو ہوتی ہے۔", en: "." },
      ],
    ],
  },
  {
    id: "host",
    heading: { ur: "میزبان", en: "The host" },
    paras: [
      [
        {
          ur: "سائٹ Cloudflare پر چلتی ہے۔ صفحے پہنچانے کے لیے Cloudflare ہر آنے والے کا IP پتا اور براؤزر کی تفصیل دیکھتا ہے؛ اطلاعات میں IP پتا یہ حد بھی رکھتا ہے کہ کوئی ایک منٹ میں پانچ سے زیادہ اطلاعات نہ بھیجے۔ ہم انھیں محفوظ نہیں کرتے، اور Cloudflare کا ہر درخواست کا لاگ بند ہے۔ ",
          en: "The site runs on Cloudflare. To deliver the pages, Cloudflare sees each visitor's IP address and browser details; for reports, the IP address also keeps each visitor to 5 reports a minute. We do not store them, and Cloudflare's log of each request is off. See ",
        },
        {
          ur: "Cloudflare کی رازداری کی پالیسی",
          en: "Cloudflare's privacy policy",
          href: "https://www.cloudflare.com/privacypolicy/",
        },
        { ur: " دیکھیں۔", en: "." },
      ],
      [
        {
          ur: "کچھ ناکام ہو تو سرور صرف غلطی کی قسم اور سائٹ کا وہ حصہ لکھتا ہے جہاں یہ ہوئی، کبھی وہ نہیں جو آپ نے بھیجا؛ اور ہر گھنٹے کا اطلاعات کا کام یہ لکھتا ہے کہ اس نے کتنی اطلاعات پر کام کیا۔ یہ سطریں زیادہ سے زیادہ سات دن رہتی ہیں۔",
          en: "When something fails, the server logs the kind of error and the part of the site, never what you sent; the hourly report job logs how many reports it handled. These lines are kept for up to 7 days.",
        },
      ],
    ],
  },
  {
    id: "trackers",
    heading: { ur: "نہ شماریات، نہ تعاقب", en: "No analytics, no trackers" },
    paras: [
      [
        {
          ur: "سائٹ پر نہ شماریات ہیں، نہ اشتہار، نہ کسی اور کے ٹریکر۔",
          en: "The site has no analytics, no advertising and no third-party trackers.",
        },
      ],
    ],
  },
  {
    id: "changes",
    heading: { ur: "تبدیلیاں اور سوالات", en: "Changes and questions" },
    paras: [
      [
        {
          ur: "ڈیٹا کا کوئی نیا بہاؤ اسی تبدیلی میں یہ صفحہ بھی بدلتا ہے۔ ",
          en: "Any new data flow changes this page in the same change. ",
        },
        {
          ur: "اس صفحے کی تاریخ",
          en: "The history of this page",
          href: `${REPO}/commits/main/apps/web/src/pages/Privacy.tsx`,
        },
        { ur: " عوامی ذخیرے میں ہے۔", en: " is in the public repository." },
      ],
      [
        {
          ur: "رازداری کے بارے میں سوال نجی طور پر ",
          en: "Ask about privacy privately through ",
        },
        {
          ur: "GitHub کے نجی فارم",
          en: "GitHub's private reporting form",
          href: `${REPO}/security/advisories/new`,
        },
        {
          ur: " سے پوچھیں (اس کے لیے GitHub کا کھاتا چاہیے)۔",
          en: " (it needs a GitHub account).",
        },
      ],
    ],
  },
];

/**
 * The rows of the table in §10 "Privacy", by their first cell, and the
 * section that states each. A row whose rule says "Not built yet" may be
 * left out until it is built.
 */
export const PRIVACY_ROWS: Readonly<Record<string, string>> = {
  "Poem being scanned": "local",
  "Verse and settings on this device": "device",
  "Text in a report": "reports",
  "Rest of a report": "reports",
  "Unknown words": "local",
  "Worker error and triage lines": "host",
  "IP address, user agent": "host",
  "Bot check on reports": "reports",
  Analytics: "trackers",
};

export const Privacy = () => <Prose title={PRIVACY_TITLE} sections={PRIVACY} />;
