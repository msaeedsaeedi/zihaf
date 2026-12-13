// SPDX-License-Identifier: GPL-2.0-only
// A batch as HTML pages for print (WP-QA-06): an overview page, then the
// items, a fixed number to a page. Everything the expert reads is Urdu in
// Nastaliq, numbers in Naskh. Each answer box carries data-field, so the
// printer can put a form field on it; on paper the same boxes are filled
// by hand.
import { join } from "node:path";
import { type Batch, esc, type Item, ur } from "./batch.ts";
import { ROOT } from "./data.ts";

const FONTS = join(ROOT, "docs", "fonts");
const font = (f: string) => `url("file://${join(FONTS, f)}")`;
// TrueType for the odd Latin word: Chrome embeds CFF (.otf) fonts as Type 3.
const sans = (f: string) => `url("file:///usr/share/fonts/truetype/liberation/${f}")`;

const CSS = `
@font-face { font-family: Nastaliq; src: ${font("NotoNastaliqUrdu-400.ttf")}; }
@font-face { font-family: Nastaliq; font-weight: 700; src: ${font("NotoNastaliqUrdu-700.ttf")}; }
@font-face { font-family: Naskh; src: ${font("NotoNaskhArabic-400.ttf")}; }
@font-face { font-family: Naskh; font-weight: 700; src: ${font("NotoNaskhArabic-700.ttf")}; }
@font-face { font-family: Sans; src: ${sans("LiberationSans-Regular.ttf")}; }
@font-face { font-family: Sans; font-weight: 700; src: ${sans("LiberationSans-Bold.ttf")}; }
@page { size: A4; margin: 0; }
:root { --ink: #1d1c1a; --muted: #6f6a61; --rule: #d6d1c7; --soft: #f5f3ee; --mark: #f3e3b5; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Nastaliq, Sans; color: var(--ink); font-size: 12pt; line-height: 2.35; }
.page { width: 210mm; height: 297mm; padding: 20mm 22mm 16mm; display: flex; flex-direction: column;
  break-after: page; overflow: hidden; }
.page:last-child { break-after: auto; }
p { margin: 0 0 3mm; }
b { font-weight: 700; }
.num { font-family: Naskh; }
.latin { font-family: Sans; font-size: 9pt; unicode-bidi: isolate; white-space: nowrap; }
.muted { color: var(--muted); }
.small { font-size: 10pt; line-height: 2.1; }
footer { margin-top: auto; padding-top: 3mm; border-top: 0.5pt solid var(--rule); display: flex;
  justify-content: space-between; color: var(--muted); font-size: 9.5pt; line-height: 2; }
.running { display: flex; justify-content: space-between; color: var(--muted); font-size: 10pt;
  line-height: 2; padding-bottom: 2mm; border-bottom: 0.5pt solid var(--rule); margin-bottom: 5mm; }

/* Overview */
.title { text-align: center; margin: 0 0 6mm; }
.title h1 { font-weight: 700; font-size: 36pt; line-height: 1.8; margin: 0; }
.title .sub { font-size: 15pt; color: var(--muted); line-height: 2; }
.title .rule { width: 26mm; border-top: 1pt solid var(--ink); margin: 4mm auto 0; }
h2 { font-weight: 700; font-size: 13.5pt; line-height: 2.2; margin: 5mm 0 1mm; }
.ways { background: var(--soft); border-radius: 3mm; padding: 2mm 6mm; margin-top: 1mm; font-size: 11pt; }
.way { display: flex; align-items: baseline; gap: 4mm; line-height: 2.2; }
.way + .way { border-top: 0.5pt solid var(--rule); }
.way b { flex: none; width: 20mm; }
.who { display: flex; gap: 10mm; margin-top: 6mm; }
.who label { display: flex; align-items: flex-end; gap: 3mm; }
.blank { display: inline-block; border-bottom: 0.7pt solid var(--ink); height: 8mm; }

/* Items */
.item { display: grid; grid-template-columns: 17mm 1fr; padding: 2.5mm 0 3mm; }
.item + .item { border-top: 0.5pt solid var(--rule); }
.q-num { font-weight: 700; font-size: 12pt; line-height: 2.4; }
.poem { margin: 0 0 1mm; }
/* A couplet as printed: the first line from the right, the second ending on the left. */
.sher { width: 88%; }
.sher p { font-size: 13pt; line-height: 2.3; margin: 0; }
.sher p + p { text-align: left; }
.line-big { font-size: 13pt; line-height: 2.4; }
mark { background: var(--mark); color: inherit; border-radius: 1mm; padding: 0 1mm; }
.cand { background: var(--soft); border-radius: 2.5mm; padding: 1mm 5mm; margin: 1mm 0 2mm; line-height: 2.2; }
.cand.inline { display: inline-flex; align-items: center; gap: 2mm; margin: 0 4mm 0 0; padding: 1mm 4mm; }
.cand .label { color: var(--muted); font-size: 10pt; margin-left: 2mm; }
.cand .feet { color: var(--muted); margin-right: 3mm; }
.word { display: flex; align-items: center; gap: 5mm; }
.word .key { font-size: 17pt; font-weight: 700; line-height: 2.1; min-width: 24mm; }
.syl { display: inline-flex; gap: 2mm; vertical-align: middle; }
.syl > span { display: inline-flex; flex-direction: column; align-items: center; background: #fff;
  border: 0.5pt solid var(--rule); border-radius: 1.5mm; padding: 0 3mm; line-height: 1.9; }
.syl i { font-style: normal; font-family: Naskh; font-size: 10pt; color: var(--muted); line-height: 1.4; }
.ask { margin-left: 2mm; }
.opts { display: flex; flex-wrap: wrap; align-items: center; gap: 1mm 5mm; font-size: 11pt; line-height: 2.2; }
.opt { display: flex; align-items: center; gap: 2.5mm; }
.ring { flex: none; width: 5mm; height: 5mm; border: 1pt solid var(--ink); border-radius: 50%; }
.line { flex: none; display: inline-block; border-bottom: 0.7pt solid var(--ink); height: 7mm; width: 46mm; margin-right: 2mm; }
.note { display: flex; align-items: flex-end; gap: 3mm; font-size: 10pt; color: var(--muted); line-height: 2; }
.note .line { flex: 1; width: auto; }
`;

