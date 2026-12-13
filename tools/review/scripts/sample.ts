// SPDX-License-Identifier: GPL-2.0-only
// A sample review sheet (WP-QA-06, ADR-029): an overview page and one
// question, to see how a sheet reads and fills in Acrobat, Chrome, on a
// phone and on paper before the batches are built. The page is laid out in HTML with the project's own
// fonts and printed by headless Chrome, which shapes Nastaliq properly;
// form fields are then added with pdf-lib where the page's answer boxes
// were measured. A field is a convenience: every answer also works on
// paper, or as a message quoting the item's code.
//
//   bun run --cwd tools/review sample [out.pdf]
import { launch } from "@zihaf/web/perf/cdp";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PDFBool, PDFDocument, PDFName, rgb } from "pdf-lib";

const ROOT = resolve(import.meta.dir, "..", "..", "..");
const FONTS = join(ROOT, "docs", "fonts");
const OUT = resolve(process.argv[2] ?? join(ROOT, "tools", "review", "build", "sample.pdf"));

/** A4 in CSS pixels (96 per inch) and PDF points (72 per inch). */
const PAGE_PX = { width: (210 / 25.4) * 96, height: (297 / 25.4) * 96 };
const PX_TO_PT = 72 / 96;

interface Scan {
  lines: {
    level: string;
    matches: { metreId: string }[];
    words: { surface: string }[];
    diagnostics: { code: string }[];
  }[];
}

