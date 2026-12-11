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
import {
  type Change,
  compareWork,
  developmentLines,
  diffSnapshots,
  engineAt,
  medianMs,
  type Profile,
  report,
  type Run,
  run,
  type WorkRow,
  WORK_TOLERANCE,
} from "../src/behaviour.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const { values: v } = parseArgs({
  args: process.argv.slice(2),
  options: {
    base: { type: "string", default: "main" },
    out: { type: "string" },
    json: { type: "string" },
    limit: { type: "string", default: "200" },
    // Passes over the lines per engine, base and head in turn, for the wall
    // times; outcomes and work counters are the same on every pass.
    runs: { type: "string", default: "3" },
    // How the report names the head; CI passes the pull request's head
    // commit, since its checkout is GitHub's merge commit.
    "head-name": { type: "string" },
  },
  strict: true,
});
const limit = Number(v.limit);
if (!Number.isInteger(limit) || limit < 0) throw new Error(`--limit ${v.limit}`);
const runs = Number(v.runs);
if (!Number.isInteger(runs) || runs < 1) throw new Error(`--runs ${v.runs}`);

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
let changes: Change[];
let work: WorkRow[];
let time: { base: Record<Profile, number>; head: Record<Profile, number>; runs: number };
try {
  await sh(["git", "worktree", "add", "--detach", "--quiet", tree, baseSha], ROOT);
  await sh(["bun", "install", "--frozen-lockfile", "--ignore-scripts"], tree);
  const engines = { base: await engineAt(tree), head: await engineAt(ROOT) };
  const passes: { base: Run[]; head: Run[] } = { base: [], head: [] };
  for (let i = 0; i < runs; i++)
    for (const k of ["base", "head"] as const) passes[k].push(run(engines[k], lines));
  const [base, head] = [passes.base[0], passes.head[0]];
  if (!base || !head) throw new Error("no run");
  changes = diffSnapshots(lines, base.outcomes, head.outcomes);
  work = compareWork(base.work, head.work);
  time = { base: medianMs(passes.base), head: medianMs(passes.head), runs };
} finally {
  await sh(["git", "worktree", "remove", "--force", tree], ROOT).catch(() => undefined);
  await rm(tree, { recursive: true, force: true });
}
const text = report(changes, {
  base: baseSha.slice(0, 7),
  head: v["head-name"] ?? `${headSha.slice(0, 7)}${dirty ? " with uncommitted changes" : ""}`,
  lines: lines.length,
  limit,
  work,
  time,
});
if (v.out) await writeFile(v.out, text);
else process.stdout.write(text);
if (v.json)
  await writeFile(
    v.json,
    `${JSON.stringify(
      {
        base: baseSha,
        head: headSha,
        lines: lines.length,
        workIncrease: work.some((r) => r.over),
        work,
        time,
        changes,
      },
      null,
      1,
    )}\n`,
  );
console.error(
  `behaviour diff: ${changes.length} changed results on ${lines.length} lines × 2 profiles; work ${work.some((r) => r.over) ? "grew" : "stayed within"} +${WORK_TOLERANCE * 100}%`,
);
