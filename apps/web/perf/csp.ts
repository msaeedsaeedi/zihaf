// SPDX-License-Identifier: GPL-2.0-only
// The Content-Security-Policy in a real browser (WP-OPS-07, §10): headless
// Chrome over the DevTools protocol loads the built site and does what needs
// something the policy could refuse: the language script before the first
// paint, the engine worker and its data, the service worker, the phone's
// sheet with its scroll lock, the toasts' styles, and the report form with
// Turnstile. Every response from the site must carry the policy the build
// wrote; anything the browser refuses or reports under it, in the page or
// in a worker, is a problem.
import type { Cdp } from "@zihaf/data/cdp";
import { openPage, type Page } from "./run.ts";
import { show } from "./ui.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Sent {
  readonly url: string;
  /** Sent by a worker or the service worker, not the page. */
  readonly byWorker: boolean;
}

/** Watches pages, their workers and service workers for what breaks the policy. */
export interface Watch {
  readonly problems: string[];
  /** Responses from the site that were seen, with or without the policy. */
  readonly responses: number;
  /** Of them, the ones a worker or the service worker asked for. */
  readonly fromWorkers: number;
  /** Every request seen, whoever sent it and wherever to, in order (QR-10); not `data:` and `blob:`, which leave nowhere. */
  readonly requests: readonly Sent[];
  open(draft: readonly string[], before?: string): Promise<Page>;
}

export async function watch(cdp: Cdp, base: string, policy: string): Promise<Watch> {
  const problems: string[] = [];
  const watched = new Set<string>();
  let responses = 0;
  let fromWorkers = 0;
  const workers = new Set<string>();
  const requests: Sent[] = [];
  const note = (p: string) => {
    if (!problems.includes(p)) problems.push(p);
  };
  const follow = async (session: string): Promise<void> => {
    watched.add(session);
    await Promise.all(
      ["Log.enable", "Network.enable"].map((m) => cdp.send(m, {}, session).catch(() => {})),
    );
  };

  cdp.on("Network.requestWillBeSent", (p, session) => {
    if (!session || !watched.has(session)) return;
    const r = p["request"] as { url: string };
    if (!/^(data|blob):/.test(r.url)) requests.push({ url: r.url, byWorker: workers.has(session) });
  });
  cdp.on("Network.webSocketCreated", (p, session) => {
    if (!session || !watched.has(session)) return;
    requests.push({ url: p["url"] as string, byWorker: workers.has(session) });
  });
  cdp.on("Network.responseReceived", (p, session) => {
    if (!session || !watched.has(session)) return;
    const r = p["response"] as { url: string; status: number; headers: Record<string, string> };
    if (!r.url.startsWith(`${base}/`)) return;
    responses++;
    if (workers.has(session)) fromWorkers++;
    const path = new URL(r.url).pathname;
    const sent = Object.entries(r.headers).find(
      ([k]) => k.toLowerCase() === "content-security-policy",
    )?.[1];
    if (sent === undefined) note(`${path} (${r.status}): sent no Content-Security-Policy`);
    else if (sent !== policy) note(`${path} (${r.status}): sent another policy: ${sent}`);
  });
  cdp.on("Log.entryAdded", (p, session) => {
    if (!session || !watched.has(session)) return;
    const e = p["entry"] as { source: string; level: string; text: string; url?: string };
    if (e.source === "security" || /Content.Security.Policy/i.test(e.text))
      note(`refused: ${e.text.slice(0, 300)}`);
  });
  // Dedicated workers attach under their page; service workers on their own.
  cdp.on("Target.attachedToTarget", (p, session) => {
    const child = p["sessionId"] as string;
    const type = (p["targetInfo"] as { type: string }).type;
    if (!(session && watched.has(session)) && type !== "service_worker") return;
    workers.add(child);
    // A worker waits until it is followed, so its first request is seen. The
    // session takes commands in order: the domains are on before it runs, and
    // a paused worker may not answer them until then, so nothing is awaited.
    void follow(child);
    if (p["waitingForDebugger"])
      void cdp.send("Runtime.runIfWaitingForDebugger", {}, child).catch(() => {});
  });
  cdp.on("Target.targetCreated", (p) => {
    const info = p["targetInfo"] as { type: string; targetId: string; url: string };
    if (info.type === "service_worker" && info.url.startsWith(`${base}/`))
      void cdp.send("Target.attachToTarget", { targetId: info.targetId, flatten: true });
  });
  await cdp.send("Target.setDiscoverTargets", { discover: true });

  return {
    problems,
    requests,
    get responses() {
      return responses;
    },
    get fromWorkers() {
      return fromWorkers;
    },
    async open(draft, before) {
      const page = await openPage(cdp, draft);
      await follow(page.session);
      await cdp.send(
        "Target.setAutoAttach",
        { autoAttach: true, waitForDebuggerOnStart: true, flatten: true },
        page.session,
      );
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }, page.session);
      if (before)
        await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: before }, page.session);
      return page;
    },
  };
}

