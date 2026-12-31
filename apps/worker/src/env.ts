// SPDX-License-Identifier: GPL-2.0-only
// The Worker's bindings (WP-API-01), as the parts this code uses. Each one
// may be absent: report intake answers "not available" until the D1
// database, the rate limiter and the Turnstile secret exist (#54).

/** The part of a D1 database this code uses (prepared statements only, §10). */
export interface Db {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
}
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

/** The Workers Rate Limiting binding. */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** The part of a KV namespace this code uses. */
export interface Files {
  get(key: string, type: "stream"): Promise<ReadableStream | null>;
}

export interface Env {
  /** The files of recent deploys (ADR-054); not bound in previews. */
  readonly FILES?: Files;
  readonly ASSETS?: { fetch(request: Request): Promise<Response> };
  readonly DB?: Db;
  readonly REPORT_LIMIT?: RateLimit;
  readonly TURNSTILE_SECRET?: string;
}
