// SPDX-License-Identifier: GPL-2.0-only
// WP-OPS-06, FR-DEV-01, QR-07: the packages as npm would serve them, packed
// and installed in an empty folder outside the repository, scan a line in
// Node and in Bun, to the same bytes, and to what the workspace's own engine
// gives. The readme's example is run as it is printed.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadArtefacts } from "@zihaf/data";
import { createEngine } from "@zihaf/engine";
import { type Manifest, pack, publishedManifest, ROOT, sharedVersion } from "../src/pack.ts";
import { PUBLISHED } from "../src/packages.ts";

const MISRA = "ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے";

let base = "";
let tarballs: string[] = [];
let names: string[] = [];
const app = (): string => join(base, "app");
const folder = (name: string): string => join(base, "out", name.replace("@zihaf/", ""));

async function sh(cmd: string[], cwd: string, stdin = ""): Promise<string> {
  const p = Bun.spawn(cmd, {
    cwd,
    stdin: new TextEncoder().encode(stdin),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err] = await Promise.all([
    new Response(p.stdout).text(),
    new Response(p.stderr).text(),
  ]);
  if ((await p.exited) !== 0) throw new Error(`${cmd.join(" ")}\n${out}${err}`);
  return out;
}

/** What a command that must fail said; empty if it did not fail. */
const failure = (ran: Promise<string>): Promise<string> =>
  ran.then(
    () => "",
    (e: Error) => e.message,
  );

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), "zihaf-release-"));
  const made = await pack(join(base, "out"));
  names = made.map((m) => m.name);
  tarballs = await Promise.all(
    made.map(async ({ dir }) => {
      const [t] = JSON.parse(await sh(["npm", "pack", "--json"], dir)) as [{ filename: string }];
      return join(dir, t.filename);
    }),
  );
  await Bun.write(join(app(), "package.json"), JSON.stringify({ name: "app", type: "module" }));
  // Offline: the three need nothing but each other.
  await sh(["npm", "install", "--offline", "--no-audit", "--no-fund", ...tarballs], app());
}, 120_000);
afterAll(() => rm(base, { recursive: true, force: true }));

describe("WP-OPS-06: the published packages, installed", () => {
  test("QR-07: the command gives the same bytes in Node and in Bun, and the workspace engine's result", async () => {
    const main = join(app(), "node_modules", "@zihaf", "cli", "dist", "main.js");
    const [node, bun] = await Promise.all(
      ["node", "bun"].map((r) => sh([r, main, "scan", "--format", "json"], app(), MISRA)),
    );
    expect(bun).toBe(node as string);
    const engine = createEngine(await loadArtefacts());
    expect(JSON.parse(node as string)).toEqual(
      JSON.parse(JSON.stringify(engine.scanPoem([MISRA]))),
    );
    expect(engine.scanLine(MISRA).level).toBe("fits");
  });

  test("npx's link runs, and knows no command that needs the repository", async () => {
    const zihaf = join(app(), "node_modules", ".bin", "zihaf");
    expect(await sh([zihaf, "scan"], app(), MISRA)).toContain("hazaj-musamman-salim");
    const help = await sh([zihaf, "--help"], app());
    expect(help).toContain("scan [file]");
    for (const c of ["build-data", "bench", "diff", "lint", "packages/data"])
      expect([c, help.includes(c)]).toEqual([c, false]);
    expect(await failure(sh([zihaf, "bench"], app()))).toContain('unknown command "bench"');
  });

  test("a reader that stops early, as head does, is no error", async () => {
    const main = join(app(), "node_modules", "@zihaf", "cli", "dist", "main.js");
    // Far more than a pipe holds, so the command is still writing when head ends.
    const poem = `${MISRA}\n`.repeat(300);
    for (const runtime of ["node", "bun"]) {
      const cmd = `set -o pipefail; ${runtime} "$0" scan --format json | head -1`;
      expect(await sh(["bash", "-c", cmd, main], app(), poem)).toBe("{\n");
    }
  });

  test("bun installs them too, and they scan", async () => {
    const dir = join(base, "bun-app");
    const files = Object.fromEntries(names.map((n, i) => [n, `file:${tarballs[i]}`]));
    // Not on the registry yet, so each name has to mean its file, inside the packages as well.
    const manifest = { name: "app", type: "module", dependencies: files, overrides: files };
    await Bun.write(join(dir, "package.json"), JSON.stringify(manifest));
    await sh(["bun", "install"], dir);
    const main = join(dir, "node_modules", "@zihaf", "cli", "dist", "main.js");
    expect(await sh(["bun", main, "scan"], dir, MISRA)).toContain("hazaj-musamman-salim");
  });

  test.each(["engine", "data"])(
    "the example in the %s readme runs in Node and Bun",
    async (name) => {
      const readme = await readFile(join(folder(name), "README.md"), "utf8");
      const code = /```js\n([\s\S]*?)```/.exec(readme)?.[1] ?? "";
      expect(code).toContain("@zihaf/");
      const file = join(app(), `${name}-example.js`);
      await writeFile(file, code);
      const [node, bun] = await Promise.all(["node", "bun"].map((r) => sh([r, file], app())));
      expect(node).toContain("hazaj-musamman-salim");
      expect(bun).toBe(node as string);
    },
  );

  test("the declarations type-check for a strict user, and refuse a wrong call", async () => {
    const check = async (code: string): Promise<string> => {
      await writeFile(join(app(), "use.ts"), code);
      return sh(
        [
          join(ROOT, "node_modules", ".bin", "tsc"),
          "--noEmit",
          "--strict",
          "--module",
          "nodenext",
          "--target",
          "es2024",
          "--types",
          "",
          "use.ts",
        ],
        app(),
      );
    };
    const head = `import { createEngine, type LineResult } from "@zihaf/engine";
import { loadArtefacts } from "@zihaf/data";
const engine = createEngine(await loadArtefacts());\n`;
    await check(`${head}export const r: LineResult = engine.scanLine("دل");`);
    expect(await failure(check(`${head}engine.scanLine(1);`))).toContain("TS2345");
    // For our own cost learning only.
    expect(await failure(check(`${head}engine.traceImproved("دل");`))).toContain("TS2339");
  });
});

