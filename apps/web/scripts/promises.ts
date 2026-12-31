// SPDX-License-Identifier: GPL-2.0-only
// Checks what the site promises (#112): `bun run --cwd apps/web promises`,
// after `bun run build`; needs Chrome (CHROME= to choose one). First on a
// page made to break the promises, which must be caught, then on the build.
// `--url <origin>` checks a site that is running instead, such as
// production, through a server here that can be stopped, as a network can.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadArtefacts } from "@zihaf/data";
import { launch } from "@zihaf/data/cdp";
import { createEngine } from "@zihaf/engine";
import { watch } from "../perf/csp.ts";
import {
  BROKEN,
  type Finding,
  isAccessible,
  NO_PAGE,
  type Report,
  sameAsBun,
  seenOnBroken,
  sendsNothing,
  worksOffline,
} from "../perf/promises.ts";
import { serve } from "../perf/serve.ts";
import { SITE_PAGE_LIST } from "../src/pages/site.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const DIST = join(import.meta.dir, "..", "dist");
const at = process.argv.indexOf("--url");
const url = at === -1 ? undefined : process.argv[at + 1]?.replace(/\/$/, "");
const axeSource = await readFile(Bun.resolveSync("axe-core/axe.min.js", import.meta.dir), "utf8");

/** The site, on a server of this process. */
async function open(): Promise<{ readonly url: string; stop(): void }> {
  if (url === undefined) return serve(DIST);
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const { pathname, search } = new URL(req.url);
      const res = await fetch(`${url}${pathname}${search}`);
      const headers = new Headers(res.headers);
      // Its body is no longer as it was sent.
      headers.delete("content-encoding");
      headers.delete("content-length");
      return new Response(res.body, { status: res.status, headers });
    },
  });
  return { url: `http://localhost:${server.port}`, stop: () => void server.stop(true) };
}

/** The `text` column of a corpus table. */
async function texts(file: string): Promise<string[]> {
  const table = (await readFile(join(ROOT, "data", "corpus", file), "utf8")).trimEnd().split("\n");
  const column = (table[0] ?? "").split("\t").indexOf("text");
  if (column === -1) throw new Error(`${file} has no text column`);
  return table.slice(1).map((r) => r.split("\t")[column] ?? "");
}

async function control(): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "zihaf-promises-"));
  for (const [name, text] of Object.entries(BROKEN)) await writeFile(join(dir, name), text);
  const served = await serve(dir);
  const cdp = await launch();
  try {
    const seen = await seenOnBroken(cdp, await watch(cdp, served.url, ""), served.url, axeSource);
    return Object.entries(seen).flatMap(([what, caught]) => (caught ? [] : [what]));
  } finally {
    await cdp.close();
    served.stop();
    await rm(dir, { recursive: true, force: true });
  }
}

const missed = await control();
if (missed.length > 0) {
  console.error(`promises: the check missed a broken page's faults: ${missed.join(", ")}`);
  process.exit(1);
}

const findings: Finding[] = [];
const report: Report = (promise, what, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${promise} ${what}`);
  findings.push({ promise, what, ok });
};
/** Each part has its own browser, so what one sends is not counted in another. */
async function part(
  run: (
    cdp: Awaited<ReturnType<typeof launch>>,
    w: Awaited<ReturnType<typeof watch>>,
    site: Awaited<ReturnType<typeof open>>,
  ) => Promise<void>,
): Promise<void> {
  const cdp = await launch();
  const site = await open();
  try {
    await run(cdp, await watch(cdp, site.url, ""), site);
  } finally {
    await cdp.close();
    site.stop();
  }
}

const [artefacts, manifest, lines] = await Promise.all([
  loadArtefacts(),
  readFile(join(ROOT, "packages", "data", "dist", "version.json"), "utf8").then(
    (t) => JSON.parse(t) as Record<string, { sha256: string }>,
  ),
  Promise.all(["golden-pilot.tsv", "golden.tsv", "spot-check.tsv", "broken.tsv"].map(texts)).then(
    (t) => t.flat(),
  ),
]);
const hashes = Object.fromEntries(
  ["catalogue", "lexicon", "g2p"].map((k) => [k, manifest[k]?.sha256 ?? ""]),
);

await Promise.all([
  part((cdp, w, site) => sendsNothing(cdp, w, site.url, report)),
  part((cdp, w, site) => worksOffline(cdp, w, site.url, () => site.stop(), report)),
  part((cdp, w, site) =>
    sameAsBun(cdp, w, site.url, createEngine(artefacts), hashes, lines, report),
  ),
]);
const paths = ["/", "/?mode=check", NO_PAGE, ...SITE_PAGE_LIST.map((p) => `/${p.path}`)];
await part((cdp, w, site) => isAccessible(cdp, w, site.url, paths, axeSource, report));

const failed = findings.filter((f) => !f.ok);
console.log(`${findings.length} checks, ${failed.length} failed`);
if (failed.length > 0) process.exit(1);
