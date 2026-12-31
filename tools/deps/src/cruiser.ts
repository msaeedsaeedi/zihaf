// SPDX-License-Identifier: GPL-2.0-only
// Runs dependency-cruiser over the TypeScript and JavaScript of a repository.
// It runs in Node, not in Bun: with TypeScript 7.1 it does not finish under
// Bun 1.4 (ADR-039).

import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ICruiseResult } from "dependency-cruiser";
import { FORBIDDEN } from "./cruiser-config.ts";
import type { Violation } from "./rules.ts";

const CONFIG = resolve(import.meta.dir, "../dependency-cruiser.config.mjs");
const BIN = join(
  fileURLToPath(import.meta.resolve("dependency-cruiser/package.json")),
  "../bin/dependency-cruiser.mjs",
);
/** The first Node that reads the configuration's TypeScript without a flag. */
const NODE = [22, 18] as const;

function requireNode(): void {
  const { stdout, error } = spawnSync("node", ["--version"], { encoding: "utf8" });
  const [major = 0, minor = 0] = error ? [] : stdout.replace("v", "").split(".").map(Number);
  if (major < NODE[0] || (major === NODE[0] && minor < NODE[1])) {
    throw new Error(
      `dependency-cruiser needs Node ${NODE.join(".")} or later; found ${error ? "none" : stdout.trim()}`,
    );
  }
}

/** Why a rule exists. Layers may share a rule number, so the importing file decides between them. */
function commentOf(name: string, from: string): string {
  const rules = FORBIDDEN.filter((r) => r.name === name);
  const own = rules.find((r) =>
    [r.from.path ?? []].flat().some((pattern) => new RegExp(pattern).test(from)),
  );
  return (own ?? rules[0])?.comment ?? name;
}

export interface CruiserCheck {
  readonly violations: readonly Violation[];
  /** The source files read, repo-relative. */
  readonly files: readonly string[];
}

/** Checks the imports under `dirs`, folders relative to `root`. Throws when the tool does not run. */
export function runCruiser(root: string, dirs: readonly string[]): CruiserCheck {
  requireNode();
  const run = spawnSync("node", [BIN, "--config", CONFIG, "--output-type", "json", ...dirs], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  // The exit code is no guide: it is the number of errors, modulo 256.
  let result: ICruiseResult;
  try {
    result = JSON.parse(run.stdout) as ICruiseResult;
  } catch {
    throw new Error(`dependency-cruiser did not run: ${run.error?.message ?? run.stderr}`);
  }
  return {
    violations: result.summary.violations.map(({ from, to, rule }) => ({
      file: from,
      rule: rule.name,
      message: `imports ${to}: ${commentOf(rule.name, from)}`,
    })),
    files: result.modules
      .filter((m) => m.followable !== false && !m.coreModule)
      .map((m) => m.source),
  };
}
