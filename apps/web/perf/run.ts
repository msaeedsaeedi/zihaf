// SPDX-License-Identifier: GPL-2.0-only
// The browser measurements (WP-QA-04, §11 "Benchmarks"), in headless
// Chrome over the DevTools protocol:
// - BM-INT-02: first visit (fresh profile, empty caches) to the first line's
//   result on screen, over Fast 4G;
// - BM-INT-03: a repeat visit (warm caches, service worker) to the same;
// - BM-INT-01: on a 12-couplet ghazal, a keystroke to its line's new result.
// The page's main thread runs at a 4× CPU slowdown; Chrome does not slow
// workers through the protocol, so the engine itself runs at full speed. Times are taken inside
// the page: navigation start, or the input event's own time stamp, to the
// animation frame after the result for that text is in the DOM.
import type { Cdp } from "@zihaf/data/cdp";
import type { Link, Served } from "./serve.ts";

export const CPU_SLOWDOWN = 4;

/** Runs in every document before the page's scripts. */
const instrument = (draft: readonly string[]): string => `(() => {
  try { localStorage.setItem("zihaf.draft", ${JSON.stringify(JSON.stringify(draft))}); } catch {}
  const perf = (window.__perf = { firstResult: null, edits: [] });
  let pending = null;
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.classList.contains("line"))
      pending = { t: e.timeStamp, li: t.closest("li"), text: t.value };
  }, true);
  const frame = (fn) => requestAnimationFrame(() => fn(performance.now()));
  new MutationObserver(() => {
    if (perf.firstResult === null && document.querySelector(".result[data-input]")) {
      perf.firstResult = -1;
      frame((now) => (perf.firstResult = now));
    }
    if (pending) {
      const r = pending.li && pending.li.querySelector(".result[data-input]");
      if (r && r.getAttribute("data-input") === pending.text && !r.classList.contains("stale")) {
        const t0 = pending.t;
        pending = null;
        frame((now) => perf.edits.push(now - t0));
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true });
})();`;

/**
 * A page in its own browser context, its main thread slowed. Chrome refuses
 * the CPU slowdown on worker sessions (Emulation.setCPUThrottlingRate fails
 * there), so the engine worker and the service worker run at full speed.
 */
export interface Page {
  readonly session: string;
  eval<T>(expression: string): Promise<T>;
  close(): Promise<void>;
}

