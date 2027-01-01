// SPDX-License-Identifier: GPL-2.0-only
// What the site promises, in a real browser (#112): headless Chrome over the
// DevTools protocol, on the built site.
// - QR-10: typing a misra, checking a poem and opening every panel send no
//   request at all, from the page or any of its workers.
// - QR-08: with the network gone after the first visit, taqti, islah and a
//   metre's details work in a page opened again.
// - QR-11: axe finds nothing against WCAG 2.2 A and AA on any page or in any
//   open panel, in both languages and both themes, and a misra is written, a
//   word opened and closed with the keyboard alone.
// - QR-07: the site's engine worker gives the bytes the engine gives in Bun.
//   Node and the Worker's runtime: apps/worker/test/runtimes.test.ts.
import type { Cdp } from "@zihaf/data/cdp";
import type { Engine } from "@zihaf/engine";
import { LANG_KEY, THEME_KEY } from "../src/prefs.ts";
import { type Sent, until, type Watch } from "./csp.ts";
import type { Page } from "./run.ts";
import { axe, PARTS, show, typing } from "./ui.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Finding {
  readonly promise: "QR-07" | "QR-08" | "QR-10" | "QR-11";
  readonly what: string;
  readonly ok: boolean;
}
export type Report = (promise: Finding["promise"], what: string, ok: boolean) => void;

const SHER = ["دلِ ناداں تجھے ہوا کیا ہے", "آخر اس بہت درد کی دوا کیا ہے"] as const;
const LIVE = "/?mode=live";
/** An address with no page, for the page that says so. */
export const NO_PAGE = "/no-such-page";
const NAV = `performance.getEntriesByType("navigation")[0]`;

const click = (page: Page, selector: string): Promise<void> =>
  page.eval(`(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    if (!e) throw new Error("nothing to click: " + ${JSON.stringify(selector)});
    e.click();
  })()`);
const shown = (page: Page, selector: string, ms = 5_000): Promise<boolean> =>
  until(page, `!!document.querySelector(${JSON.stringify(selector)})`, ms);

const KEYS = { Tab: 9, Enter: 13, Escape: 27 } as const;
async function press(cdp: Cdp, page: Page, key: keyof typeof KEYS): Promise<void> {
  const base = { key, code: key, windowsVirtualKeyCode: KEYS[key] };
  const text = key === "Enter" ? { text: "\r" } : {};
  await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...base, ...text }, page.session);
  await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...base }, page.session);
}
/** Waits for what the checks after it need; the run stops, naming it, if it never comes. */
async function need(page: Page, what: string, expression: string, ms: number): Promise<void> {
  if (!(await until(page, expression, ms))) {
    const at = await page.eval<string>("document.readyState + ' ' + location.href").catch(String);
    throw new Error(`${what}: not within ${ms / 1_000} s (${at})`);
  }
}
const serviceWorker = (page: Page): Promise<void> =>
  need(page, "the service worker", "navigator.serviceWorker.ready.then(() => true)", 15_000);
/** Closes what is open over the page, layer by layer: a button's tip takes an Escape of its own. */
async function escape(cdp: Cdp, page: Page): Promise<void> {
  const open = `!!document.querySelector(".pop, .sheet, .picker, .report")`;
  for (let i = 0; i < 4 && (await page.eval<boolean>(open)); i++) {
    await press(cdp, page, "Escape");
    await sleep(400);
  }
  if (await page.eval<boolean>(open)) throw new Error("Escape does not close what is open");
}

/** The panels a reader can open over a scanned sher, by what opens each and what shows. */
interface Panel {
  readonly name: string;
  /** What is pressed, one after the other. */
  readonly open: readonly string[];
  readonly is: string;
}
const PANELS: readonly Panel[] = [
  { name: "a word", open: ["[data-seg]"], is: ".panel" },
  { name: "a misra's sign", open: [".misra:nth-child(2) .sign[data-report]"], is: ".about" },
  { name: "the list of metres", open: [".bahr-btn"], is: ".picker" },
  { name: "a metre's details", open: [".bahr .ib:last-child"], is: ".info .info-facts" },
];
/** It loads the bot check from Cloudflare when it opens, so it is no part of QR-10's test. */
const REPORT: Panel = {
  name: "the report form",
  open: ["[data-report]", ".report-btn"],
  is: ".report",
};

