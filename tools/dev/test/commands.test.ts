// SPDX-License-Identifier: GPL-2.0-only
// ADR-052: zihaf-dev runs the data scripts, with the arguments and exit codes
// passed through, and refuses what it does not know.
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { COMMANDS, EXIT, run, USAGE } from "../src/commands.ts";

const DATA = join(import.meta.dir, "..", "..", "..", "packages", "data");

/** Runs the command; `codes` are what its scripts return, in turn (0 once they run out). */
async function dev(argv: string[], codes: number[] = []) {
  const ran: [string, readonly string[]][] = [];
  let out = "";
  let err = "";
  const code = await run(argv, {
    stdout: (t) => (out += t),
    stderr: (t) => (err += t),
    script: async (file, args) => {
      ran.push([file, args]);
      return codes[ran.length - 1] ?? 0;
    },
  });
  return { code, out, err, ran };
}

describe("ADR-052 zihaf-dev", () => {
  test("lint, diff and bench pass on their arguments and the script's exit code", async () => {
    const lint = await dev(["lint", "--warnings"], [3]);
    expect([lint.code, lint.ran]).toEqual([3, [["lint-data.ts", ["--warnings"]]]]);
    const diff = await dev(["diff", "--base", "v1"]);
    expect([diff.code, diff.ran]).toEqual([0, [["behaviour-diff.ts", ["--base", "v1"]]]]);
    const bench = await dev(["bench", "--report"]);
    expect(bench.ran).toEqual([["bench.ts", ["--report"]]]);
  });

  test("build-data runs its three scripts in turn and stops at one that fails", async () => {
    const files = ["build-lexicon.ts", "build-catalogue.ts", "build-g2p.ts"];
    const all = await dev(["build-data"]);
    expect([all.code, all.ran.map(([f]) => f)]).toEqual([0, files]);
    const failed = await dev(["build-data"], [0, 7]);
    expect([failed.code, failed.ran.map(([f]) => f)]).toEqual([7, files.slice(0, 2)]);
  });

  test("an unknown command, none, or an argument it does not take runs nothing", async () => {
    for (const [argv, message] of [
      [["scan"], 'unknown command "scan"'],
      [["toString"], 'unknown command "toString"'],
      [["build-data", "--report"], "build-data takes no arguments"],
      [[], USAGE],
    ] as const) {
      const r = await dev([...argv]);
      expect([argv, r.code, r.out, r.ran]).toEqual([argv, EXIT.usage, "", []]);
      expect(r.err).toContain(message);
    }
    expect(await dev(["--help"])).toEqual({ code: EXIT.ok, out: USAGE, err: "", ran: [] });
  });

  test("every script it names is there, and the data package's build runs the same ones", async () => {
    for (const { scripts } of Object.values(COMMANDS))
      for (const s of scripts) expect([s, existsSync(join(DATA, "scripts", s))]).toEqual([s, true]);
    const { scripts } = (await Bun.file(join(DATA, "package.json")).json()) as {
      scripts: Record<string, string>;
    };
    expect(scripts["build"]).toBe(
      COMMANDS["build-data"]?.scripts.map((s) => `bun scripts/${s}`).join(" && "),
    );
  });

  test("the entry point runs the real scripts, which refuse an option they do not know", async () => {
    const main = join(import.meta.dir, "..", "src", "main.ts");
    for (const command of ["bench", "lint"]) {
      const p = Bun.spawn(["bun", main, command, "--no-such-option"], {
        stdout: "pipe",
        stderr: "pipe",
      });
      const err = await new Response(p.stderr).text();
      expect([command, await p.exited]).not.toEqual([command, 0]);
      expect(err).toContain("Unknown option '--no-such-option'");
    }
  });
});
