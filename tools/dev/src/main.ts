#!/usr/bin/env bun
// SPDX-License-Identifier: GPL-2.0-only
// Entry point of the zihaf-dev command: wires it to the process.

import { join } from "node:path";
import { run } from "./commands.ts";

const SCRIPTS = join(import.meta.dir, "..", "..", "..", "packages", "data", "scripts");

process.exitCode = await run(process.argv.slice(2), {
  stdout: (t) => process.stdout.write(t),
  stderr: (t) => process.stderr.write(t),
  // In the caller's folder, so that a path given to --out is theirs.
  script: async (file, args) => {
    const p = Bun.spawn(["bun", join(SCRIPTS, file), ...args], {
      stdio: ["inherit", "inherit", "inherit"],
    });
    return p.exited;
  },
});