async function openPanel(page: Page, p: Panel): Promise<void> {
  for (const press of p.open) {
    if (!(await shown(page, press))) throw new Error(`${p.name}: no ${press}`);
    await click(page, press);
  }
  if (!(await shown(page, p.is))) throw new Error(`${p.name} did not open`);
}

/** Waits until nothing has been sent for a second, so what loads the site is over. */
async function quiet(requests: readonly Sent[]): Promise<void> {
  const deadline = Date.now() + 30_000;
  for (let n = -1; n !== requests.length;) {
    if (Date.now() > deadline)
      throw new Error(`the site is still loading: ${requests.at(-1)?.url ?? ""}`);
    n = requests.length;
    await sleep(1_000);
  }
}

/** QR-10. */
export async function sendsNothing(
  cdp: Cdp,
  w: Watch,
  base: string,
  report: Report,
): Promise<void> {
  const page = await w.open([SHER[0], ""]);
  await show(cdp, page, `${base}${LIVE}`, 1366, 1);
  await serviceWorker(page);
  await quiet(w.requests);
  const loading = w.requests.length;
  report(
    "QR-10",
    "the requests that load the site are seen",
    w.requests.some((r) => r.byWorker),
  );
  // It throws if the typed misra never got a result.
  await typing(cdp, page, 2, SHER[1], 40);
  for (const p of PANELS) {
    await openPanel(page, p);
    await escape(cdp, page);
  }
  await sleep(1_000);
  const sent = w.requests.slice(loading).map((r) => r.url);
  report(
    "QR-10",
    `writing a misra and opening each panel sends nothing${list(sent)}`,
    sent.length === 0,
  );

  await cdp.send("Page.navigate", { url: `${base}/?mode=check` }, page.session);
  await need(page, "the poem's field", `!!document.querySelector(".draft textarea")`, 15_000);
  await need(
    page,
    "the page's service worker",
    "navigator.serviceWorker.controller !== null",
    15_000,
  );
  await need(page, "the engine", `!!document.querySelector("${PARTS.ready}")`, 15_000);
  await quiet(w.requests);
  const before = w.requests.length;
  await page.eval(`document.querySelector(".draft textarea").focus()`);
  await cdp.send("Input.insertText", { text: SHER.join("\n") }, page.session);
  await click(page, ".draft [type=submit]");
  const done = await until(page, `document.querySelectorAll("${PARTS.done}").length === 2`, 10_000);
  await sleep(1_500);
  const more = w.requests.slice(before).map((r) => r.url);
  report("QR-10", `checking a poem sends nothing${list(more)}`, done && more.length === 0);
  await page.close();
}
const list = (urls: readonly string[]): string => (urls.length === 0 ? "" : `: ${urls.join(", ")}`);

/** QR-08. `cut` takes the network away for good, so this runs last on its server. */
export async function worksOffline(
  cdp: Cdp,
  w: Watch,
  base: string,
  cut: () => void,
  report: Report,
): Promise<void> {
  const page = await w.open(SHER);
  await show(cdp, page, `${base}${LIVE}`, 1366, SHER.length);
  await serviceWorker(page);
  await quiet(w.requests);
  cut();
  // Without this, a site that still answers would pass for one that is saved.
  report(
    "QR-08",
    "the network is gone",
    await page.eval<boolean>(
      `fetch("/version.json?gone", { cache: "no-store" }).then(() => false, () => true)`,
    ),
  );
  // It throws if either misra never gets a result.
  await show(cdp, page, `${base}${LIVE}`, 1366, SHER.length);
  report(
    "QR-08",
    "a page opened again scans both misras",
    await page.eval<boolean>(
      `document.querySelectorAll("${PARTS.done}").length === ${SHER.length}`,
    ),
  );
  report(
    "QR-08",
    "the misra that fits is shown to fit",
    await shown(page, ".misra:nth-child(1) .sign .st.fits"),
  );
  report(
    "QR-08",
    "the broken misra has its islah",
    await shown(page, ".misra:nth-child(2) .rack .bad"),
  );
  await click(page, ".bahr .ib:last-child");
  report("QR-08", "a metre's details open", await shown(page, ".info .info-facts"));
  await page.close();
}

