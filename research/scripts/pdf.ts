// SPDX-License-Identifier: GPL-2.0-only
// Builds a research paper with LuaLaTeX in Docker, so no local TeX is
// needed (Dockerfile). The whole research folder is mounted, so a paper
// finds the shared styles and bibliography (TEXINPUTS, BIBINPUTS) and fonts
// (zihaf-paper.sty) under shared/. Always a full build (-g): latexmk does
// not notice a change of mode. Fails on LaTeX errors, undefined references
// and undefined citations.
//
//   bun run --cwd research pdf <paper>         -> papers/<paper>/build/main.pdf; open gaps in colour
//   bun run --cwd research pdf <paper> final   -> fails while any \result or \pending gap is left
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dockerBuild, dockerRun, fail } from "@zihaf/docs/docker";

const root = join(import.meta.dir, "..");
const papers = readdirSync(join(root, "papers")).filter((p) =>
  existsSync(join(root, "papers", p, "main.tex")),
);
const [paper, mode = "draft"] = process.argv.slice(2);
if (paper === undefined || !papers.includes(paper) || (mode !== "draft" && mode !== "final")) {
  console.error(`usage: bun run --cwd research pdf <${papers.join("|")}> [draft|final]`);
  process.exit(2);
}
const dir = join(root, "papers", paper);
const image = "zihaf-research:local";

dockerBuild(image, root);
mkdirSync(join(dir, "build"), { recursive: true });
const { ok, log } = dockerRun(
  image,
  root,
  "/research",
  [
    "-w",
    `/research/papers/${paper}`,
    "-e",
    "HOME=/tmp",
    "-e",
    "TEXMFVAR=/tmp/texmf-var",
    // A trailing colon keeps TeX's own search path after ours.
    "-e",
    "TEXINPUTS=/research/shared//:",
    "-e",
    "BIBINPUTS=/research/shared:",
  ],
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
const out = `research/papers/${paper}/build`;
writeFileSync(join(dir, "build", "build.log"), log);
const mainLog = existsSync(join(dir, "build", "main.log"))
  ? readFileSync(join(dir, "build", "main.log"), "utf8")
  : log;
if (!ok) fail(mainLog, /^!|Error/, `build failed; full log: ${out}/build.log`);
if (/undefined (references|citations)|Citation .* undefined|Reference .* undefined/.test(mainLog))
  fail(mainLog, /undefined/, `unresolved references; full log: ${out}/main.log`);
console.log(`${out}/main.pdf`);
