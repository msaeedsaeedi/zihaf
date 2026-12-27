// SPDX-License-Identifier: GPL-2.0-only
// Makes one folder per published package, ready for `npm pack` or a publish
// (WP-OPS-06): ESM with declarations, the TypeScript it was compiled from,
// the licence and the credit. @zihaf/data also carries the tables its
// artefacts are built from, since GPL-2.0 asks for the source beside them.

import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Published, PUBLISHED } from "./packages.ts";

export const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
export const OUT = join(ROOT, "tools", "release", "dist");

const REPOSITORY = "https://github.com/msaeedsaeedi/zihaf";

/** The oldest Node the packages are for; CI runs them on a later one. */
const NODE = ">=22";

interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly license: string;
  readonly dependencies?: Readonly<Record<string, string>>;
}

async function manifestOf(p: Published): Promise<Manifest> {
  const m = JSON.parse(await readFile(join(ROOT, p.dir, "package.json"), "utf8")) as Manifest;
  if (m.name !== p.name) throw new Error(`${p.dir}: package.json names ${m.name}, not ${p.name}`);
  return m;
}

/** The version all the packages share; an error if they do not. */
export function sharedVersion(versions: Readonly<Record<string, string>>): string {
  const [first, ...rest] = new Set(Object.values(versions));
  if (first === undefined || rest.length > 0)
    throw new Error(
      `the published packages must share one version: ${Object.entries(versions)
        .map(([name, v]) => `${name} ${v}`)
        .join(", ")}`,
    );
  return first;
}

const js = (file: string): string => file.replace(/\.ts$/, ".js");

/** The package.json that is published: nothing of the workspace's own. */
export function publishedManifest(p: Published, m: Manifest, version: string): object {
  const dependencies = Object.fromEntries(
    Object.entries(m.dependencies ?? {}).map(([name, range]) => {
      if (!range.startsWith("workspace:") || !PUBLISHED.some((x) => x.name === name))
        throw new Error(`${p.name} would depend on ${name}, which is not published here`);
      return [name, version];
    }),
  );
  const entry = p.entry && js(p.entry);
  return {
    name: p.name,
    version,
    description: p.description,
    keywords: p.keywords,
    homepage: `${REPOSITORY}#readme`,
    bugs: `${REPOSITORY}/issues`,
    // npm checks the repository against the workflow that publishes.
    repository: { type: "git", url: `git+${REPOSITORY}.git`, directory: p.dir },
    license: m.license,
    type: "module",
    ...(entry && {
      types: `./dist/${entry.replace(/\.js$/, ".d.ts")}`,
      exports: {
        ".": { types: `./dist/${entry.replace(/\.js$/, ".d.ts")}`, default: `./dist/${entry}` },
        ...(p.data && { "./dist/*": "./dist/*" }),
        "./package.json": "./package.json",
      },
    }),
    ...(p.bin && {
      bin: Object.fromEntries(Object.entries(p.bin).map(([k, f]) => [k, `dist/${js(f)}`])),
    }),
    engines: { node: NODE },
    ...(Object.keys(dependencies).length > 0 && { dependencies }),
    publishConfig: { access: "public" },
  };
}

/** Compiles the package's entry and what it imports into `out`/dist. */
async function compile(p: Published, out: string): Promise<void> {
  const src = join(ROOT, p.dir, "src");
  const files = [...(p.entry ? [p.entry] : []), ...(p.files ?? [])].map((f) => join(src, f));
  // A project of its own, so that only what is published is compiled.
  const project = join(out, "tsconfig.json");
  await writeFile(
    project,
    JSON.stringify({
      extends: join(ROOT, "tsconfig.base.json"),
      compilerOptions: {
        rootDir: src,
        outDir: join(out, "dist"),
        composite: false,
        declaration: true,
        emitDeclarationOnly: false,
        stripInternal: true,
        // The engine has no Node types; what else is compiled runs on Node.
        types: p.dir === "packages/engine" ? [] : ["bun"],
        typeRoots: [join(ROOT, "node_modules", "@types")],
      },
      files,
    }),
  );
  const tsc = Bun.spawn(["bunx", "tsc", "-p", project], {
    cwd: join(ROOT, p.dir),
    stdout: "pipe",
    stderr: "inherit",
  });
  const said = await new Response(tsc.stdout).text();
  if ((await tsc.exited) !== 0) throw new Error(`${p.name} does not compile:\n${said}`);
  await rm(project);
}

/** The sources of the compiled files, under src/ as in the repository. */
async function copySources(p: Published, out: string): Promise<void> {
  const dist = join(out, "dist");
  for (const f of await readdir(dist, { recursive: true }))
    if (f.endsWith(".js")) {
      const ts = f.replace(/\.js$/, ".ts");
      await cp(join(ROOT, p.dir, "src", ts), join(out, "src", ts));
    }
}

/** The artefacts, as `version.json` names them, and the tables they are built from. */
async function copyData(p: Published, out: string): Promise<void> {
  const built = join(ROOT, p.dir, "dist");
  const manifest = await readFile(join(built, "version.json"), "utf8").catch(() => {
    throw new Error("the data is not built: run bun run --cwd packages/data build");
  });
  const entries = JSON.parse(manifest) as Record<string, { file: string }>;
  for (const file of ["version.json", ...Object.values(entries).map((e) => e.file)])
    await cp(join(built, file), join(out, "dist", file));
  for (const table of ["lexicon", "catalogue"])
    for (const file of await readdir(join(ROOT, "data", table)))
      if (file.endsWith(".tsv") && file !== "lint-baseline.tsv")
        await cp(join(ROOT, "data", table, file), join(out, "data", table, file));
}

/** Makes every package's folder under `out` and returns the folders, engine first. */
export async function pack(out: string = OUT): Promise<{ name: string; dir: string }[]> {
  const manifests = await Promise.all(PUBLISHED.map(manifestOf));
  const version = sharedVersion(Object.fromEntries(manifests.map((m) => [m.name, m.version])));
  await rm(out, { recursive: true, force: true });
  return Promise.all(
    PUBLISHED.map(async (p, i) => {
      const dir = join(out, p.name.replace("@zihaf/", ""));
      await mkdir(dir, { recursive: true });
      await compile(p, dir);
      await copySources(p, dir);
      if (p.data) await copyData(p, dir);
      for (const f of ["LICENSE", "NOTICE", "AUTHORS"]) await cp(join(ROOT, f), join(dir, f));
      await cp(join(ROOT, p.dir, "README.md"), join(dir, "README.md"));
      const manifest = publishedManifest(p, manifests[i] as Manifest, version);
      await writeFile(join(dir, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      return { name: p.name, dir };
    }),
  );
}
