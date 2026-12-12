// SPDX-License-Identifier: GPL-2.0-only
// Runs the legacy oracle (the 2015 engine unchanged, in Docker; README.md):
// input lines in, one JSON object per line out. Modes that read readings
// (`assign`, `crossword`, `metre`) need no database; the others start the
// legacy database first, and `guess` gives it the empty lexicon.

import { readFileSync } from "node:fs";
import { join } from "node:path";

/** This folder, which holds compose.yaml. */
export const ORACLE_DIR = join(import.meta.dir, "..");

export const MODES = [
  "exact",
  "fuzzy",
  "poem",
  "scan",
  "assign",
  "words",
  "guess",
  "crossword",
  "metre",
] as const;
export type Mode = (typeof MODES)[number];
const NO_DATABASE: ReadonlySet<Mode> = new Set(["assign", "crossword", "metre"]);

export interface OracleResult {
  readonly results?: unknown;
  readonly error?: string;
  readonly oracle: string;
}

/** `docker compose …` in this folder; stdout is returned, stderr shown. */
export function compose(args: readonly string[], input?: string): string {
  const r = Bun.spawnSync(["docker", "compose", ...args], {
    cwd: ORACLE_DIR,
    stdin: input === undefined ? "ignore" : Buffer.from(input),
    stdout: "pipe",
    stderr: "inherit",
  });
  if (r.exitCode !== 0) throw new Error(`docker compose ${args.join(" ")} failed (${r.exitCode})`);
  return r.stdout.toString();
}

/** Builds the images and, for modes that need it, starts the database. */
export function prepare(mode: Mode): void {
  if (NO_DATABASE.has(mode)) {
    compose(["build", "-q", "engine"]);
    return;
  }
  compose(["build", "-q"]);
  compose(["up", "-d", "--wait", "db"]);
  // A database volume made before `guess` existed lacks the empty lexicon.
  if (mode === "guess")
    compose(
      ["exec", "-T", "db", "mysql", "-uroot", "-poracle"],
      readFileSync(join(ORACLE_DIR, "db", "empty.sql"), "utf8"),
    );
}

/**
 * Runs the oracle's engine in `mode` (with any extra arguments, such as the
 * cutoff of `fuzzy 99`) on raw standard input; returns its standard output.
 */
export async function runRaw(
  mode: Mode,
  input: string,
  args: readonly string[] = [],
): Promise<string> {
  prepare(mode);
  const noDeps = NO_DATABASE.has(mode) ? ["--no-deps"] : [];
  const p = Bun.spawn(
    ["docker", "compose", "run", "--rm", ...noDeps, "-T", "engine", mode, ...args],
    {
      cwd: ORACLE_DIR,
      stdin: Buffer.from(input),
      stdout: "pipe",
      stderr: "inherit",
    },
  );
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) throw new Error(`oracle ${mode} failed`);
  return out;
}

/** Runs the oracle in `mode` on `lines`; one parsed JSON object per line. */
export async function runOracle(mode: Mode, lines: readonly string[]): Promise<OracleResult[]> {
  const out = await runRaw(mode, `${lines.join("\n")}\n`);
  const objs = out
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l) as OracleResult);
  if (objs.length !== lines.length)
    throw new Error(`oracle ${mode}: ${objs.length} results for ${lines.length} lines`);
  return objs;
}
