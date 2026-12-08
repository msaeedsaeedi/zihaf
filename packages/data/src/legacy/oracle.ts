// SPDX-License-Identifier: GPL-2.0-only
// Runs the legacy oracle (tools/oracle/run.sh, needs Docker) from the data
// scripts.

import { join } from "node:path";

const ORACLE = join(import.meta.dir, "..", "..", "..", "..", "tools", "oracle", "run.sh");

export interface OracleResult {
  readonly results?: unknown;
  readonly error?: string;
  readonly oracle: string;
}

/** Runs the oracle in `mode` on `lines`; one parsed JSON object per line. */
export async function runOracle(mode: string, lines: readonly string[]): Promise<OracleResult[]> {
  const p = Bun.spawn(["sh", ORACLE, mode], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  void p.stdin.write(`${lines.join("\n")}\n`);
  await p.stdin.end();
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) throw new Error(`oracle ${mode} failed`);
  const objs = out
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l) as OracleResult);
  if (objs.length !== lines.length)
    throw new Error(`oracle ${mode}: ${objs.length} results for ${lines.length} lines`);
  return objs;
}
