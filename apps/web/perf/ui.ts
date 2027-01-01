// SPDX-License-Identifier: GPL-2.0-only
// The measures of the writing view (#142), in headless Chrome: how often a
// line's result changes while it is typed, where the verse starts, how many
// tab stops come before it, target sizes, verse that needs two rows, layout
// shift (#189) and axe. The names of the page's parts are in PARTS, so the
// same measures run on a redesigned page.
import type { Cdp } from "@zihaf/data/cdp";
import { LEAST_VERSE } from "../src/taqti/verse-size.ts";
import type { Page } from "./run.ts";

export const PARTS = {
  field: ".misra .line",
  result: ".misra:nth-child(LINE) .verdict",
  done: ".misra [data-result]",
  /** There once the engine has loaded: until then no bahr can be chosen. */
  ready: ".bahr-btn:enabled",
} as const;

/** What a line's result said, and when. */
export interface Seen {
  readonly at: number;
  readonly text: string;
}

/**
 * How often what is on screen changed: the first state is where it starts, not
 * a change, and going empty counts, since it is seen too.
 */
export function changes(seen: readonly Seen[]): number {
  let n = 0;
  for (const [i, s] of seen.entries()) if (i > 0 && s.text !== seen[i - 1]?.text) n++;
  return n;
}

/**
 * The changes while typing and after the pause. A watch that never saw a
 * result was looking in the wrong place, and is an error, not "no changes".
 */
export function counted(
  during: readonly Seen[],
  all: readonly Seen[],
): { readonly whileTyping: number; readonly afterPause: number } {
  if (all.every((s) => s.text === "")) throw new Error("the typed line never showed a result");
  const whileTyping = changes(during);
  return { whileTyping, afterPause: changes(all) - whileTyping };
}

export interface Box {
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

/** Controls smaller than `least` CSS pixels on either side (WCAG 2.5.8 takes 24). */
export const smaller = (boxes: readonly Box[], least: number): Box[] =>
  boxes.filter((b) => b.width < least || b.height < least);

export interface Measures {
  readonly fieldTop: number | null;
  readonly stopsBefore: number | null;
  readonly boxes: readonly Box[];
  /** Content wider than the page, in CSS pixels (WCAG 1.4.10). */
  readonly overflow: number;
  readonly live: number;
}

const MEASURE = `(() => {
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  };
  const all = [...document.querySelectorAll("a[href],button,input,select,textarea,summary,[contenteditable]")].filter(seen);
  const field = document.querySelector(${JSON.stringify(PARTS.field)});
  const stops = all.filter((e) => e.tabIndex >= 0 && !e.disabled);
  return {
    fieldTop: field ? Math.round((field.closest(".line-box") ?? field).getBoundingClientRect().top + scrollY) : null,
    stopsBefore: field ? stops.indexOf(field) : null,
    boxes: all.filter((e) => !e.matches(".skip")).map((e) => {
      const r = e.getBoundingClientRect();
      return { name: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 30), width: Math.round(r.width), height: Math.round(r.height) };
    }),
    overflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    live: document.querySelectorAll("[aria-live],[role=status],[role=alert]").length,
  };
})()`;

export const measure = (page: Page): Promise<Measures> => page.eval<Measures>(MEASURE);

/**
 * The words whose letters the first misra's field cuts off (#320). A field
 * shows nothing past its own edge, and Nastaliq reaches far above and below
 * its line, so each word's ink is held against the room around the baseline.
 */
export const cutWords = (page: Page, words: readonly string[]): Promise<string[]> =>
  page.eval<string[]>(`(async () => {
    const field = document.querySelector(${JSON.stringify(PARTS.field)});
    const css = getComputedStyle(field);
    await document.fonts.load(css.fontSize + " Nastaliq", "دم");
    const pen = document.createElement("canvas").getContext("2d");
    pen.font = css.fontSize + " Nastaliq";
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("دم");
    const line = parseFloat(css.lineHeight);
    const above = parseFloat(css.paddingTop) + (line - up - down) / 2 + up;
    const below = field.clientHeight - above;
    // Rows in one field do not cut each other, so one row's room is every
    // field's; but it can only be read where there is one row.
    if (below > line) throw new Error("cutWords: the field has more than one row");
    return ${JSON.stringify(words)}.filter((w) => {
      const ink = pen.measureText(w);
      return ink.actualBoundingBoxAscent > above || ink.actualBoundingBoxDescent > below;
    });
  })()`);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Opens `url` at a width, and waits for the engine and for `lines` results. */
export async function show(
  cdp: Cdp,
  page: Page,
  url: string,
  width: number,
  lines: number,
): Promise<void> {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }, page.session);
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    { width, height: width < 600 ? 844 : 768, deviceScaleFactor: 1, mobile: width < 600 },
    page.session,
  );
  await cdp.send("Page.navigate", { url }, page.session);
  const deadline = Date.now() + 30_000;
  await sleep(200);
  while (
    (await page
      .eval<number>(
        `document.querySelector(${JSON.stringify(PARTS.ready)}) ? document.querySelectorAll(${JSON.stringify(PARTS.done)}).length : -1`,
      )
      .catch(() => -1)) < lines
  ) {
    if (Date.now() > deadline) throw new Error(`${url}: no result for ${lines} lines`);
    await sleep(50);
  }
  // Diagnoses come after the writer's pause of a second.
  await sleep(1_800);
}