/** Polls `expression` in the page until it is true; false after `ms`. */
export async function until(page: Page, expression: string, ms: number): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    // Each poll has its own limit, so a promise that never settles cannot stall the run.
    const v = await Promise.race([page.eval<boolean>(expression).catch(() => false), sleep(2_000)]);
    if (v === true) return true;
    await sleep(100);
  }
  return false;
}

const SHER = ["دلِ ناداں تجھے ہوا کیا ہے", "آخر اس درد کی دوا کیا ہے"] as const;

/** A step that must work under the policy, and what it showed. */
export interface Step {
  readonly name: string;
  readonly ok: boolean;
}

/** Does on the site everything the policy could get in the way of. */
export async function exercise(cdp: Cdp, w: Watch, base: string): Promise<Step[]> {
  const steps: Step[] = [];
  const step = (name: string, ok: boolean) => {
    process.stderr.write(`csp: ${ok ? "ok" : "FAIL"} ${name}\n`);
    steps.push({ name, ok });
  };

  // The writing page: the engine worker loads its data and scans; the toasts'
  // CSS is adopted; the report form loads Turnstile and draws its widget.
  const wide = await w.open(SHER);
  await show(cdp, wide, `${base}/?mode=live`, 1366, SHER.length);
  step("the engine worker scans both misras, and its requests are watched", w.fromWorkers > 0);
  step(
    "the toasts' styles are in place",
    await wide.eval<boolean>(
      `document.adoptedStyleSheets.some((s) => [...s.cssRules].some((r) => r.cssText.includes("data-sonner-toaster")))`,
    ),
  );
  await wide.eval(`document.querySelector("[data-report]").click()`);
  await until(wide, `!!document.querySelector(".report-btn")`, 5_000);
  await wide.eval(`document.querySelector(".report-btn").click()`);
  step(
    "the report form draws the Turnstile widget",
    await until(
      wide,
      `typeof turnstile === "object" && !!document.querySelector('.report [name="cf-turnstile-response"]')`,
      20_000,
    ),
  );
  // The service worker installs, and the page it serves runs as well.
  step(
    "the service worker installs",
    await until(wide, `navigator.serviceWorker.ready.then(() => true)`, 15_000),
  );
  await cdp.send("Page.reload", {}, wide.session);
  step(
    "the service worker serves the page again",
    await until(
      wide,
      `navigator.serviceWorker.controller !== null && !!document.querySelector(".bahr-btn:enabled")`,
      15_000,
    ),
  );
  await wide.close();

  // A phone: a word's panel is a sheet from below, and the page under it
  // stops scrolling (react-remove-scroll-bar, adopted).
  const phone = await w.open(SHER);
  await show(cdp, phone, `${base}/?mode=live`, 390, SHER.length);
  await phone.eval(`document.querySelector("[data-seg]").click()`);
  step(
    "a phone's sheet opens and holds the page still",
    await until(
      phone,
      `!!document.querySelector(".sheet") && getComputedStyle(document.body).overflow === "hidden"`,
      5_000,
    ),
  );
  await phone.eval(
    `document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
  );
  step(
    "closed, it lets the page scroll again",
    await until(
      phone,
      `!document.querySelector(".sheet[data-state=open]") && getComputedStyle(document.body).overflow !== "hidden"`,
      5_000,
    ),
  );
  await phone.close();

  // English and night, chosen before: the inline script sets both before
  // the first paint, and the page reads them from there.
  const english = await w.open(
    [""],
    `try { localStorage.setItem("zihaf.lang", "en"); localStorage.setItem("zihaf.theme", "dark"); } catch {}`,
  );
  await cdp.send("Page.navigate", { url: `${base}/` }, english.session);
  step(
    "the inline script sets English and night before the first paint",
    await until(
      english,
      `document.documentElement.lang === "en" && document.documentElement.dir === "ltr" && document.documentElement.dataset.theme === "dark"`,
      5_000,
    ),
  );
  await english.close();

  // A page that is not there gets the 404 page, under the same policy.
  const missing = await w.open([""]);
  await cdp.send("Page.navigate", { url: `${base}/no-such-page` }, missing.session);
  step("the 404 page loads", await until(missing, `!!document.querySelector("#main")`, 5_000));
  await sleep(500);
  await missing.close();
  return steps;
}

/**
 * A site that breaks the policy both ways: its page runs an inline script
 * the policy does not name, and another page is sent no policy. The check
 * must report both, or it cannot fail.
 */
export const BROKEN = {
  policy: "default-src 'self'",
  files: {
    _headers: "/\n  Content-Security-Policy: default-src 'self'\n",
    "index.html": `<!doctype html><html><head><script>document.title = "ran"</script></head><body><main id="main">x</main></body></html>`,
    "bare.html": `<!doctype html><html><head></head><body><main id="main">x</main></body></html>`,
  },
} as const;

/** Opens each of the broken site's pages; what the check reports. */
export async function exerciseBroken(w: Watch, cdp: Cdp, base: string): Promise<void> {
  for (const path of ["/", "/bare.html"]) {
    const page = await w.open([""]);
    await cdp.send("Page.navigate", { url: `${base}${path}` }, page.session);
    await until(page, `!!document.querySelector("#main")`, 5_000);
    await sleep(300);
    await page.close();
  }
}
