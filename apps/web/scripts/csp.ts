// SPDX-License-Identifier: GPL-2.0-only
// The browser check of the Content-Security-Policy (WP-OPS-07, §10, §11):
// `bun run --cwd apps/web csp`, after `bun run build`; needs Chrome (CHROME=
// to choose one). First it runs on a site made to break the policy, and
// fails unless it reports that; then it serves the build with its own
// `_headers` and fails on any problem. `--url <origin>` checks a site that is
// already running instead, such as `wrangler dev`, which serves the build as
// the host does. The report form needs challenges.cloudflare.com.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "@zihaf/data/cdp";
import { CSP_HEADER } from "../integrations/csp.ts";
import { headersFor, parseHeaders } from "../integrations/headers.ts";
import { BROKEN, exercise, exerciseBroken, watch } from "../perf/csp.ts";
import { serve } from "../perf/serve.ts";

const DIST = join(import.meta.dir, "..", "dist");
const at = process.argv.indexOf("--url");
const url = at === -1 ? undefined : process.argv[at + 1]?.replace(/\/$/, "");

async function control(): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "zihaf-csp-"));
  const served = await (async () => {
    for (const [name, text] of Object.entries(BROKEN.files)) await writeFile(join(dir, name), text);
    return serve(dir);
  })();
  const cdp = await launch();
  try {
    const w = await watch(cdp, served.url, BROKEN.policy);
    await exerciseBroken(w, cdp, served.url);
    return w.problems;
  } finally {
    await cdp.close();
    served.stop();
    await rm(dir, { recursive: true, force: true });
  }
}

process.stderr.write("csp: the broken site\n");
const broken = await control();
process.stderr.write("csp: the build\n");
const caught = {
  missing: broken.some(
    (p) => p.startsWith("/bare.html") && p.includes("no Content-Security-Policy"),
  ),
  refused: broken.some((p) => p.startsWith("refused:") && p.includes("inline script")),
};
if (!caught.missing || !caught.refused) {
  console.error(
    `csp: the check missed a broken site's faults, so it cannot fail:\n${broken.join("\n")}`,
  );
  process.exit(1);
}

const policy = headersFor(parseHeaders(await readFile(join(DIST, "_headers"), "utf8")), "/").get(
  CSP_HEADER,
);
if (policy === null) {
  console.error("csp: dist/_headers gives / no Content-Security-Policy; run `bun run build`");
  process.exit(1);
}
const served = url === undefined ? await serve(DIST) : null;
const base = url ?? served?.url ?? "";
const cdp = await launch();
let failed = false;
try {
  const w = await watch(cdp, base, policy);
  const steps = await exercise(cdp, w, base);
  // Each step was printed as it ran; the failures again, with the problems.
  for (const s of steps.filter((s) => !s.ok)) console.log(`failed: ${s.name}`);
  console.log(`${w.responses} responses from ${base}, ${w.problems.length} problems`);
  for (const p of w.problems) console.log(`  ${p}`);
  failed = w.problems.length > 0 || steps.some((s) => !s.ok) || w.responses === 0;
} finally {
  await cdp.close();
  served?.stop();
}
if (failed) process.exit(1);