export async function openPage(cdp: Cdp, draft: readonly string[]): Promise<Page> {
  const { browserContextId } = (await cdp.send("Target.createBrowserContext", {
    disposeOnDetach: true,
  })) as { browserContextId: string };
  const { targetId } = (await cdp.send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  })) as { targetId: string };
  const { sessionId: session } = (await cdp.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  })) as { sessionId: string };
  await cdp.send("Page.enable", {}, session);
  await cdp.send("Runtime.enable", {}, session);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN }, session);
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: instrument(draft) }, session);
  return {
    session,
    eval: async <T>(expression: string): Promise<T> => {
      const r = (await cdp.send(
        "Runtime.evaluate",
        { expression, awaitPromise: true, returnByValue: true },
        session,
      )) as { result: { value: T }; exceptionDetails?: { text: string } };
      if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.text}`);
      return r.result.value;
    },
    close: async () => {
      await cdp.send("Target.disposeBrowserContext", { browserContextId });
    },
  };
}

/** Progress, on stderr: a run takes minutes. */
const progress = (m: string): void => void process.stderr.write(`perf: ${m}\n`);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls until `expression` is truthy in the page; its value. */
async function until<T>(
  page: Page,
  expression: string,
  timeoutMs: number,
  what: string,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    // Each poll has its own limit: an expression awaiting a promise that never
    // settles must not stall the run past its deadline.
    const v = await Promise.race([
      page.eval<T>(expression).catch(() => undefined),
      sleep(2_000).then(() => undefined),
    ]);
    if (v) return v;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

async function load(cdp: Cdp, page: Page, url: string | null): Promise<number> {
  // Clear the old document's time first, so a check that runs before the
  // new document commits cannot read it.
  if (url === null) {
    await page.eval("window.__perf && (window.__perf.firstResult = 0)");
    await cdp.send("Page.reload", { ignoreCache: false }, page.session);
  } else await cdp.send("Page.navigate", { url }, page.session);
  // Wait for the new document, then for its first result.
  await sleep(50);
  return until<number>(
    page,
    "window.__perf && window.__perf.firstResult > 0 && window.__perf.firstResult",
    120_000,
    "the first result",
  );
}

export interface VisitTimes {
  readonly first: number[];
  readonly repeat: number[];
}

/**
 * BM-INT-02 and BM-INT-03: `runs` fresh profiles, each visited once over
 * `link`, then reloaded `repeats` times once the service worker and the
 * artefact cache are filled.
 */
export async function visits(
  cdp: Cdp,
  served: Served,
  link: Link,
  line: string,
  runs: number,
  repeats: number,
): Promise<VisitTimes> {
  const first: number[] = [];
  const repeat: number[] = [];
  for (let i = 0; i < runs; i++) {
    const page = await openPage(cdp, [line]);
    served.shape(link);
    first.push(await load(cdp, page, `${served.url}/`));
    progress(`first visit ${i + 1}/${runs}: ${Math.round(first[first.length - 1] ?? 0)} ms`);
    // The repeat visit is warm: the shell is installed and the artefacts kept.
    await until(
      page,
      `navigator.serviceWorker.ready.then(async () => (await caches.keys()).some((k) => k.startsWith("zihaf-shell-")) && (await (await caches.open("zihaf-artefacts")).keys()).length >= 3)`,
      120_000,
      "the service worker and the artefact cache",
    );
    for (let j = 0; j < repeats; j++) repeat.push(await load(cdp, page, null));
    progress(
      `repeat visits ${i + 1}/${runs}: ${repeat.slice(-repeats).map(Math.round).join(", ")} ms`,
    );
    served.shape(null);
    await page.close();
  }
  return { first, repeat };
}

/**
 * BM-INT-01: `edits` keystrokes spread over the poem's lines, each a letter
 * typed at a line's end and then deleted, each timed to its own result.
 */
export async function keystrokes(
  cdp: Cdp,
  served: Served,
  poem: readonly string[],
  edits: number,
): Promise<number[]> {
  const page = await openPage(cdp, poem);
  await cdp.send("Page.navigate", { url: `${served.url}/` }, page.session);
  await until(
    page,
    `document.querySelectorAll(".lines .result[data-input]").length === ${poem.length}`,
    120_000,
    "every line's result",
  );
  const done = async (n: number) =>
    until(page, `window.__perf.edits.length >= ${n}`, 10_000, `keystroke ${n}`);
  for (let i = 0; i < edits; i++) {
    // A letter typed, then deleted, on the same line; the next pair elsewhere.
    const line = (Math.floor(i / 2) * 7) % poem.length;
    await page.eval(
      `(() => { const el = document.querySelectorAll("input.line")[${line}]; el.focus(); el.setSelectionRange(el.value.length, el.value.length); return true; })()`,
    );
    if (i % 2 === 0) await cdp.send("Input.insertText", { text: "ا" }, page.session);
    else
      for (const type of ["rawKeyDown", "keyUp"])
        await cdp.send(
          "Input.dispatchKeyEvent",
          {
            type,
            key: "Backspace",
            code: "Backspace",
            windowsVirtualKeyCode: 8,
            commands: type === "rawKeyDown" ? ["deleteBackward"] : [],
          },
          page.session,
        );
    await done(i + 1);
    if ((i + 1) % 10 === 0) progress(`keystrokes ${i + 1}/${edits}`);
  }
  const times = await page.eval<number[]>("window.__perf.edits");
  await page.close();
  return times;
}
