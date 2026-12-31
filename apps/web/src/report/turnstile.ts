// SPDX-License-Identifier: GPL-2.0-only
// The report form's bot check (FR-REP-01): the Turnstile widget's public site
// key, the action the Worker requires (apps/worker/src/turnstile.ts), and a
// loader for Cloudflare's script. The secret is never here: it is the
// Worker's secret TURNSTILE_SECRET. The script is the one thing the site
// loads from another origin (§10), only when the report form opens, and the
// site check allows exactly this URL (integrations/check-site.ts).
export const TURNSTILE_SITEKEY = "0x4AAAAAAGtbJDDf66MiLCXS";
/** Cloudflare's always-passing test key, for a site on this machine (`wrangler dev`). */
export const TEST_SITEKEY = "1x00000000000000000000AA";
export const REPORT_ACTION = "report";
export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The production key does not cover local hosts; there the test key stands in. */
export const sitekeyFor = (hostname: string): string =>
  LOCAL.has(hostname) ? TEST_SITEKEY : TURNSTILE_SITEKEY;

export interface TurnstileOptions {
  readonly sitekey: string;
  readonly action: string;
  readonly size: "normal" | "compact";
  readonly callback: (token: string) => void;
  readonly "expired-callback": () => void;
  readonly "error-callback": () => void;
}

/** The part of Turnstile's explicit-render API the form uses. */
export interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string | undefined;
  reset(widget: string): void;
  remove(widget: string): void;
}

const loading = new WeakMap<Document, Promise<TurnstileApi>>();

/**
 * Adds Cloudflare's script once, rendered explicitly so nothing runs until
 * the form asks. A failed load is forgotten, so opening the form again retries.
 */
export function loadTurnstile(doc: Document = document): Promise<TurnstileApi> {
  const win = doc.defaultView as (Window & { turnstile?: TurnstileApi }) | null;
  if (win?.turnstile) return Promise.resolve(win.turnstile);
  const pending = loading.get(doc);
  if (pending) return pending;
  const load = new Promise<TurnstileApi>((resolve, reject) => {
    const s = doc.createElement("script");
    s.src = `${TURNSTILE_SCRIPT}?render=explicit`;
    s.onload = () => {
      if (win?.turnstile) resolve(win.turnstile);
      else reject(new Error("Turnstile did not start"));
    };
    s.onerror = () => {
      s.remove();
      reject(new Error("Turnstile did not load"));
    };
    doc.head.append(s);
  }).catch((e: unknown) => {
    loading.delete(doc);
    throw e;
  });
  loading.set(doc, load);
  return load;
}
