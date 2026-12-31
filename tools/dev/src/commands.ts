// SPDX-License-Identifier: GPL-2.0-only
// The zihaf-dev command (ADR-052): one name for the repository's jobs that
// build, check and measure the data and the engine. Each is a script of
// packages/data; this table is the only place that maps a command to one.

/** A job: the scripts it runs in turn, and what it is for. */
export interface Command {
  /** Files of packages/data/scripts. A script that fails ends the job. */
  readonly scripts: readonly [string, ...string[]];
  /** Whether the script takes the arguments given; without it, any is an error. */
  readonly args: boolean;
  readonly help: string;
}

export const COMMANDS: Readonly<Record<string, Command>> = {
  "build-data": {
    scripts: ["build-lexicon.ts", "build-catalogue.ts", "build-g2p.ts"],
    args: false,
    help: "build the artefacts from data/ into packages/data/dist",
  },
  lint: {
    scripts: ["lint-data.ts"],
    args: true,
    help: "lint the lexicon, catalogue and corpus: --warnings, --write-baseline (needs a reviewer's agreement)",
  },
  diff: {
    scripts: ["behaviour-diff.ts"],
    args: true,
    help: "behaviour diff against a git ref: --base ref (default main), --out report.md, --json changes.json",
  },
  bench: {
    scripts: ["bench.ts"],
    args: true,
    help: "benchmark suite: --variant name={json}, --json out.json, --report (writes docs/evidence)",
  },
};

export const USAGE = `usage: bun run zihaf-dev <command> [options]

${Object.entries(COMMANDS)
  .map(([name, c]) => `  ${name.padEnd(12)}${c.help}`)
  .join("\n")}

To scan verse: bun run zihaf --help
`;

/** Exit codes besides a script's own: done, and a usage error. */
export const EXIT = { ok: 0, usage: 2 } as const;

/** What the command touches outside itself, so tests can run it in process. */
export interface Io {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  /** Runs a file of packages/data/scripts; resolves to its exit code. */
  readonly script: (file: string, args: readonly string[]) => Promise<number>;
}

/** Runs `zihaf-dev` with `argv` (without the program name); resolves to the exit code. */
export async function run(argv: readonly string[], io: Io): Promise<number> {
  const [name, ...args] = argv;
  if (name === "help" || name === "--help" || name === "-h") {
    io.stdout(USAGE);
    return EXIT.ok;
  }
  const command = name !== undefined && Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (!command || (args.length > 0 && !command.args)) {
    if (command) io.stderr(`zihaf-dev: ${name} takes no arguments\n`);
    else if (name !== undefined) io.stderr(`zihaf-dev: unknown command "${name}"\n`);
    io.stderr(USAGE);
    return EXIT.usage;
  }
  for (const file of command.scripts) {
    const code = await io.script(file, args);
    if (code !== 0) return code;
  }
  return EXIT.ok;
}