describe("WP-OPS-06: what is in a package", () => {
  test("the engine publishes these names and no others", async () => {
    // A name here is kept for the whole of a major version (§7, "Versioning").
    const names = await sh(
      ["node", "-e", 'import("@zihaf/engine").then((m) => console.log(Object.keys(m).join(" ")))'],
      app(),
    );
    expect(names.trim().split(" ").sort()).toEqual([
      "CHANNELS",
      "DEFAULT_CONFIG",
      "ENGINE_VERSION",
      "LANGUAGES",
      "MAX_OWN_FEET",
      "MAX_OWN_WORDS",
      "METRE_FREQUENCIES",
      "METRE_GROUPS",
      "METRE_VARIANTS",
      "OPERATIONS",
      "PROFILES",
      "checkLimits",
      "createEngine",
    ]);
  });

  test("ADR-052: the engine's internal entry point is not in the package", async () => {
    const inside = 'import("@zihaf/engine/internal")';
    expect(await failure(sh(["node", "-e", inside], app()))).toContain(
      "ERR_PACKAGE_PATH_NOT_EXPORTED",
    );
    const files = await readdir(folder("@zihaf/engine"), { recursive: true });
    expect(files.filter((f) => f.includes("internal"))).toEqual([]);
  });

  test("ADR-025: each has the licence, the credit to Aruuz and its own source", async () => {
    expect(names).toEqual(["@zihaf/engine", "@zihaf/data", "@zihaf/cli"]);
    for (const name of names) {
      const files = await readdir(folder(name), { recursive: true });
      const m = JSON.parse(await readFile(join(folder(name), "package.json"), "utf8")) as Record<
        string,
        unknown
      >;
      expect([name, m["license"]]).toEqual([name, "GPL-2.0-only"]);
      expect(await readFile(join(folder(name), "NOTICE"), "utf8")).toContain(
        "Sayed Zeeshan Asghar",
      );
      expect(files).toContain("LICENSE");
      expect(files).toContain("CHANGELOG.md");
      const compiled = files.filter((f) => f.startsWith("dist/") && f.endsWith(".js"));
      expect(compiled.length).toBeGreaterThan(0);
      for (const f of compiled)
        expect(files).toContain(f.replace(/^dist/, "src").replace(/js$/, "ts"));
    }
    const data = await readdir(folder("@zihaf/data"), { recursive: true });
    expect(data).toContain("data/lexicon/u0627.tsv");
    expect(data).toContain("data/catalogue/metres.tsv");
  });

  test("nothing of the repository's own tools is in the data package", async () => {
    const js = (await readdir(join(folder("@zihaf/data"), "dist"))).filter((f) =>
      /\.(js|ts)$/.test(f),
    );
    expect(js.sort()).toEqual(["artefacts.d.ts", "artefacts.js"]);
  });

  test("the engine depends on nothing, and the others on each other's exact version", async () => {
    const deps = async (n: string): Promise<unknown> =>
      (
        JSON.parse(await readFile(join(folder(n), "package.json"), "utf8")) as Record<
          string,
          unknown
        >
      )["dependencies"];
    const { version } = JSON.parse(
      await readFile(join(ROOT, "packages/engine/package.json"), "utf8"),
    ) as { version: string };
    expect(await deps("engine")).toBeUndefined();
    expect(await deps("data")).toEqual({ "@zihaf/engine": version });
    expect(await deps("cli")).toEqual({ "@zihaf/data": version, "@zihaf/engine": version });
  });

  test("the packages must share one version, and depend on no other package", () => {
    expect(sharedVersion({ a: "1.2.0", b: "1.2.0" })).toBe("1.2.0");
    expect(() => sharedVersion({ a: "1.2.0", b: "1.2.1" })).toThrow("a 1.2.0, b 1.2.1");
    const m = {
      name: "@zihaf/engine",
      version: "1.0.0",
      license: "GPL-2.0-only",
      description: "d",
      keywords: ["k"],
    };
    const made = (x: Manifest) =>
      publishedManifest({ dir: "packages/engine" }, x, "1.0.0", new Set(["@zihaf/engine"]));
    for (const dependencies of [{ zod: "4.0.0" }, { "@zihaf/web": "workspace:*" }])
      expect(() => made({ ...m, dependencies })).toThrow("not published here");
    expect(() => made({ ...m, description: "" })).toThrow("no description");
    for (const file of ["./dist/index.js", "./src/../../x.ts"])
      expect(() => made({ ...m, exports: { ".": file } })).toThrow("not a file of src/");
  });

  test("the workspace's own manifests stay private, so only these folders can be published", async () => {
    for (const { dir } of PUBLISHED) {
      const m = JSON.parse(await readFile(join(ROOT, dir, "package.json"), "utf8")) as {
        private?: boolean;
      };
      expect([dir, m.private]).toEqual([dir, true]);
    }
  });
});
