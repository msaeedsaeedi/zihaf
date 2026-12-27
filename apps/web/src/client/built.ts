// SPDX-License-Identifier: GPL-2.0-only
// The commit on the what's new page (WP-OPS-03). It is read from
// version.json when the page is opened, not written into the page: every page
// is part of the service worker's version (integrations/service-worker.ts),
// so a commit in one would announce each deploy as an update. Without the
// script or the network, the sentence stays hidden.

interface Sentence {
  hidden: boolean;
  querySelector(selector: "a"): { textContent: string | null; href: string } | null;
}

export async function showBuilt(p: Sentence, manifest: () => Promise<unknown>): Promise<void> {
  const m = await manifest().catch(() => null);
  const commit = typeof m === "object" && m !== null && "commit" in m ? m.commit : null;
  const a = p.querySelector("a");
  if (a === null || typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) return;
  a.textContent = commit.slice(0, 7);
  a.href = `https://github.com/msaeedsaeedi/zihaf/commit/${commit}`;
  p.hidden = false;
}
