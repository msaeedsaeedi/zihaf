// SPDX-License-Identifier: GPL-2.0-only
// The operation table (ADR-021, as amended): each operation once, as plain
// data. HTTP routes, MCP tools, CLI commands and worker messages are
// adapters over it. Each channel checks input shapes with the Zod schemas in
// apps/worker and the ceilings here with `checkLimits` before it runs an
// operation, and rejects a request above a ceiling, never lowers it
// (docs/reference/c-interface-reference.md). `run` itself enforces nothing:
// the channels do (the CLI, WP-API-01 for HTTP and MCP).

import type { MetreGroup } from "../catalogue/artefact.ts";
import type { EngineConfig, OwnWord, Profile } from "./config.ts";
import type { Engine, PoemFixedReading } from "./engine.ts";
import type { IslahResult, MetreEntry, PoemResult, Versions } from "./result.ts";

export const CHANNELS = ["worker", "cli", "http", "mcp"] as const;
export type Channel = (typeof CHANNELS)[number];

/** Per-request ceilings; a missing one is not limited. */
export interface Limits {
  readonly lines?: number;
  /** Characters over all lines. */
  readonly chars?: number;
  readonly islahBudget?: number;
}

export interface ScanInput {
  readonly lines: string[];
  /** Readings the user chose (FR-TAQ-06). */
  readonly fixed?: PoemFixedReading[];
  readonly profile?: Profile;
  readonly metreGroups?: MetreGroup[];
  /** A pinned metre's ID (R-RNK-060, FR-ISL-04); overrides `metreGroups`. */
  readonly metre?: string;
  /** Weights the user gives words wherever they come (R-LEX-070). */
  readonly ownWords?: OwnWord[];
  /** A bahr the user gives, as foot IDs (R-RNK-061); not with `metre`. */
  readonly ownFeet?: string[];
}
export interface IslahInput {
  readonly lines: string[];
  /** Line index in focus. */
  readonly focus?: number;
  readonly islahBudget?: number;
  readonly profile?: Profile;
  /** A pinned metre's ID: the line is diagnosed against its family (R-ISL-020). */
  readonly metre?: string;
  /** Readings the user chose (FR-TAQ-06), as in a scan. */
  readonly fixed?: PoemFixedReading[];
  /** As in a scan. */
  readonly ownWords?: OwnWord[];
  readonly ownFeet?: string[];
}
/** The configuration an operation's input sets. */
export const overridesOf = (
  input: Omit<ScanInput & IslahInput, "lines">,
): Partial<EngineConfig> => ({
  ...(input.profile && { profile: input.profile }),
  ...(input.metreGroups && { metreGroups: input.metreGroups }),
  ...(input.islahBudget !== undefined && { islahBudget: input.islahBudget }),
  ...(input.metre !== undefined && { metre: input.metre }),
  ...(input.ownWords && { ownWords: input.ownWords }),
  ...(input.ownFeet && { ownFeet: input.ownFeet }),
});
export interface ListMetresInput {
  readonly group?: MetreGroup;
  readonly query?: string;
}
export interface GetMetreInput {
  readonly id: string;
}
export type VersionInput = Record<string, never>;

export interface Operation<I, O> {
  readonly name: string;
  readonly summary: string;
  /** Name of the result type in the published JSON Schema. */
  readonly result: string;
  readonly limits: Readonly<Record<Channel, Limits>>;
  run(engine: Engine, input: I): O;
}

// Web worker and CLI: ≤1,000 lines, budget ≤3. HTTP and remote MCP: ≤24
// lines, 4,000 characters, budget ≤2, sized to the Worker CPU limit (§8
// "Bounded work"; adjusted by WP-API-02).
const LOCAL: Limits = { lines: 1000, islahBudget: 3 };
const REMOTE: Limits = { lines: 24, chars: 4000, islahBudget: 2 };
const POEM_LIMITS = { worker: LOCAL, cli: LOCAL, http: REMOTE, mcp: REMOTE } as const;
const NO_LIMITS = { worker: {}, cli: {}, http: {}, mcp: {} } as const;

export const OPERATIONS = {
  scanPoem: {
    name: "scanPoem",
    summary: "Scan one or more lines; one line is a poem of one line.",
    result: "PoemResult",
    limits: POEM_LIMITS,
    run: (engine, input) => engine.scanPoem(input.lines, overridesOf(input), input.fixed),
  } satisfies Operation<ScanInput, PoemResult>,
  islah: {
    name: "islah",
    summary: "Diagnose a line against the metre of its poem.",
    result: "IslahResult",
    limits: POEM_LIMITS,
    run: (engine, input) => engine.islah(input.lines, input.focus, overridesOf(input), input.fixed),
  } satisfies Operation<IslahInput, IslahResult>,
  listMetres: {
    name: "listMetres",
    summary: "List the metre catalogue, optionally by group or a text query.",
    result: "MetreList",
    limits: NO_LIMITS,
    run: (engine, input) => engine.metres(input.group, input.query),
  } satisfies Operation<ListMetresInput, MetreEntry[]>,
  getMetre: {
    name: "getMetre",
    summary: "One metre by its stable ID; null if there is none.",
    result: "MetreEntryOrNull",
    limits: NO_LIMITS,
    run: (engine, input) => engine.metre(input.id),
  } satisfies Operation<GetMetreInput, MetreEntry | null>,
  version: {
    name: "version",
    summary: "Versions of the engine, artefacts and configuration.",
    result: "Versions",
    limits: NO_LIMITS,
    run: (engine, _input) => engine.versions,
  } satisfies Operation<VersionInput, Versions>,
} as const;

export type OperationName = keyof typeof OPERATIONS;

/** A ceiling a request goes over. */
export interface Violation {
  readonly limit: keyof Limits;
  readonly max: number;
  readonly actual: number;
}

/** The ceilings of `op` on `channel` that `input` goes over; empty if none. */
export function checkLimits(
  op: OperationName,
  channel: Channel,
  input: { readonly lines?: readonly string[]; readonly islahBudget?: number },
): Violation[] {
  const limits: Limits = OPERATIONS[op].limits[channel];
  const out: Violation[] = [];
  const over = (limit: keyof Limits, actual: number): void => {
    const max = limits[limit];
    if (max !== undefined && actual > max) out.push({ limit, max, actual });
  };
  if (input.lines) {
    over("lines", input.lines.length);
    over(
      "chars",
      input.lines.reduce((n, l) => n + l.length, 0),
    );
  }
  if (input.islahBudget !== undefined) over("islahBudget", input.islahBudget);
  return out;
}
