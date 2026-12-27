// SPDX-License-Identifier: GPL-2.0-only
// The zihaf command (INT-08, WP-ENG-12). Every scan goes through the
// engine's operation table with the "cli" channel's ceilings
// (packages/engine/src/api/operations.ts): a request over one is refused,
// never cut down. The command keeps no state and reads only its input and
// the artefacts.

import { join } from "node:path";
import { parseArgs } from "node:util";
import { ArtefactError, ARTEFACTS_DIR } from "@zihaf/data";
import {
  checkLimits,
  createEngine,
  type Engine,
  type EngineArtefacts,
  type Limits,
  METRE_GROUPS,
  type MetreGroup,
  OPERATIONS,
  type OperationName,
  PROFILES,
  type Profile,
} from "@zihaf/engine";
import { islahText, metreRow, metreText, poemText, versionsText } from "./text.ts";

/** A failure the user can act on; the command prints it and exits 1. */
class CliError extends Error {}

/** What the command touches outside itself, so tests can run it in process. */
export interface Io {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  /** Standard input, read only when no file is given. */
  readonly stdin: () => Promise<string>;
  readonly readFile: (path: string) => Promise<string>;
  /** The folder of the repository's data scripts; null for the published command (WP-OPS-06). */
  readonly scripts: string | null;
  /** Runs a repository script with Bun; resolves to its exit code. */
  readonly runScript: (script: string, args: readonly string[]) => Promise<number>;
  readonly loadArtefacts: (dir: string) => Promise<EngineArtefacts>;
}

/** Exit codes: done; a failure (input, artefacts, not built); a usage error. */
export const EXIT = { ok: 0, failed: 1, usage: 2 } as const;

/** Commands of INT-08 not built yet, and the work package that builds each. */
const LATER: Readonly<Record<string, string>> = {
  mcp: "WP-API-01",
};

/** The usage: the published command has no data scripts, and names none. */
export const usageText = (repository: boolean): string => `usage: zihaf <command> [options]

  scan [file]      scan lines from a file or standard input
  islah [file]     diagnose one line of a poem
  metres [id]      list the metre catalogue, or show one metre
  version          versions of the engine, artefacts and configuration
${
  repository
    ? `  lint [args]      lint the lexicon, catalogue and corpus (data lint)
  build-data       build the artefacts from data/ into packages/data/dist
  diff [args]      behaviour diff against a git ref: --base ref (default main),
                   --out report.md, --json changes.json
  bench [args]     benchmark suite: --variant name={json}, --json out.json,
                   --report (writes docs/evidence/benchmark.md and
                   benchmark-ghalib-misses.tsv)
  mcp              not built yet
`
    : ""
}
options for scan and islah:
  --profile parity|improved   default improved
  --groups g1,g2              metre groups: ${METRE_GROUPS.join(", ")} (default all)
  --format text|json          default text
  --data dir                  artefacts directory (default ${repository ? "packages/data/dist" : "those of @zihaf/data"})
  --max-readings n            scan: readings kept per word (default 8)
  --focus n                   islah: the line to diagnose, by line number
  --budget n                  islah: edit budget, at most 3
  --metre id                  islah: the metre the line should be in

options for metres: --group g, --query text, --format text|json, --data dir

Blank lines in the input are skipped; text output numbers lines as in the input.
`;

class UsageError extends Error {}

/** How a request over a ceiling reads, by the limit it goes over. */
const CEILING: Readonly<Record<keyof Limits, (n: number) => string>> = {
  lines: (n) => `${n} lines are`,
  chars: (n) => `${n} characters are`,
  islahBudget: (n) => `an edit budget of ${n} is`,
};

const usage = (msg: string): never => {
  throw new UsageError(msg);
};

function oneOf<T extends string>(what: string, value: string, allowed: readonly T[]): T {
  return (allowed as readonly string[]).includes(value)
    ? (value as T)
    : usage(`${what} must be one of ${allowed.join(", ")}, not "${value}"`);
}

function count(what: string, value: string): number {
  return /^(0|[1-9][0-9]{0,8})$/.test(value)
    ? Number(value)
    : usage(`${what} must be a whole number, not "${value}"`);
}

