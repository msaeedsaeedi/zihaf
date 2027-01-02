// SPDX-License-Identifier: GPL-2.0-only
// The report form's Turnstile loader (FR-REP-01, WP-WEB-08), on a stand-in
// document: one script, from the one URL the site check allows.
import { describe, expect, test } from "bun:test";
import { externalLoads } from "../integrations/check-site.ts";
import {
  loadTurnstile,
  sitekeyFor,
  TEST_SITEKEY,
  TURNSTILE_SITEKEY,
  type TurnstileApi,
} from "../src/report/turnstile.ts";

interface FakeScript {
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  removed: boolean;
  remove(): void;
}

/** A document whose scripts load (or fail) when the test says. */
function fakeDocument() {
  const win: { turnstile?: TurnstileApi } = {};
  const scripts: FakeScript[] = [];
  const doc = {
    defaultView: win,
    createElement: () => {
      const s: FakeScript = {
        src: "",
        onload: null,
        onerror: null,
        removed: false,
        remove() {
          s.removed = true;
        },
      };
      return s;
    },
    head: { append: (s: FakeScript) => scripts.push(s) },
  };
  const api: TurnstileApi = { render: () => "w", reset: () => {}, remove: () => {} };
  return { doc: doc as unknown as Document, win, scripts, api };
}

describe("FR-REP-01: Turnstile is loaded only for the form", () => {
  test("one script, from the URL the site check allows, rendered explicitly", async () => {
    const f = fakeDocument();
    const a = loadTurnstile(f.doc);
    const b = loadTurnstile(f.doc);
    expect(f.scripts).toHaveLength(1);
    const src = f.scripts[0]?.src ?? "";
    expect(src).toBe("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");
    expect(externalLoads(`s.src = "${src}";`)).toEqual([]);
    f.win.turnstile = f.api;
    f.scripts[0]?.onload?.();
    expect(await a).toBe(f.api);
    expect(await b).toBe(f.api);
    // Once loaded, no second script.
    expect(await loadTurnstile(f.doc)).toBe(f.api);
    expect(f.scripts).toHaveLength(1);
  });

  test("a failed load is not remembered: the next opening tries again", async () => {
    const f = fakeDocument();
    const first = loadTurnstile(f.doc);
    f.scripts[0]?.onerror?.();
    await expect(first).rejects.toThrow("did not load");
    await first.catch(() => {});
    expect(f.scripts[0]?.removed).toBe(true);
    const second = loadTurnstile(f.doc);
    expect(f.scripts).toHaveLength(2);
    // A script that loads but defines nothing is a failure too.
    f.scripts[1]?.onload?.();
    await expect(second).rejects.toThrow("did not start");
    await second.catch(() => {});
  });

  test("the test key on this machine only; the site's key everywhere else", () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]"])
      expect(sitekeyFor(host)).toBe(TEST_SITEKEY);
    for (const host of [
      "zihaf.msaeedsaeedi.workers.dev",
      "pr-7-zihaf.msaeedsaeedi.workers.dev",
      "localhost.evil.test",
      "",
    ])
      expect(sitekeyFor(host)).toBe(TURNSTILE_SITEKEY);
  });
});
