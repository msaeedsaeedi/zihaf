// SPDX-License-Identifier: GPL-2.0-only
// Runs the browser checks (WP-QA-04) on the built site: `bun run perf`
// prints them; `--report` also writes docs/evidence/browser-performance.md.
// Needs a build (`bun run build`) and Chrome (CHROME= to choose one).
import { cpus } from "node:os";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { launch } from "@zihaf/data/cdp";
import { report } from "../perf/report.ts";
import { keystrokes, visits } from "../perf/run.ts";
import { FAST_4G, serve } from "../perf/serve.ts";
import { type BuiltFile, siteSizes } from "../perf/sizes.ts";
import { summarise } from "../perf/stats.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const DIST = join(import.meta.dir, "..", "dist");
const POEM = "ghalib:37:110";
const args = new Set(process.argv.slice(2));

async function walk(d: string): Promise<BuiltFile[]> {
  const out: BuiltFile[] = [];
  for (const e of await readdir(d, { withFileTypes: true })) {
    const full = join(d, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else out.push({ path: relative(DIST, full).split(sep).join("/"), bytes: await readFile(full) });
  }
  return out;
}

const sizes = siteSizes(await walk(DIST).catch(() => []));
if (typeof sizes === "string") throw new Error(`build the site first (bun run build): ${sizes}`);
const poem = (await readFile(join(ROOT, "data", "corpus", "ghalib.tsv"), "utf8"))
  .split("\n")
  .map((l) => l.split("\t"))
  .filter((c) => c[0] === POEM)
  .map((c) => c[2] ?? "");
if (poem.length !== 24) throw new Error(`${POEM}: expected 24 lines, found ${poem.length}`);

const served = await serve(DIST);
const cdp = await launch();
try {
  const { product } = (await cdp.send("Browser.getVersion")) as { product: string };
  // PERF_QUICK=1 for a short run while working on the harness.
  const quick = process.env.PERF_QUICK === "1";
  const v = await visits(cdp, served, FAST_4G, poem[0] ?? "", quick ? 1 : 5, quick ? 2 : 10);
  const keys = await keystrokes(cdp, served, poem, quick ? 4 : 20);
  const m = {
    sizes,
    first: v.first,
    repeat: v.repeat,
    words: keys.words,
    verdicts: keys.verdicts,
    chrome: product.replace("HeadlessChrome", "Chrome"),
    cpu: cpus()[0]?.model.trim() ?? "an unknown CPU",
    poem: POEM,
    date: new Date().toISOString().slice(0, 10),
  };
  for (const [name, t] of [
    ["first visit", v.first],
    ["repeat visit", v.repeat],
    ["keystroke to a word's sounds", keys.words],
    ["Enter to the verdict", keys.verdicts],
  ] as const)
    console.log(name, summarise(t));
  if (args.has("--report")) {
    await writeFile(join(ROOT, "docs", "evidence", "browser-performance.md"), report(m));
    console.log("wrote docs/evidence/browser-performance.md");
  }
} finally {
  await cdp.close();
  served.stop();
}