export interface Typed {
  readonly keys: number;
  readonly whileTyping: number;
  readonly afterPause: number;
  readonly shift: number;
}

/** Types `text` into line `line` (from 1), a key each `gap` ms, and watches that line's result. */
export async function typing(
  cdp: Cdp,
  page: Page,
  line: number,
  text: string,
  gap = 180,
): Promise<Typed> {
  const result = JSON.stringify(PARTS.result.replace("LINE", String(line)));
  await page.eval(`(() => {
    const seen = (window.__seen = []);
    window.__shift = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__shift += e.value; }).observe({ type: "layout-shift" });
    const look = () => {
      const e = document.querySelector(${result});
      const text = e && e.hasAttribute("data-result") ? e.innerText : "";
      if (seen.at(-1)?.text !== text) seen.push({ at: performance.now(), text });
      requestAnimationFrame(look);
    };
    look();
    document.querySelectorAll(${JSON.stringify(PARTS.field)})[${line - 1}].focus();
  })()`);
  for (const ch of text) {
    await cdp.send("Input.insertText", { text: ch }, page.session);
    await sleep(gap);
  }
  const during = await page.eval<Seen[]>("window.__seen");
  await sleep(2_000);
  const all = await page.eval<Seen[]>("window.__seen");
  return {
    keys: Array.from(text).length,
    ...counted(during, all),
    shift: await page.eval<number>("window.__shift"),
  };
}

/**
 * How many of `lines` need a second row even in the smallest verse. The field
 * grows to hold it, so nothing is hidden, but it is no longer one line.
 */
export const secondRow = (page: Page, lines: readonly string[]): Promise<number> =>
  page.eval<number>(`(async () => {
    const f = document.querySelector(${JSON.stringify(PARTS.field)});
    // An input hides what does not fit: that would need its own measure.
    if (!(f instanceof HTMLTextAreaElement)) throw new Error("secondRow: the field is not a textarea");
    const s = getComputedStyle(f);
    const c = document.createElement("canvas").getContext("2d");
    c.font = "${LEAST_VERSE}px " + s.fontFamily;
    await document.fonts.load(c.font, "ا");
    const room = f.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    return ${JSON.stringify(lines)}.filter((l) => c.measureText(l).width > room).length;
  })()`);

/** axe's violations of WCAG 2.2 A and AA, as "rule (impact) × places". */
export async function axe(page: Page, source: string): Promise<string[]> {
  await page.eval(`${source};0`);
  return page.eval<string[]>(
    `axe.run(document, { runOnly: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] }).then((r) => r.violations.map((v) => v.id + " (" + v.impact + ") × " + v.nodes.length))`,
  );
}
