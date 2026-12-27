#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Entry point of the zihaf command (INT-08): wires the CLI to the process.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { loadArtefacts } from "@zihaf/data";
import { run } from "./cli.ts";

// The data scripts are in the repository only, not in the npm package.
const scripts = fileURLToPath(new URL("../../../packages/data/scripts", import.meta.url));

// `zihaf scan … | head` closes the pipe before the output ends: that is no failure.
process.stdout.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code !== "EPIPE") throw e;
  process.exit(0);
});

const code = await run(process.argv.slice(2), {
  stdout: (t) => process.stdout.write(t),
  stderr: (t) => process.stderr.write(t),
  stdin: () => text(process.stdin),
  readFile: (p) => readFile(p, "utf8"),
  scripts: existsSync(scripts) ? scripts : null,
  runScript: (script, args) =>
    new Promise((resolve, reject) => {
      spawn("bun", [script, ...args], { stdio: "inherit" })
        .on("error", reject)
        // Ended by a signal: no exit code, and not a success.
        .on("close", (exit) => resolve(exit ?? 1));
    }),
  loadArtefacts,
});
process.exitCode = code;
