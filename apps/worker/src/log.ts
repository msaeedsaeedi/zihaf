// SPDX-License-Identifier: GPL-2.0-only
// The Worker's structured logs (WP-OPS-02, QR-13). One JSON line per request,
// per error and per triage run, with a fixed set of fields. Nothing a caller
// sends reaches a line: no body, query, note, address, header or user agent,
// and no error message, which can carry input (§10, "Privacy"). A line type
// that is not in the table below is refused, so a new kind of line is a
// reviewed change.

/** The routes a line may name: a fixed set, never the raw path. */
export type Route = "/api/v1/reports" | "/api/*" | "asset";
export type Method = "GET" | "HEAD" | "POST" | "OTHER";

export type LogLine =
  | {
      readonly event: "request";
      readonly route: Route;
      readonly method: Method;
      readonly status: number;
      readonly ms: number;
    }
  | { readonly event: "error"; readonly route: Route; readonly name: string }
  | {
      readonly event: "triage";
      readonly opened: number;
      readonly resolved: number;
      readonly failed: boolean;
    };

/** The fields each line type keeps, in order. Anything else is dropped. */
const FIELDS = {
  request: ["event", "route", "method", "status", "ms"],
  error: ["event", "route", "name"],
  triage: ["event", "opened", "resolved", "failed"],
} as const satisfies Record<LogLine["event"], readonly string[]>;

const NAME_MAX = 40;

/** A class name, reduced to ASCII letters, digits and underscores. */
export function safeName(name: string): string {
  return name.replace(/[^A-Za-z0-9_]/g, "_").slice(0, NAME_MAX);
}

/** The route a request is logged under: one of the fixed labels, never the raw path. */
export function routeOf(path: string): Route {
  if (path === "/api/v1/reports") return "/api/v1/reports";
  if (path === "/api" || path.startsWith("/api/")) return "/api/*";
  return "asset";
}

/** The method, folded to the labels a line may name. */
export function methodOf(method: string): Method {
  return method === "GET" || method === "HEAD" || method === "POST" ? method : "OTHER";
}

/**
 * The JSON text of one line, with only the fields its type keeps. Throws on
 * a type the table does not know.
 */
export function logLine(line: LogLine): string {
  if (!Object.hasOwn(FIELDS, line.event))
    throw new Error(`unknown log event: ${String(line.event)}`);
  const keys = FIELDS[line.event as keyof typeof FIELDS];
  const fields = line as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = fields[key];
    out[key] = key === "name" && typeof value === "string" ? safeName(value) : value;
  }
  return JSON.stringify(out);
}

/** Writes a line to the Workers logs (console output, parsed as JSON by the platform). */
export type Sink = (line: string) => void;
export const consoleSink: Sink = (line) => console.log(line);
