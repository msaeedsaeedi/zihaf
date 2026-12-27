// SPDX-License-Identifier: GPL-2.0-only
// Builds the architecture document's PDF with Quarto and Typst in Docker,
// so neither is needed locally (docs/Dockerfile). Fails on Typst errors and
// on unresolved cross-references: Typst stops on an unknown label, but
// Quarto only warns about an unknown @-reference, so the log is checked.
//
//   bun run --cwd docs pdf [quarto args]    -> docs/build/main.pdf, log docs/build.log
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dockerBuild, dockerRun, fail } from "./docker.ts";

const dir = join(import.meta.dir, "..");
const image = "zihaf-docs:local";
const logFile = join(dir, "build.log");

/** What git prints for `args`, or the end of the build if it fails. */
function git(...args: string[]): string {
  const r = Bun.spawnSync(["git", ...args], { cwd: dir, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) fail(r.stderr.toString(), /./, `git ${args.join(" ")} failed`);
  return r.stdout.toString().trim();
}

// The version changes only at a release, so the title page also names the
// commit the PDF was built from (in a pull request's CI run, GitHub's merge of
// the branch into main). The theme reads this file; git ignores it.
const dirty = git("status", "--porcelain", "--", ".") !== "";
const build = {
  commit: `${git("rev-parse", "--short=7", "HEAD")}${dirty ? " with uncommitted changes" : ""}`,
  date: git("log", "-1", "--format=%cd", "--date=format:%-d %B %Y"),
};
writeFileSync(join(dir, "meta", "build.json"), `${JSON.stringify(build)}\n`);

dockerBuild(image, dir);
// .cache keeps Typst's package cache (the diagram libraries) between builds.
mkdirSync(join(dir, ".cache"), { recursive: true });
const { ok, log } = dockerRun(
  image,
  dir,
  "/doc",
  ["-e", "HOME=/tmp", "-e", "XDG_CACHE_HOME=/doc/.cache"],
  ["quarto", "render", "--to", "typst", ...process.argv.slice(2)],
);
writeFileSync(logFile, log);
if (!ok) fail(log, /error:|ERROR/, "build failed; full log: docs/build.log");
const unresolved = log
  .split("\n")
  .filter((l) => /Unable to resolve crossref|WARNING.*(crossref|reference)/.test(l));
if (unresolved.length > 0) {
  console.error(unresolved.join("\n"));
  fail("", /$^/, "unresolved references; full log: docs/build.log");
}
console.log("docs/build/main.pdf");