/** QR-11: `paths` are the site's pages. */
export async function isAccessible(
  cdp: Cdp,
  w: Watch,
  base: string,
  paths: readonly string[],
  axeSource: string,
  report: Report,
): Promise<void> {
  const looks = (["ur", "en"] as const).flatMap((lang) =>
    (["light", "dark"] as const).map((theme) => ({ lang, theme })),
  );
  // The four looks at once: each is mostly waiting for the page to settle.
  await Promise.all(
    looks.map(async ({ lang, theme }) => {
      const page = await w.open(
        SHER,
        `try { localStorage.setItem("${LANG_KEY}", "${lang}"); localStorage.setItem("${THEME_KEY}", "${theme}"); } catch {}`,
      );
      const at = `${lang}, ${theme}`;
      const faults: string[] = [];
      const look = async (where: string) => {
        for (const f of await axe(page, axeSource)) faults.push(`${where}: ${f}`);
      };
      for (const width of [1366, 390]) {
        await show(cdp, page, `${base}${LIVE}`, width, SHER.length);
        await look(`the writing page at ${width} px`);
        for (const p of [...PANELS, REPORT]) {
          await openPanel(page, p);
          await sleep(500);
          await look(`${p.name} at ${width} px`);
          await escape(cdp, page);
        }
      }
      for (const path of paths) {
        await cdp.send("Page.navigate", { url: `${base}${path}` }, page.session);
        await sleep(100);
        await need(
          page,
          path,
          // The address asked for: the writing page takes `mode` out of its own.
          `document.readyState === "complete" && ${NAV}.name === "${base}${path}"`,
          10_000,
        );
        // The page for a missing address comes under that address, so a page
        // the build left out would be judged by it.
        const status = await page.eval<number>(`${NAV}.responseStatus`);
        if (status !== (path === NO_PAGE ? 404 : 200)) faults.push(`${path}: status ${status}`);
        await sleep(300);
        await look(path);
      }
      report(
        "QR-11",
        `axe finds nothing on ${paths.length + 2} pages and ${(PANELS.length + 1) * 2} panels (${at})${list(faults)}`,
        faults.length === 0,
      );
      await page.close();
    }),
  );

  // The keyboard alone: into the verse, a misra written, on to its word, in and out.
  const page = await w.open([""]);
  await show(cdp, page, `${base}${LIVE}`, 1366, 0);
  await page.eval(`document.activeElement?.blur()`);
  const tabTo = async (selector: string): Promise<boolean> => {
    for (let i = 0; i < 40; i++) {
      await press(cdp, page, "Tab");
      if (
        await page.eval<boolean>(`!!document.activeElement?.matches(${JSON.stringify(selector)})`)
      )
        return true;
    }
    return false;
  };
  report("QR-11", "Tab reaches the verse", await tabTo("textarea.line"));
  await cdp.send("Input.insertText", { text: SHER[0] }, page.session);
  await press(cdp, page, "Enter");
  report("QR-11", "Enter finishes the misra", await shown(page, PARTS.done));
  await page.eval(`document.querySelector("textarea.line").focus()`);
  report("QR-11", "Tab reaches a word of its taqti", await tabTo("[data-seg]"));
  const word = await page.eval<string>(`document.activeElement?.getAttribute("data-seg") ?? ""`);
  await press(cdp, page, "Enter");
  report(
    "QR-11",
    "Enter opens it, with the focus inside",
    await until(page, `!!document.activeElement?.closest(".pop, .sheet")`, 3_000),
  );
  await escape(cdp, page);
  report(
    "QR-11",
    "Escape closes it and gives the focus back",
    await until(
      page,
      `!document.querySelector(".panel") && document.activeElement?.getAttribute("data-seg") === ${JSON.stringify(word)}`,
      3_000,
    ),
  );
  await page.close();
}

