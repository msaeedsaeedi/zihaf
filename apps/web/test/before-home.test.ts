// SPDX-License-Identifier: GPL-2.0-only
import { expect, test } from "bun:test";
import { runInNewContext } from "node:vm";
import { BEFORE_HOME, OPEN_KEY } from "../src/prefs.ts";

/** Whether the script hides the start screen, for an address and what the tab has kept. */
function hides(search: string, kept: string | null = null): boolean {
  const dataset: { begun?: string } = {};
  runInNewContext(BEFORE_HOME, {
    sessionStorage: { getItem: (key: string) => (key === OPEN_KEY ? kept : null) },
    location: { search },
    document: { documentElement: { dataset } },
  });
  return dataset.begun !== undefined;
}

test("the start screen is hidden before it is drawn only where the page opens on the poem", () => {
  expect(hides("")).toBe(false);
  expect(hides("?mode=live")).toBe(true);
  expect(hides("?a=1&mode=taqti")).toBe(true);
  expect(hides("", "live")).toBe(true);
  // The link of the metre pages, which are gone (ADR-045), opens nothing.
  expect(hides("?metre=ramal-musamman-mahzuf")).toBe(false);
});
