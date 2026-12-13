// SPDX-License-Identifier: GPL-2.0-only
// A one-page sample review sheet (WP-QA-06, ADR-029): to see how a sheet
// reads and fills in Acrobat, Chrome, on a phone and on paper before the
// batches are built. The page is laid out in HTML with the project's own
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

/** Each foot's weights, from data/catalogue/feet.tsv: printed beside its name, so no order flips. */
const FOOT: Record<string, string> = { فاعلاتن: "=-==", فاعلن: "=-=" };

/** Urdu (Extended Arabic-Indic) digits for numbers in Urdu text. */
const ur = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d)));

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

function html(it: Awaited<ReturnType<typeof item>>): string {
  const couplets: string[] = [];
  for (let i = 0; i < it.lines.length; i += 2)
    couplets.push(
      `<div class="sher"><p>${esc(it.lines[i] ?? "")}</p><p>${esc(it.lines[i + 1] ?? "")}</p></div>`,
    );
  // The candidate's name and feet as the catalogue gives them (data/catalogue).
  const name = it.metre === "ramal-musamman-mahzuf" ? "رمل مثمن محذوف" : it.metre;
  const feet = ["فاعلاتن", "فاعلاتن", "فاعلاتن", "فاعلن"];
  const font = (f: string) => `url("file://${join(FONTS, f)}")`;
  // TrueType for Latin: Chrome embeds CFF (.otf) fonts as Type 3, which some viewers draw roughly.
  const sans = (f: string) => `url("file:///usr/share/fonts/truetype/liberation/${f}")`;
  return `<!doctype html>
<html lang="ur" dir="rtl"><head><meta charset="utf-8"><style>
@font-face { font-family: Nastaliq; src: ${font("NotoNastaliqUrdu-400.ttf")}; }
@font-face { font-family: Nastaliq; font-weight: 700; src: ${font("NotoNastaliqUrdu-700.ttf")}; }
@font-face { font-family: Naskh; src: ${font("NotoNaskhArabic-400.ttf")}; }
@font-face { font-family: Naskh; font-weight: 700; src: ${font("NotoNaskhArabic-700.ttf")}; }
@font-face { font-family: Sans; src: ${sans("LiberationSans-Regular.ttf")}; }
@font-face { font-family: Sans; font-weight: 700; src: ${sans("LiberationSans-Bold.ttf")}; }
@font-face { font-family: Mono; src: ${font("JetBrainsMono-Regular.ttf")}; }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { width: 210mm; height: 297mm; padding: 13mm 15mm 11mm; font-family: Naskh, Sans; font-size: 10.5pt;
  color: #1d1c1a; line-height: 1.55; display: flex; flex-direction: column; }
.en { font-family: Sans; direction: ltr; text-align: left; color: #5e5a53; font-size: 8.5pt; line-height: 1.4; }
header { display: flex; justify-content: space-between; align-items: flex-end;
  border-bottom: 1.5pt solid #1d1c1a; padding-bottom: 2mm; margin-bottom: 3mm; }
header h1 { font-family: Nastaliq; font-weight: 700; font-size: 17pt; margin: 0; line-height: 2; }
header .meta { text-align: left; }
.who { display: flex; gap: 6mm; margin: 0 0 3mm; }
.who label { display: flex; align-items: center; gap: 2mm; }
.blank { display: inline-block; border-bottom: 0.8pt solid #1d1c1a; height: 7mm; }
h2 { font-size: 11pt; font-weight: 700; margin: 3mm 0 1mm; }
p { margin: 0 0 1.5mm; }
ol.ways { margin: 0 0 2mm; padding-inline-start: 6mm; }
ol.ways li { margin-bottom: 0.8mm; }
.code { font-family: Mono; font-weight: 400; direction: ltr; unicode-bidi: isolate; font-size: 9pt; }
.item { border: 1pt solid #1d1c1a; border-radius: 2mm; padding: 3mm 4mm; margin-top: 2mm; break-inside: avoid; }
.item .head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 1mm; }
.item .head b { font-size: 12pt; }
.poem { margin: 1mm 0 2mm; }
/* A couplet per row: the first line on the right, the second on the left. */
.sher { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10mm; }
.sher p { font-family: Nastaliq; font-size: 11.5pt; line-height: 2.05; margin: 0; }
.cand { background: #f1efe9; border-radius: 1.5mm; padding: 2mm 3mm; margin-bottom: 2.5mm; }
.cand .name { font-weight: 700; }
.pattern { font-family: Mono; font-weight: 400; direction: ltr; unicode-bidi: isolate; letter-spacing: 0.5pt; }
.answer { display: flex; flex-wrap: wrap; align-items: center; gap: 2mm 6mm; margin-bottom: 2mm; }
.opt { display: inline-flex; align-items: center; gap: 1.5mm; }
.box { display: inline-block; width: 5mm; height: 5mm; border: 1pt solid #1d1c1a; border-radius: 50%; }
.line { display: inline-block; border-bottom: 0.8pt solid #1d1c1a; height: 7mm; width: 62mm; }
.note { border: 0.8pt solid #1d1c1a; border-radius: 1mm; height: 17mm; width: 100%; }
footer { margin-top: auto; border-top: 0.6pt solid #b9b4aa; padding-top: 1.5mm; display: flex; justify-content: space-between; }
</style></head><body>
<header>
  <div><h1>زحاف · عروضی جائزہ</h1><div class="en">Zihaf · prosody review · sample sheet</div></div>
  <div class="meta en">Batch <span class="code">S-0</span> (sample)<br>13 December 2026</div>
</header>

<div class="who">
  <label>نام: <span class="blank" style="width:58mm" data-field="reviewer.name" data-kind="text"></span></label>
  <label>تاریخ: <span class="blank" style="width:32mm" data-field="reviewer.date" data-kind="text"></span></label>
</div>

<p>محترم، زحاف اردو شاعری کی تقطیع کا ایک منصوبہ ہے: یہ پروگرام مصرعے کے ہر لفظ کا وزن نکال کر بحر پہچانتا ہے۔ اس کے نتائج تبھی معتبر ہیں جب کوئی ماہرِ عروض انھیں جانچے۔ ہر سوال کے ساتھ پروگرام کا اندازہ لکھا ہے؛ آپ اسے درست کہیں، درست جواب لکھیں، یا «یقین نہیں» چنیں۔ آپ کی تصدیق کے بغیر کوئی اندازہ ڈیٹا میں شامل نہیں ہوگا۔</p>
<p class="en">Zihaf scans Urdu verse: it weighs every word of a line and names the metre. Its answers can be trusted only once a prosodist has checked them. Each item shows the program's guess: confirm it, write the right answer, or mark it unsure. No guess becomes data without your confirmation.</p>

<h2>جواب دینے کے تین طریقے <span class="en" style="display:inline">· three ways to answer</span></h2>
<ol class="ways">
  <li><b>اسکرین پر:</b> خانوں پر نشان لگائیں اور لکھیں، فائل محفوظ کریں اور واپس بھیج دیں (Adobe Acrobat Reader بہتر رہے گا)۔</li>
  <li><b>کاغذ پر:</b> پرنٹ کر کے قلم سے بھریں، اور صفحے کی تصویر یا اسکین بھیج دیں۔</li>
  <li><b>پیغام میں:</b> ای میل یا واٹس ایپ پر سوال کا کوڈ اور جواب لکھ دیں، مثلاً <span class="code">G-001</span> درست، یا <span class="code">G-001</span> بحر: ہزج مثمن سالم۔</li>
</ol>

<div class="item">
  <div class="head"><b>غالب، غزل <span class="code">G-001</span></b><span class="en">Ghalib, development set (<span class="code">${esc(it.poem)}</span>)</span></div>
  <div class="poem">${couplets.join("")}</div>
  <div class="cand">
    <div>پروگرام کا اندازہ: <span class="name">${esc(name)}</span> — ${feet
      .map((f) => `${f} <span class="pattern">${FOOT[f] ?? ""}</span>`)
      .join("، ")}</div>
    <div>${ur(it.lines.length)} میں سے ${ur(it.fits)} مصرعے اس بحر میں پورے اترے؛ ${ur(it.unchecked)} جانچے نہیں جا سکے، کیونکہ ان کا کوئی لفظ پروگرام کی لغت میں نہیں۔ قاعدہ: اضافت <span class="code">R-CRW-010</span> (پیکرِ تصویر)۔</div>
  </div>
  <p><b>کیا اس غزل کی بحر یہی ہے؟</b></p>
  <div class="answer">
    <span class="opt"><span class="box" data-field="G-001.answer" data-kind="radio" data-value="confirm"></span>درست</span>
    <span class="opt"><span class="box" data-field="G-001.answer" data-kind="radio" data-value="correct"></span>نہیں، درست بحر: <span class="line" data-field="G-001.metre" data-kind="text"></span></span>
    <span class="opt"><span class="box" data-field="G-001.answer" data-kind="radio" data-value="unsure"></span>یقین نہیں</span>
  </div>
  <p>نوٹ (اختیاری):</p>
  <div class="note" data-field="G-001.note" data-kind="multiline"></div>
</div>

<footer class="en">
  <span>Return by email or WhatsApp: the filled file, a photo of the page, or a message with the item code.</span>
  <span>Page 1 of 1</span>
</footer>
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
const sheet = doc.getPage(0);
const { height } = sheet.getSize();
const form = doc.getForm();
const rect = (b: Box, pad = 0) => ({
  x: (b.x + pad) * PX_TO_PT,
  y: height - (b.y + b.height - pad) * PX_TO_PT,
  width: (b.width - 2 * pad) * PX_TO_PT,
  height: (b.height - 2 * pad) * PX_TO_PT,
});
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
    group.addOptionToPage(b.value ?? "", sheet, {
      ...rect({ ...b, x: c.x - side / 2, y: c.y - side / 2, width: side, height: side }),
      borderWidth: 0,
      textColor: rgb(0.11, 0.11, 0.1),
    });
  } else {
    const f = form.createTextField(b.field);
    if (b.kind === "multiline") f.enableMultiline();
    f.addToPage(sheet, { ...rect(b, 1), borderWidth: 0 });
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