/** Input lines with their 1-based line numbers; blank lines are dropped. */
function lines(text: string): { text: string; n: number }[] {
  // A byte order mark (U+FEFF) some editors write is not part of the first line.
  return (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
    .split(/\r?\n|\r/)
    .map((t, i) => ({ text: t, n: i + 1 }))
    .filter((l) => l.text.trim() !== "");
}

const OPTIONS = {
  profile: { type: "string" },
  groups: { type: "string" },
  group: { type: "string" },
  query: { type: "string" },
  format: { type: "string" },
  data: { type: "string" },
  "max-readings": { type: "string" },
  focus: { type: "string" },
  budget: { type: "string" },
  metre: { type: "string" },
  help: { type: "boolean", short: "h" },
} as const;

/** Which options each command takes; any other is a usage error. */
const ALLOWED: Readonly<Record<string, readonly (keyof typeof OPTIONS)[]>> = {
  scan: ["profile", "groups", "format", "data", "max-readings", "help"],
  islah: ["profile", "groups", "format", "data", "focus", "budget", "metre", "help"],
  metres: ["group", "query", "format", "data", "help"],
  version: ["profile", "groups", "format", "data", "help"],
};

/** Runs `zihaf` with `argv` (without the program name); resolves to the exit code. */
export async function run(argv: readonly string[], io: Io): Promise<number> {
  try {
    return await dispatch(argv, io);
  } catch (e) {
    if (e instanceof UsageError) {
      io.stderr(`zihaf: ${e.message}\n(zihaf --help for usage)\n`);
      return EXIT.usage;
    }
    if (e instanceof CliError) {
      io.stderr(`zihaf: ${e.message}\n`);
      return EXIT.failed;
    }
    if (e instanceof ArtefactError) {
      const mend = io.scripts === null ? "" : "; run `zihaf build-data` or pass --data";
      io.stderr(`zihaf: ${e.message}${mend}\n`);
      return EXIT.failed;
    }
    // The engine throws only on corrupt artefacts once the options are valid.
    io.stderr(`zihaf: ${e instanceof Error ? e.message : String(e)}\n`);
    return EXIT.failed;
  }
}

async function dispatch(argv: readonly string[], io: Io): Promise<number> {
  const [command, ...rest] = argv;
  const { scripts } = io;
  const help = usageText(scripts !== null);
  if (command === undefined) {
    io.stderr(help);
    return EXIT.usage;
  }
  if (command === "help" || command === "--help" || command === "-h") {
    io.stdout(help);
    return EXIT.ok;
  }
  if (scripts !== null) {
    if (command === "lint") return io.runScript(join(scripts, "lint-data.ts"), rest);
    if (command === "diff") return io.runScript(join(scripts, "behaviour-diff.ts"), rest);
    if (command === "bench") return io.runScript(join(scripts, "bench.ts"), rest);
    if (command === "build-data") {
      if (rest.length > 0) usage("build-data takes no arguments");
      for (const script of ["build-lexicon.ts", "build-catalogue.ts", "build-g2p.ts"]) {
        const code = await io.runScript(join(scripts, script), []);
        if (code !== 0) return code;
      }
      return EXIT.ok;
    }
    const later = LATER[command];
    if (later !== undefined) throw new CliError(`${command} is not built yet (${later})`);
  }
  const allowed = ALLOWED[command];
  if (allowed === undefined) return usage(`unknown command "${command}"`);

  let parsed: ReturnType<typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>>;
  try {
    parsed = parseArgs({ args: [...rest], options: OPTIONS, allowPositionals: true, strict: true });
  } catch (e) {
    return usage(e instanceof Error ? e.message : String(e));
  }
  const { values: v, positionals } = parsed;
  for (const k of Object.keys(v) as (keyof typeof OPTIONS)[])
    if (!allowed.includes(k)) usage(`${command} does not take --${k}`);
  if (v.help) {
    io.stdout(help);
    return EXIT.ok;
  }
  if (positionals.length > 1) usage(`${command} takes at most one argument`);
  if (command === "version" && positionals.length > 0) usage("version takes no argument");

  const format = oneOf("--format", v.format ?? "text", ["text", "json"] as const);
  const profile: Profile | undefined =
    v.profile === undefined ? undefined : oneOf("--profile", v.profile, PROFILES);
  const metreGroups: MetreGroup[] | undefined =
    v.groups === undefined
      ? undefined
      : v.groups.split(",").map((g) => oneOf("--groups", g.trim(), METRE_GROUPS));
  const group = v.group === undefined ? undefined : oneOf("--group", v.group, METRE_GROUPS);
  const maxReadings =
    v["max-readings"] === undefined ? undefined : count("--max-readings", v["max-readings"]);
  const focusLine = v.focus === undefined ? undefined : count("--focus", v.focus);
  const islahBudget = v.budget === undefined ? undefined : count("--budget", v.budget);

  const config = {
    ...(profile !== undefined && { profile }),
    ...(metreGroups !== undefined && { metreGroups }),
    ...(maxReadings !== undefined && { maxReadingsPerWord: maxReadings }),
  };
  let engine: Engine;
  const artefacts = await io.loadArtefacts(v.data ?? ARTEFACTS_DIR);
  try {
    engine = createEngine(artefacts, config);
  } catch (e) {
    // A bad configuration value (resolveConfig) is the user's to fix.
    if (e instanceof RangeError) return usage(e.message);
    throw e;
  }
  const print = (json: unknown, text: () => string): number => {
    io.stdout(format === "json" ? `${JSON.stringify(json, null, 2)}\n` : `${text()}\n`);
    return EXIT.ok;
  };

  if (command === "version") return print(engine.versions, () => versionsText(engine.versions));

  if (command === "metres") {
    const id = positionals[0];
    if (id !== undefined) {
      if (v.group !== undefined || v.query !== undefined)
        usage("metres takes an id or --group and --query, not both");
      const m = OPERATIONS.getMetre.run(engine, { id });
      if (m === null) throw new CliError(`no metre "${id}"`);
      return print(m, () => metreText(m));
    }
    const list = OPERATIONS.listMetres.run(engine, {
      ...(group !== undefined && { group }),
      ...(v.query !== undefined && { query: v.query }),
    });
    return print(list, () => list.map(metreRow).join("\n"));
  }

  const file = positionals[0];
  let text: string;
  try {
    text = file === undefined || file === "-" ? await io.stdin() : await io.readFile(file);
  } catch {
    throw new CliError(`cannot read ${file}`);
  }
  const input = lines(text);
  if (input.length === 0) throw new CliError("no lines to scan");
  const op: OperationName = command === "islah" ? "islah" : "scanPoem";
  const over = checkLimits(op, "cli", {
    lines: input.map((l) => l.text),
    ...(islahBudget !== undefined && { islahBudget }),
  });
  const v0 = over[0];
  if (v0 !== undefined)
    usage(`${CEILING[v0.limit](v0.actual)} over the CLI's ceiling of ${v0.max}`);
  const texts = input.map((l) => l.text);

  if (command === "scan") {
    // The configuration is the engine's, set when it was created.
    const r = OPERATIONS.scanPoem.run(engine, { lines: texts });
    return print(r, () => poemText(engine, r, (i) => input[i]?.n ?? i + 1));
  }

  if (v.metre !== undefined && OPERATIONS.getMetre.run(engine, { id: v.metre }) === null)
    usage(`no metre "${v.metre}"`);
  let focus: number | undefined;
  if (focusLine !== undefined) {
    focus = input.findIndex((l) => l.n === focusLine);
    if (focus < 0) usage(`--focus ${focusLine} is not a line with text`);
  }
  const r = OPERATIONS.islah.run(engine, {
    lines: texts,
    ...(focus !== undefined && { focus }),
    ...(islahBudget !== undefined && { islahBudget }),
    ...(profile !== undefined && { profile }),
    ...(v.metre !== undefined && { metre: v.metre }),
  });
  // Without --focus the engine takes the first line off the poem's metre, or
  // else the first that does not fit;
  // identical lines scan alike, so the first copy of its text is that line.
  const shown =
    (focus === undefined ? input.find((l) => l.text === r.line.input) : input[focus])?.n ?? 0;
  return print(r, () => islahText(engine, r, shown));
}