const footer = (n: number, total: number) =>
  `<footer><span>زحاف · عروضی جائزہ</span><span>صفحہ ${ur(n)} از ${ur(total)}</span></footer>`;

function overview(batch: Batch, pages: number): string {
  return `<section class="page">
  <div class="title"><h1>زحاف</h1><div class="sub">${batch.title}</div><div class="rule"></div></div>
  <p>محترم،</p>
  <p>زحاف ایک کمپیوٹر پروگرام ہے جو اردو شعر کی تقطیع کرتا ہے: مصرعے کے ہر لفظ کا وزن نکالتا ہے، اسے ارکان میں بانٹتا ہے، اور بحر بتاتا ہے۔ پروگرام اکثر درست ہوتا ہے، مگر ہمیشہ نہیں؛ اور وہ کہاں چوکتا ہے، یہ وہی بتا سکتا ہے جو عروض جانتا ہو۔ اسی لیے ہم آپ سے رہنمائی کے خواہاں ہیں۔ پروگرام کا کوئی اندازہ آپ کی تصدیق کے بغیر درست نہیں مانا جائے گا، اور «یقین نہیں» بھی کارآمد جواب ہے۔</p>
  <h2>اس حصے میں</h2>
  ${batch.about.map((p) => `<p>${p}</p>`).join("\n  ")}
  <p>کل ${ur(batch.items.length)} سوال ہیں۔ سب کا جواب ایک ساتھ دینا ضروری نہیں؛ جتنے ہو سکیں، بھیج دیجیے۔</p>
  <h2>جواب کیسے بھیجیں</h2>
  <div class="ways">
    <div class="way"><b>اسکرین پر</b><span>خانوں پر نشان لگائیے اور لکھیے، پھر فائل محفوظ کر کے واپس بھیج دیجیے۔ اس کے لیے <span class="latin">Adobe Acrobat Reader</span> بہتر رہے گا۔</span></div>
    <div class="way"><b>کاغذ پر</b><span>پرنٹ کر کے قلم سے بھریے، اور صفحوں کی تصویر بھیج دیجیے۔</span></div>
    <div class="way"><b>پیغام میں</b><span>ای میل یا واٹس ایپ پر سوال کا نمبر اور جواب لکھ دیجیے، جیسے: «سوال ${ur(1)}: درست»۔</span></div>
  </div>
  <div class="who">
    <label>نام <span class="blank" style="width:62mm" data-field="reviewer.name" data-kind="text"></span></label>
    <label>تاریخ <span class="blank" style="width:36mm" data-field="reviewer.date" data-kind="text"></span></label>
  </div>
  ${footer(1, pages)}
</section>`;
}

function item(it: Item, n: number): string {
  const opt = (value: "confirm" | "correct" | "unsure", extra = "") =>
    it.labels[value]
      ? `<span class="opt"><span class="ring" data-field="${it.code}.answer" data-kind="radio" data-value="${value}"></span><span>${it.labels[value]}</span>${extra}</span>`
      : "";
  return `<div class="item">
  <div class="q-num">سوال ${ur(n)}</div>
  <div class="q-body">
    ${it.body}
    <div class="opts"><b class="ask">${esc(it.ask)}</b>${opt("confirm")}${opt("correct", `<span class="line" data-field="${it.code}.fix" data-kind="text"></span>`)}${opt("unsure")}</div>
    <div class="note"><span>نوٹ (اختیاری)</span><span class="line" data-field="${it.code}.note" data-kind="text"></span></div>
  </div>
</div>
`;
}

export function html(batch: Batch): string {
  const pages: string[] = [];
  const total = 1 + Math.ceil(batch.items.length / batch.perPage);
  for (let at = 0; at < batch.items.length; at += batch.perPage) {
    const n = pages.length + 2;
    pages.push(`<section class="page">
  <div class="running"><span>زحاف · ${batch.title}</span></div>
  ${batch.items
    .slice(at, at + batch.perPage)
    .map((it, i) => item(it, at + i + 1))
    .join("\n")}
  ${footer(n, total)}
</section>`);
  }
  return `<!doctype html>
<html lang="ur" dir="rtl"><head><meta charset="utf-8"><title>زحاف</title><style>${CSS}
.opts .line { width: ${batch.fixWidth}mm; }</style></head><body>
${overview(batch, total)}
${pages.join("\n")}
</body></html>`;
}