/** QR-07: `engine` is Bun's, of the same artefacts, whose hashes are `artefacts`. */
export async function sameAsBun(
  cdp: Cdp,
  w: Watch,
  base: string,
  engine: Engine,
  artefacts: Readonly<Record<string, string>>,
  lines: readonly string[],
  report: Report,
): Promise<void> {
  const page = await w.open(SHER);
  await show(cdp, page, `${base}${LIVE}`, 1366, SHER.length);
  const focus = lines.flatMap((_, i) => (i % 10 === 0 ? [i] : []));
  // The site's own worker script, under the name the build gave it.
  const got = await page.eval<{
    artefacts: Record<string, string>;
    results: string[];
  }>(`(async () => {
    const script = performance.getEntriesByType("resource").find((r) => /\\/assets\\/worker-[^/]+\\.js$/.test(r.name))?.name;
    if (!script) throw new Error("the page loaded no engine worker");
    const worker = new Worker(script, { type: "module" });
    const next = (want) => new Promise((ok, fail) => {
      setTimeout(() => fail(new Error("the engine worker did not answer in 60 s")), 60_000);
      const hear = ({ data }) => {
        if (data.type === "error") fail(new Error(data.message));
        else if (want(data)) ok(data);
        else return;
        worker.removeEventListener("message", hear);
      };
      worker.addEventListener("message", hear);
    });
    worker.postMessage({ type: "init", base: location.origin + "/" });
    const { artefacts } = await next((m) => m.state === "ready");
    const lines = ${JSON.stringify(lines)};
    const results = [];
    const run = async (op, input) => {
      worker.postMessage({ type: "run", id: results.length, op, input });
      results.push(JSON.stringify((await next((m) => m.type === "result")).result));
    };
    await run("scanPoem", { lines });
    for (const i of ${JSON.stringify(focus)}) await run("islah", { lines: [lines[i]], focus: 0 });
    worker.terminate();
    return { artefacts, results };
  })()`);
  const known = Object.entries(artefacts).every(([k, v]) => got.artefacts[k] === v);
  report("QR-07", "the site has the data of this checkout", known);
  const here = [engine.scanPoem(lines), ...focus.map((i) => engine.islah([lines[i] ?? ""], 0))].map(
    (r) => JSON.stringify(r),
  );
  const differ = here.filter((r, i) => r !== got.results[i]).length;
  report(
    "QR-07",
    `${lines.length} lines and ${focus.length} islah results have the bytes Bun gives${differ === 0 ? "" : `: ${differ} differ`}`,
    differ === 0 && got.results.length === here.length,
  );
  await page.close();
}

/**
 * A page that breaks the promises that could be kept by a check that sees
 * nothing: it sends what is typed, from the page, a worker and a service
 * worker, and has a picture without words. The check must report all four.
 */
export const BROKEN = {
  "index.html": `<!doctype html><html lang="en"><head><title>x</title></head><body><main><textarea aria-label="x"></textarea><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></main><script>
const worker = new Worker("/worker.js");
navigator.serviceWorker.register("/sw.js");
document.querySelector("textarea").addEventListener("input", (e) => {
  navigator.sendBeacon("/beacon", e.target.value);
  worker.postMessage(e.target.value);
  navigator.serviceWorker.ready.then((r) => r.active.postMessage(e.target.value));
});
</script></body></html>`,
  "worker.js": `onmessage = (e) => fetch("/from-worker?" + encodeURIComponent(e.data));`,
  "sw.js": `onmessage = (e) => e.waitUntil(fetch("/from-service-worker?" + encodeURIComponent(e.data)));`,
} as const;

/** What the checks see on the broken page. */
export async function seenOnBroken(
  cdp: Cdp,
  w: Watch,
  base: string,
  axeSource: string,
): Promise<Readonly<Record<"page" | "worker" | "service worker" | "picture", boolean>>> {
  const page = await w.open([""]);
  await cdp.send("Page.navigate", { url: `${base}/` }, page.session);
  await serviceWorker(page);
  await sleep(500);
  const before = w.requests.length;
  await page.eval(`document.querySelector("textarea").focus()`);
  await cdp.send("Input.insertText", { text: "دل" }, page.session);
  await sleep(500);
  const sent = w.requests.slice(before);
  const faults = await axe(page, axeSource);
  await page.close();
  return {
    page: sent.some((r) => !r.byWorker && r.url.endsWith("/beacon")),
    worker: sent.some((r) => r.byWorker && r.url.includes("/from-worker")),
    "service worker": sent.some((r) => r.byWorker && r.url.includes("/from-service-worker")),
    picture: faults.some((f) => f.startsWith("image-alt")),
  };
}
