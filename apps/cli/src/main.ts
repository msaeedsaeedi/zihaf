#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Entry point of the zihaf command (INT-08): wires the CLI to the process.

import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { loadArtefacts } from "@zihaf/data";
import { run } from "./cli.ts";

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
  loadArtefacts,
});
process.exitCode = code;