/** One development ghazal and the engine's candidate for it (never a label until confirmed, C-08). */
async function item() {
  const poem = "ghalib:29:1";
  const rows = (await Bun.file(join(ROOT, "data", "corpus", "ghalib.tsv")).text())
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t"))
    .filter((c) => c[0] === poem);
  const lines = rows.map((c) => c[2] ?? "");
  const proc = Bun.spawn(
    ["bun", join(ROOT, "apps", "cli", "src", "main.ts"), "scan", "--format", "json"],
    { stdin: new TextEncoder().encode(lines.join("\n")), stdout: "pipe", cwd: ROOT },
  );
  const scan = JSON.parse(await new Response(proc.stdout).text()) as Scan;
  const counts = new Map<string, number>();
  for (const l of scan.lines) {
    const id = l.matches[0]?.metreId;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const [metre, fits] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const unchecked = scan.lines.filter((l) => l.level === "notChecked").length;
  return { code: "G-001", poem, lines, metre, fits, unchecked };
}

/** Urdu (Extended Arabic-Indic) digits for numbers in Urdu text. */
const ur = (n: number) =>
  `<span class="num">${String(n).replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)))}</span>`;

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/**
 * The sheet: an overview page, then the questions. Everything the expert
 * reads is Urdu in Nastaliq, and only what they need to answer: no rule
 * IDs, corpus names or lexicon details. Each question is numbered within
 * the batch; its code (G-001) names the form fields only.
 */
function html(it: Awaited<ReturnType<typeof item>>): string {
  const couplets = [];
  for (let i = 0; i < it.lines.length; i += 2)
    couplets.push(
      `<div class="sher"><p>${esc(it.lines[i] ?? "")}</p><p>${esc(it.lines[i + 1] ?? "")}</p></div>`,
    );
  // The candidate's name and feet as the catalogue gives them (data/catalogue).
  const name = it.metre === "ramal-musamman-mahzuf" ? "رمل مثمن محذوف" : it.metre;
  const feet = "فاعلاتن فاعلاتن فاعلاتن فاعلن";
  const font = (f: string) => `url("file://${join(FONTS, f)}")`;
  // TrueType for the odd Latin name: Chrome embeds CFF (.otf) fonts as Type 3.
  const sans = (f: string) => `url("file:///usr/share/fonts/truetype/liberation/${f}")`;
  const footer = (n: number) =>
    `<footer><span>زحاف · عروضی جائزہ</span><span>${ur(n)}</span></footer>`;
  const option = (value: string, label: string, extra = "") =>
    `<div class="opt"><span class="ring" data-field="${it.code}.answer" data-kind="radio" data-value="${value}"></span><span>${label}</span>${extra}</div>`;
  return `<!doctype html>
<html lang="ur" dir="rtl"><head><meta charset="utf-8"><style>
@font-face { font-family: Nastaliq; src: ${font("NotoNastaliqUrdu-400.ttf")}; }
@font-face { font-family: Nastaliq; font-weight: 700; src: ${font("NotoNastaliqUrdu-700.ttf")}; }
@font-face { font-family: Naskh; src: ${font("NotoNaskhArabic-400.ttf")}; }
@font-face { font-family: Naskh; font-weight: 700; src: ${font("NotoNaskhArabic-700.ttf")}; }
@font-face { font-family: Sans; src: ${sans("LiberationSans-Regular.ttf")}; }
@page { size: A4; margin: 0; }
:root { --ink: #1d1c1a; --muted: #6f6a61; --rule: #d6d1c7; --soft: #f5f3ee; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Nastaliq, Sans; color: var(--ink); font-size: 12pt; line-height: 2.35; }
.page { width: 210mm; height: 297mm; padding: 24mm 24mm 18mm; display: flex; flex-direction: column;
  break-after: page; overflow: hidden; }
.page:last-child { break-after: auto; }
p { margin: 0 0 4mm; }
.latin { font-family: Sans; font-size: 9.5pt; unicode-bidi: isolate; }
.muted { color: var(--muted); }
/* Numbers in Naskh: Nastaliq's ۱ is easily read as alif. */
.num { font-family: Naskh; }
footer { margin-top: auto; padding-top: 4mm; border-top: 0.5pt solid var(--rule); display: flex;
  justify-content: space-between; color: var(--muted); font-size: 9.5pt; line-height: 2; }

/* Overview */
.title { text-align: center; margin: 0 0 8mm; }
.title h1 { font-weight: 700; font-size: 40pt; line-height: 1.8; margin: 0; }
.title .sub { font-size: 15pt; color: var(--muted); line-height: 2; }
.title .rule { width: 26mm; height: 0; border-top: 1pt solid var(--ink); margin: 5mm auto 0; }
h2 { font-weight: 700; font-size: 14pt; line-height: 2.2; margin: 6mm 0 1mm; }
.ways { background: var(--soft); border-radius: 3mm; padding: 3mm 6mm; margin-top: 2mm; }
.way { display: flex; align-items: baseline; gap: 4mm; line-height: 2.3; }
.way + .way { border-top: 0.5pt solid var(--rule); }
.way b { flex: none; width: 22mm; }

/* Questions */
.running { display: flex; justify-content: space-between; color: var(--muted); font-size: 10pt;
  line-height: 2; padding-bottom: 3mm; border-bottom: 0.5pt solid var(--rule); margin-bottom: 7mm; }
.who { display: flex; gap: 10mm; margin-bottom: 6mm; }
.who label { display: flex; align-items: flex-end; gap: 3mm; }
.blank { display: inline-block; border-bottom: 0.7pt solid var(--ink); height: 8mm; }
.q-head { display: flex; align-items: baseline; gap: 5mm; margin-bottom: 4mm; }
.q-num { font-weight: 700; font-size: 16pt; }
.poem { margin: 0 0 5mm; }
/* A couplet per row: the first line on the right, the second on the left. */
.sher { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14mm; }
.sher p { font-size: 13pt; line-height: 2.45; margin: 0; }
.cand { background: var(--soft); border-radius: 3mm; padding: 3mm 6mm; margin-bottom: 6mm; }
.cand .label { font-size: 10pt; color: var(--muted); line-height: 1.9; }
.cand .name { font-weight: 700; font-size: 15pt; line-height: 2.2; }
.cand .feet { font-size: 12pt; line-height: 2.2; }
.cand .note { font-size: 10pt; color: var(--muted); line-height: 2.1; margin-top: 1mm; }
.ask { font-weight: 700; font-size: 13pt; margin-bottom: 4mm; }
.opt { display: flex; align-items: center; gap: 4mm; margin-bottom: 2mm; }
.ring { flex: none; width: 6mm; height: 6mm; border: 1pt solid var(--ink); border-radius: 50%; }
.line { flex: none; display: inline-block; border-bottom: 0.7pt solid var(--ink); height: 8mm; width: 70mm; margin-right: 2mm; }
.say { margin-top: 4mm; margin-bottom: 2mm; font-size: 11pt; color: var(--muted); line-height: 2; }
.notebox { flex: none; border: 0.7pt solid var(--ink); border-radius: 2mm; height: 28mm; margin-top: 1mm; }
</style></head><body>

<section class="page">
  <div class="title">
    <h1>زحاف</h1>
    <div class="sub">اردو شاعری کی تقطیع</div>
    <div class="rule"></div>
  </div>
  <p>محترم،</p>
  <p>زحاف ایک کمپیوٹر پروگرام ہے جو اردو شعر کی تقطیع کرتا ہے: مصرعے کے ہر لفظ کا وزن نکالتا ہے، اسے ارکان میں بانٹتا ہے، اور بحر بتاتا ہے۔</p>
  <p>پروگرام اکثر درست ہوتا ہے، مگر ہمیشہ نہیں؛ اور وہ کہاں چوکتا ہے، یہ وہی بتا سکتا ہے جو عروض جانتا ہو۔ اسی لیے ہم آپ سے رہنمائی کے خواہاں ہیں۔</p>

  <h2>آپ سے کیا درکار ہے</h2>
  <p>اگلے صفحات پر چند سوال ہیں۔ ہر سوال میں کلام دیا گیا ہے اور اس پر پروگرام کا اندازہ۔ آپ بتائیے کہ اندازہ درست ہے؛ یا غلط ہے، اور درست جواب کیا ہے؛ یا یہ کہ آپ کو یقین نہیں۔</p>

  <h2>آپ کے جواب سے کیا ہوگا</h2>
  <p>آپ کے جوابات پروگرام کو پرکھنے کی کسوٹی بنیں گے۔ پروگرام کا کوئی اندازہ آپ کی تصدیق کے بغیر درست نہیں مانا جائے گا۔ «یقین نہیں» بھی کارآمد جواب ہے۔</p>

  <h2>جواب کیسے بھیجیں</h2>
  <div class="ways">
    <div class="way"><b>اسکرین پر</b><span>خانوں پر نشان لگائیے اور لکھیے، پھر فائل محفوظ کر کے واپس بھیج دیجیے۔ اس کے لیے <span class="latin">Adobe Acrobat Reader</span> بہتر رہے گا۔</span></div>
    <div class="way"><b>کاغذ پر</b><span>پرنٹ کر کے قلم سے بھریے، اور صفحوں کی تصویر بھیج دیجیے۔</span></div>
    <div class="way"><b>پیغام میں</b><span>ای میل یا واٹس ایپ پر سوال کا نمبر اور جواب لکھ دیجیے، جیسے: «سوال ${ur(1)}: درست»۔</span></div>
  </div>
  ${footer(1)}
</section>

<section class="page">
  <div class="running"><span>زحاف · عروضی جائزہ</span><span>نمونہ</span></div>
  <div class="who">
    <label>نام <span class="blank" style="width:62mm" data-field="reviewer.name" data-kind="text"></span></label>
    <label>تاریخ <span class="blank" style="width:36mm" data-field="reviewer.date" data-kind="text"></span></label>
  </div>

  <div class="q-head"><span class="q-num">سوال ${ur(1)}</span><span class="muted">غالب کی غزل</span></div>
  <div class="poem">${couplets.join("")}</div>

  <div class="cand">
    <div class="label">پروگرام کا اندازہ</div>
    <div class="name">${esc(name)}</div>
    <div class="feet">${feet}</div>
    <div class="note">اس غزل کے ${ur(it.lines.length)} مصرعوں میں سے ${ur(it.fits)} اس بحر پر پورے اترے؛ باقی ${ur(it.lines.length - it.fits)} کی تقطیع پروگرام نہیں کر سکا۔</div>
  </div>

  <div class="ask">کیا اس غزل کی بحر یہی ہے؟</div>
  ${option("confirm", "ہاں، درست ہے")}
  ${option("correct", "نہیں۔ درست بحر:", `<span class="line" data-field="${it.code}.metre" data-kind="text"></span>`)}
  ${option("unsure", "یقین نہیں")}

  <div class="say">کچھ کہنا چاہیں تو یہاں لکھیے (اختیاری)</div>
  <div class="notebox" data-field="${it.code}.note" data-kind="multiline"></div>
  ${footer(2)}
</section>
</body></html>`;
}

interface Box {
  field: string;
  kind: "text" | "multiline" | "radio";
  value: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

const it = await item();
const dir = await mkdtemp(join(tmpdir(), "zihaf-review-"));
const page = join(dir, "sample.html");
await writeFile(page, html(it));
const cdp = await launch();
let printed: Uint8Array;
let boxes: Box[];
try {
  const { targetId } = (await cdp.send("Target.createTarget", { url: "about:blank" })) as {
    targetId: string;
  };
  const { sessionId } = (await cdp.send("Target.attachToTarget", { targetId, flatten: true })) as {
    sessionId: string;
  };
  // Measure in the print layout: A4's width, print media.
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    {
      width: Math.round(PAGE_PX.width),
      height: Math.round(PAGE_PX.height),
      deviceScaleFactor: 1,
      mobile: false,
    },
    sessionId,
  );
  await cdp.send("Emulation.setEmulatedMedia", { media: "print" }, sessionId);
  // A scrollbar would narrow the layout and, right to left, shift every box.
  await cdp.send("Emulation.setScrollbarsHidden", { hidden: true }, sessionId);
  await cdp.send("Page.enable", {}, sessionId);
  const loaded = new Promise<void>((ok) => cdp.on("Page.loadEventFired", () => ok()));
  await cdp.send("Page.navigate", { url: `file://${page}` }, sessionId);
  await loaded;
  const measured = (await cdp.send(
    "Runtime.evaluate",
    {
      expression: `document.fonts.ready.then(() => JSON.stringify([...document.querySelectorAll("[data-field]")].map((e) => {
        const r = e.getBoundingClientRect();
        return { field: e.dataset.field, kind: e.dataset.kind, value: e.dataset.value ?? null,
          x: r.left, y: r.top + scrollY, width: r.width, height: r.height };
      })))`,
      awaitPromise: true,
      returnByValue: true,
    },
    sessionId,
  )) as { result: { value: string } };
  boxes = JSON.parse(measured.result.value) as Box[];
  const pdf = (await cdp.send(
    "Page.printToPDF",
    {
      preferCSSPageSize: true,
      printBackground: true,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    },
    sessionId,
  )) as { data: string };
  printed = Uint8Array.from(atob(pdf.data), (c) => c.charCodeAt(0));
} finally {
  await cdp.close();
  await rm(dir, { recursive: true, force: true });
}

const doc = await PDFDocument.load(printed);
doc.setTitle("زحاف · عروضی جائزہ · Zihaf prosody review (sample)", { showInWindowTitleBar: true });
doc.setLanguage("ur");
const form = doc.getForm();
/** A measured box on its page, in PDF points from the page's bottom left. */
const place = (b: Box, pad = 0) => {
  const index = Math.floor((b.y + b.height / 2) / PAGE_PX.height);
  const page = doc.getPage(index);
  const top = b.y - index * PAGE_PX.height;
  return {
    page,
    rect: {
      x: (b.x + pad) * PX_TO_PT,
      y: page.getHeight() - (top + b.height - pad) * PX_TO_PT,
      width: (b.width - 2 * pad) * PX_TO_PT,
      height: (b.height - 2 * pad) * PX_TO_PT,
    },
  };
};
const radios = new Map<string, ReturnType<typeof form.createRadioGroup>>();
for (const b of boxes) {
  if (b.kind === "radio") {
    const group = radios.get(b.field) ?? form.createRadioGroup(b.field);
    radios.set(b.field, group);
    // pdf-lib paints a radio's square white: keep it inside the printed ring
    // (1 pt), so the ring still shows on screen and on paper.
    const ring = 1.4;
    const side = (b.width - 2 * ring) / Math.SQRT2;
    const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const at = place({ ...b, x: c.x - side / 2, y: c.y - side / 2, width: side, height: side });
    group.addOptionToPage(b.value ?? "", at.page, {
      ...at.rect,
      borderWidth: 0,
      textColor: rgb(0.11, 0.11, 0.1),
    });
  } else {
    const f = form.createTextField(b.field);
    if (b.kind === "multiline") f.enableMultiline();
    // pdf-lib paints a text field white too: keep it above an underline, and
    // inside a box's border, so both still show.
    const at = b.kind === "multiline" ? place(b, 2) : place({ ...b, height: b.height - 3 });
    f.addToPage(at.page, { ...at.rect, borderWidth: 0 });
    f.setFontSize(b.kind === "multiline" ? 10 : 11);
  }
}
// Viewers draw typed text themselves, with a font that has the reader's
// script: pdf-lib's own appearances cannot shape Urdu.
form.acroForm.dict.set(PDFName.of("NeedAppearances"), PDFBool.True);
await Bun.write(OUT, await doc.save());
console.log(
  `${OUT}: ${boxes.length} fields; candidate ${it.metre}, ${it.fits}/${it.lines.length} fit`,
);
