// SPDX-License-Identifier: GPL-2.0-only
// The commit on the what's new page (WP-OPS-03). It is read from
// version.json when the page is opened, not written into the page: every page
// is part of the service worker's version (integrations/service-worker.ts),
// so a commit in one would announce each deploy as an update. Without the
// script or the network, the sentence stays hidden.

/** Names the commit `manifest` gives in `link`, and shows the `sentence` around it. */
export async function showBuilt(
  sentence: Pick<HTMLElement, "hidden">,
  link: Pick<HTMLAnchorElement, "textContent" | "href">,
  manifest: () => Promise<unknown>,
): Promise<void> {
  const m = await manifest().catch(() => null);
  const commit = typeof m === "object" && m !== null && "commit" in m ? m.commit : null;
  if (typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) return;
  link.textContent = commit.slice(0, 7);
  link.href = `https://github.com/msaeedsaeedi/zihaf/commit/${commit}`;
  sentence.hidden = false;
}
