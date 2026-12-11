// SPDX-License-Identifier: GPL-2.0-only
// Builds the paper with LuaLaTeX in Docker, so no local TeX is needed
// (paper/Dockerfile). Always a full build (-g): latexmk does not notice a
// change of mode. Fails on LaTeX errors, undefined references and undefined
// citations.
//
//   bun run --cwd paper pdf           -> paper/build/main.pdf; open gaps shown in colour
//   bun run --cwd paper pdf final     -> fails while any \result or \pending gap is left
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dockerBuild, dockerRun, fail } from "@zihaf/docs/docker";

const mode = process.argv[2] ?? "draft";
if (mode !== "draft" && mode !== "final") {
  console.error("usage: bun run --cwd paper pdf [draft|final]");
  process.exit(2);
}
const dir = join(import.meta.dir, "..");
const image = "zihaf-paper:local";

dockerBuild(image, dir);
mkdirSync(join(dir, "build"), { recursive: true });
const { ok, log } = dockerRun(
  image,
  dir,
  "/paper",
  ["-e", "HOME=/tmp", "-e", "TEXMFVAR=/tmp/texmf-var"],
  [
    "latexmk",
    "-g",
    "-lualatex",
    "-bibtex",
    "-interaction=nonstopmode",
    "-halt-on-error",
    "-outdir=build",
    `-usepretex=\\def\\zihafmode{${mode}}`,
    "main.tex",
  ],
);
writeFileSync(join(dir, "build", "build.log"), log);
const mainLog = (() => {
  try {
    return readFileSync(join(dir, "build", "main.log"), "utf8");
  } catch {
    return log;
  }
})();
if (!ok) fail(mainLog, /^!|Error/, "build failed; full log: paper/build/build.log");
if (/undefined (references|citations)|Citation .* undefined|Reference .* undefined/.test(mainLog))
  fail(mainLog, /undefined/, "unresolved references; full log: paper/build/main.log");
console.log("paper/build/main.pdf");
