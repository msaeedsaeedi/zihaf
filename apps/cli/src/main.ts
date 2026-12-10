#!/usr/bin/env bun
// SPDX-License-Identifier: GPL-2.0-only
// Entry point of the zihaf command (INT-08): wires the CLI to the process.

import { readFile } from "node:fs/promises";
import { loadArtefacts } from "./artefacts.ts";
import { run } from "./cli.ts";

const code = await run(process.argv.slice(2), {
  stdout: (t) => process.stdout.write(t),
  stderr: (t) => process.stderr.write(t),
  stdin: () => Bun.stdin.text(),
  readFile: (p) => readFile(p, "utf8"),
  runScript: async (script, args) =>
    Bun.spawn(["bun", script, ...args], { stdio: ["inherit", "inherit", "inherit"] }).exited,
  loadArtefacts,
});
process.exitCode = code;
