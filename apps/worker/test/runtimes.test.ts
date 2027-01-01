// SPDX-License-Identifier: GPL-2.0-only
// QR-07: the golden lines, the spot-check set and the broken lines give the
// same bytes in Bun, in Node and in workerd, the runtime Cloudflare runs the
// Worker in. The browser is compared in apps/web/perf/promises.ts.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadArtefacts } from "@zihaf/data";
import type { LineResult } from "@zihaf/engine";
import { scan } from "./runtimes/scan.ts";

const CORPUS = join(import.meta.dir, "..", "..", "..", "data", "corpus");
/** The compatibility date the Worker is deployed with, so the test runs what production does. */
const DATE = /"compatibility_date": "([\d-]+)"/.exec(
  await readFile(join(import.meta.dir, "..", "wrangler.jsonc"), "utf8"),
)?.[1];

/** The `text` column of a corpus table. */
async function texts(file: string): Promise<string[]> {
  const [head = "", ...rows] = (await readFile(join(CORPUS, file), "utf8")).trimEnd().split("\n");
  const at = head.split("\t").indexOf("text");
  if (at === -1) throw new Error(`${file} has no text column`);
  return rows.map((r) => r.split("\t")[at] ?? "");
}
const lines = (
  await Promise.all(["golden-pilot.tsv", "golden.tsv", "spot-check.tsv", "broken.tsv"].map(texts))
).flat();

let dir = "";
let here: string[] = [];

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "zihaf-runtimes-"));
  const artefacts = await loadArtefacts();
  here = scan(artefacts, lines).split("\n");
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, "runtimes", "scan.ts")],
    target: "browser",
    format: "esm",
  });
  if (artefacts.g2p === undefined) throw new Error("the build has no unknown-word model");
  const script = (await built.outputs[0]?.text()) ?? "";
  await Promise.all([
    writeFile(join(dir, "scan.mjs"), script),
    writeFile(join(dir, "lexicon.bin"), artefacts.lexicon),
    writeFile(join(dir, "g2p.bin"), artefacts.g2p),
    writeFile(join(dir, "catalogue.json"), JSON.stringify(artefacts.catalogue)),
    writeFile(join(dir, "lines.json"), JSON.stringify(lines)),
  ]);
}, 60_000);
afterAll(() => rm(dir, { recursive: true, force: true }));

/** Says which line differs, not the two texts whole. */
function same(there: string, runtime: string): void {
  const got = there.split("\n");
  const first = here.findIndex((l, i) => l !== got[i]);
  expect({ runtime, first, line: got[first], results: got.length }).toEqual({
    runtime,
    first: -1,
    line: undefined,
    results: here.length,
  });
}

test("the lines compared fit, do not fit, and hold words the lexicon lacks", () => {
  const results = here.map((l) => JSON.parse(l) as Partial<LineResult>).filter((r) => r.words);
  expect(results.length).toBeGreaterThan(2 * 700);
  expect(results.filter((r) => r.matches?.length).length).toBeGreaterThan(100);
  expect(results.filter((r) => !r.matches?.length).length).toBeGreaterThan(100);
  expect(here.some((l) => l.includes('"source":"g2p"'))).toBe(true);
});

test("QR-07: Node gives the bytes Bun gives", async () => {
  await writeFile(
    join(dir, "node.mjs"),
    `import { readFileSync } from "node:fs";
import { scan } from "./scan.mjs";
const bin = (f) => new Uint8Array(readFileSync(new URL(f, import.meta.url)));
const json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
if (process.versions.bun) throw new Error("this is Bun, not Node");
process.stdout.write(scan({ lexicon: bin("lexicon.bin"), g2p: bin("g2p.bin"), catalogue: json("catalogue.json") }, json("lines.json")));
`,
  );
  const p = Bun.spawn(["node", join(dir, "node.mjs")], { stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(p.stdout).text(),
    new Response(p.stderr).text(),
    p.exited,
  ]);
  expect({ code, err }).toEqual({ code: 0, err: "" });
  same(out, "node");
}, 60_000);

test("QR-07: workerd, the Worker's runtime, gives the bytes Bun gives", async () => {
  await writeFile(
    join(dir, "main.mjs"),
    `import { scan } from "scan.mjs";
import lexicon from "lexicon.bin";
import g2p from "g2p.bin";
import catalogue from "catalogue.json";
import lines from "lines.json";
export default {
  fetch: () => navigator.userAgent === "Cloudflare-Workers"
    ? new Response(scan({ lexicon: new Uint8Array(lexicon), g2p: new Uint8Array(g2p), catalogue }, lines))
    : new Response("not the Workers runtime", { status: 500 }),
};
`,
  );
  await writeFile(
    join(dir, "config.capnp"),
    `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "main", worker = .main)],
  sockets = [(name = "http", address = "127.0.0.1:0", http = (), service = "main")],
);
const main :Workerd.Worker = (
  modules = [
    (name = "main.mjs", esModule = embed "main.mjs"),
    (name = "scan.mjs", esModule = embed "scan.mjs"),
    (name = "lexicon.bin", data = embed "lexicon.bin"),
    (name = "g2p.bin", data = embed "g2p.bin"),
    (name = "catalogue.json", json = embed "catalogue.json"),
    (name = "lines.json", json = embed "lines.json"),
  ],
  compatibilityDate = "${DATE}",
);
`,
  );
  const p = Bun.spawn(
    [
      Bun.resolveSync("workerd/bin/workerd", import.meta.dir),
      "serve",
      "--control-fd=1",
      join(dir, "config.capnp"),
    ],
    // Ended before the test's own limit, which would leave it running.
    { stdout: "pipe", stderr: "inherit", timeout: 60_000 },
  );
  try {
    // It says which port it took on the control stream.
    let said = "";
    for await (const chunk of p.stdout) {
      said += new TextDecoder().decode(chunk);
      if (said.includes("\n")) break;
    }
    const port = /"port":(\d+)/.exec(said)?.[1];
    if (port === undefined) throw new Error(`workerd did not listen: ${said}`);
    const res = await fetch(`http://127.0.0.1:${port}/`);
    expect(res.status).toBe(200);
    same(await res.text(), "workerd");
  } finally {
    p.kill();
    await p.exited;
  }
}, 90_000);
