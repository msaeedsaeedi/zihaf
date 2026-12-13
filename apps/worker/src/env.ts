// SPDX-License-Identifier: GPL-2.0-only
// The Worker's bindings (WP-API-01), as the parts this code uses. Each one
// may be absent: report intake answers "not available" until the D1
// database, the Turnstile secret and the triage token exist (#54).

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

export interface Env {
  readonly ASSETS?: { fetch(request: Request): Promise<Response> };
  readonly DB?: Db;
  readonly REPORT_LIMIT?: RateLimit;
  readonly TURNSTILE_SECRET?: string;
  /** owner/name of the private triage repository. */
  readonly TRIAGE_REPO?: string;
  /** A fine-grained token: issues of the triage repository only. */
  readonly TRIAGE_TOKEN?: string;
}
