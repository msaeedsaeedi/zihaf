// SPDX-License-Identifier: GPL-2.0-only
// The privacy policy (WP-OPS-03), in plain words: what is received, why, who
// handles it, how long it is kept. The detail is the table in §10 "Privacy";
// a new data flow changes both in the same pull request, and
// test/privacy.test.tsx fails if a row of the table has no section here. What
// each sentence rests on: apps/worker/src/report.ts and migrations/ (what a
// report holds), retention.ts (90 days, 24 months), scripts/reports.ts
// (closing and deleting), src/report/ (consent),
// src/taqti/useEditor.ts and prefs.ts (browser storage). The 12 months for
// emails are the maintainer's to keep: no code deletes them.
// The Urdu is provisional until the maintainer reads it (#62).
import { Prose, type Section, type Words } from "./prose.tsx";

export const PRIVACY_TITLE: Words = { ur: "رازداری کی پالیسی", en: "Privacy policy" };

/** The day the policy last changed: set it with any change to the text below. */
export const UPDATED = "2026-12-27";

const day = (locale: string): string =>
  new Date(UPDATED).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const EMAIL = "zihaf@msaeedsaeedi.com";
const email: Words = { ur: EMAIL, en: EMAIL, href: `mailto:${EMAIL}` };

export const PRIVACY: readonly Section[] = [
  {
    id: "short",
    paras: [
      [
        {
          ur: `آخری تبدیلی: ${day("ur-PK-u-nu-arabext")}`,
          en: `Last updated: ${day("en-GB")}`,
        },
      ],
      [
        {
          ur: "آپ کا کلام آپ کے آلے پر رہتا ہے۔ ہمیں یہ صرف تب ملتا ہے جب آپ خود اسے کسی اطلاع میں شامل کریں۔ زحاف میں نہ کھاتے ہیں، نہ اشتہار، نہ تعاقب، نہ کوکیز۔",
          en: "Your poetry stays on your device. We receive it only if you choose to include it in a report. Zihaf has no accounts, no advertising and no tracking, and sets no cookies.",
        },
      ],
    ],
  },
  {
    id: "who",
    heading: { ur: "ہم کون ہیں", en: "Who we are" },
    paras: [
      [
        {
          ur: "زحاف کے منتظم محمد سعید سعیدی ہیں۔ رازداری کے بارے میں کوئی بھی سوال ہو تو ",
          en: "Zihaf is run by Mohammad Saeed Saeedi. For any question about privacy, write to ",
        },
        email,
        { ur: " پر لکھیں۔", en: "." },
      ],
    ],
  },
  {
    id: "device",
    heading: { ur: "آپ کے آلے پر", en: "On your device" },
    paras: [
      [
        {
          ur: "آپ کا کلام اور ترتیبات آپ کے اپنے براؤزر میں محفوظ ہوتی ہیں، اور ہمیں نہیں بھیجی جاتیں۔ انھیں مٹانے کے لیے براؤزر میں اس سائٹ کا ڈیٹا صاف کریں۔",
          en: "Your verses and settings are saved in your own browser, and are not sent to us. To remove them, clear this site's data in your browser.",
        },
      ],
    ],
  },
  {
    id: "reports",
    heading: { ur: "جب آپ اطلاع بھیجتے ہیں", en: "When you send a report" },
    paras: [
      [
        {
          ur: "ہمیں یہ ملتا ہے: آپ نے کیا غلط بتایا، آپ کی تجویز کی ہوئی درستی، جو نتیجہ آپ کو دکھایا گیا، وقت، اور ایک بے ترتیب شناخت۔ آپ کا مصرع، چنے ہوئے لفظ اور نوٹ صرف تب شامل ہوتے ہیں جب آپ چاہیں۔ ہم اطلاعات صرف غلطیاں درست کرنے کے لیے استعمال کرتے ہیں، اور آپ کا مصرع یا نوٹ کبھی شائع نہیں کرتے۔",
          en: "We receive what you marked as wrong, your suggested correction, the result you were shown, the time and a random ID. Your misra, the words you marked and your note are included only if you choose. We use reports only to correct mistakes, and we never publish your misra or note.",
        },
      ],
    ],
  },
  {
    id: "email",
    heading: { ur: "جب آپ ہمیں ای میل کرتے ہیں", en: "When you email us" },
    paras: [
      [
        {
          ur: "ہمیں آپ کا پتا اور پیغام ملتا ہے۔ ہم انھیں صرف جواب دینے اور بات آگے بڑھانے کے لیے استعمال کرتے ہیں۔",
          en: "We receive your address and your message, and use them only to reply and follow up.",
        },
      ],
    ],
  },
  {
    id: "keep",
    heading: { ur: "ہم کتنی دیر رکھتے ہیں", en: "How long we keep it" },
    list: true,
    paras: [
      [
        {
          ur: "آپ کا مصرع، چنے ہوئے لفظ اور نوٹ: اطلاع بند ہونے تک، یا زیادہ سے زیادہ ۹۰ دن۔",
          en: "Your misra, words and note: until the report is closed, or 90 days at most.",
        },
      ],
      [
        {
          ur: "اطلاع کا باقی حصہ: اطلاع بند ہونے کے بعد ۲۴ مہینے۔",
          en: "The rest of the report: 24 months after it is closed.",
        },
      ],
      [
        {
          ur: "اطلاع کب ملی، کب بند ہوئی یا کب مٹائی گئی، اس کا اندراج، صرف اس کی شناخت کے ساتھ: ۲۴ مہینے۔",
          en: "A log of when each report was received, closed or deleted, by its ID only: 24 months.",
        },
      ],
      [
        {
          ur: "ای میل: آخری جواب کے بعد ۱۲ مہینے۔",
          en: "Emails: 12 months after the last reply.",
        },
      ],
      [
        {
          ur: "اطلاعات کا مٹایا ہوا ڈیٹا بیک اپ میں مزید ۷ دن تک رہ سکتا ہے۔",
          en: "Deleted report data can remain in backups for up to 7 more days.",
        },
      ],
    ],
  },
  {
    id: "others",
    heading: { ur: "اور کون ڈیٹا سنبھالتا ہے", en: "Who else handles data" },
    paras: [
      [
        {
          ur: "Cloudflare سائٹ چلاتا ہے، اطلاعات محفوظ رکھتا ہے اور جانچتا ہے کہ اطلاع کوئی انسان بھیج رہا ہے۔ اس کے لیے وہ آپ کا IP پتا اور براؤزر کی تفصیل دیکھتا ہے؛ ہم انھیں محفوظ نہیں کرتے۔ ہماری ای میل ایک بیرونی ادارہ سنبھالتا ہے۔ ہم ڈیٹا نہ بیچتے ہیں، نہ کسی اور کو دیتے ہیں۔ ",
          en: "Cloudflare hosts the site, stores the reports and checks that they come from people. To do this it processes your IP address and browser details; we do not store them. An outside provider handles our email. We do not sell data or share it with anyone else. See ",
        },
        {
          ur: "Cloudflare کی رازداری کی پالیسی",
          en: "Cloudflare's privacy policy",
          href: "https://www.cloudflare.com/privacypolicy/",
        },
        { ur: " دیکھیں۔", en: "." },
      ],
    ],
  },
  {
    id: "choices",
    heading: { ur: "آپ کا اختیار", en: "Your choices" },
    paras: [
      [
        {
          ur: "آپ ہمیں کچھ بھیجے بغیر زحاف استعمال کر سکتے ہیں۔ اطلاع میں یہ درج نہیں ہوتا کہ کس نے بھیجی، اور آپ کا مصرع اور نوٹ خود بخود مٹ جاتے ہیں۔ انھیں پہلے مٹوانا ہو تو ہمیں مصرع اور اندازاً بھیجنے کا وقت لکھ بھیجیں۔ کوئی ای میل مٹوانی ہو تو بس ہمیں بتا دیں۔",
          en: "You can use Zihaf without sending us anything. Reports are not linked to you, and your misra and note are deleted automatically. If you want them deleted sooner, write to us with the misra and roughly when you sent it. To have an email deleted, just ask.",
        },
      ],
    ],
  },
  {
    id: "changes",
    heading: { ur: "تبدیلیاں", en: "Changes" },
    paras: [
      [
        {
          ur: "جب کچھ بدلتا ہے تو ہم یہ صفحہ اور اس کی تاریخ بدل دیتے ہیں۔",
          en: "When something changes, we update this page and its date.",
        },
      ],
    ],
  },
];

/**
 * The rows of the table in §10 "Privacy", by their first cell, and the
 * section that states each; null for a row that holds nothing about a
 * visitor. A row whose rule says "Not built yet" may be left out until it is
 * built.
 */
export const PRIVACY_ROWS: Readonly<Record<string, string | null>> = {
  "Poem being scanned": "short",
  "Verse and settings on this device": "device",
  "Text in a report": "reports",
  "Rest of a report": "reports",
  "Email to us": "email",
  "Unknown words": "device",
  "Worker error and hourly job lines": null,
  "IP address, user agent": "others",
  "Bot check on reports": "others",
  Analytics: "short",
};

export const Privacy = () => <Prose title={PRIVACY_TITLE} sections={PRIVACY} />;
