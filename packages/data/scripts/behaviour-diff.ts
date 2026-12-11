// SPDX-License-Identifier: GPL-2.0-only
// The behaviour diff (WP-QA-01): which development corpus results change
// between a git ref and this working tree (src/behaviour.ts).
//
//   bun packages/data/scripts/behaviour-diff.ts [--base <ref>] [--out report.md] [--json changes.json]
//                                               [--head-name <name>]
//
// The base (default main) is checked out into a temporary worktree and
// installed from its lockfile; both engines then scan the working tree's
// corpus lines, so a corpus change shows in the file diff, not here. The
// report goes to standard output unless --out names a file.

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { developmentLines, diffSnapshots, engineAt, report, snapshot } from "../src/behaviour.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const { values: v } = parseArgs({
  args: process.argv.slice(2),
  options: {
    base: { type: "string", default: "main" },
    out: { type: "string" },
    json: { type: "string" },
    limit: { type: "string", default: "200" },
    // How the report names the head; CI passes the pull request's head
    // commit, since its checkout is GitHub's merge commit.
    "head-name": { type: "string" },
  },
  strict: true,
});
const limit = Number(v.limit);
if (!Number.isInteger(limit) || limit < 0) throw new Error(`--limit ${v.limit}`);

async function sh(cmd: string[], cwd: string): Promise<string> {
  const p = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(p.stdout).text(),
    new Response(p.stderr).text(),
    p.exited,
  ]);
  if (code !== 0) throw new Error(`${cmd.join(" ")}: exit ${code}\n${err}`);
  return out.trim();
}

const baseSha = await sh(["git", "rev-parse", "--verify", `${v.base}^{commit}`], ROOT);
const headSha = await sh(["git", "rev-parse", "HEAD"], ROOT);
const dirty = (await sh(["git", "status", "--porcelain"], ROOT)) !== "";
const lines = developmentLines(ROOT);
const tree = await mkdtemp(join(tmpdir(), "zihaf-base-"));
let changes;
try {
  await sh(["git", "worktree", "add", "--detach", "--quiet", tree, baseSha], ROOT);
  await sh(["bun", "install", "--frozen-lockfile", "--ignore-scripts"], tree);
  const base = snapshot(await engineAt(tree), lines);
  const head = snapshot(await engineAt(ROOT), lines);
  changes = diffSnapshots(lines, base, head);
} finally {
  await sh(["git", "worktree", "remove", "--force", tree], ROOT).catch(() => undefined);
  await rm(tree, { recursive: true, force: true });
}
const text = report(changes, {
  base: baseSha.slice(0, 7),
  head: v["head-name"] ?? `${headSha.slice(0, 7)}${dirty ? " with uncommitted changes" : ""}`,
  lines: lines.length,
  limit,
});
if (v.out) await writeFile(v.out, text);
else process.stdout.write(text);
if (v.json)
  await writeFile(
    v.json,
    `${JSON.stringify({ base: baseSha, head: headSha, lines: lines.length, changes }, null, 1)}\n`,
  );
console.error(
  `behaviour diff: ${changes.length} changed results on ${lines.length} lines × 2 profiles`,
);
