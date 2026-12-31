// SPDX-License-Identifier: GPL-2.0-only
// The `_headers` file of Workers static assets, read as the host reads it
// (developers.cloudflare.com/workers/static-assets/headers/, read 25 December
// 2026): a rule is a path, or an https address for one host only, then indented `Name: value` lines; `*` in a path
// matches anything, `:name` one segment; a header set by two rules is sent
// once, the values joined by a comma; `! Name` takes a header away. The local
// servers (the speed harness, the CSP check) serve the site with these rules,
// so they send what the host sends.

export interface HeaderRule {
  readonly path: string;
  readonly pattern: RegExp;
  readonly set: readonly (readonly [name: string, value: string])[];
  readonly remove: readonly string[];
}

const escape = (s: string): string => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

/** The rules in a `_headers` file; throws on a line the host would not take. */
export function parseHeaders(text: string): HeaderRule[] {
  const rules: { path: string; pattern: RegExp; set: [string, string][]; remove: string[] }[] = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/\r$/, "");
    if (line.trim() === "" || line.trimStart().startsWith("#")) return;
    if (!/^\s/.test(line)) {
      const path = line.trim();
      // A host's rule matches a whole address, never a path alone. In a host a
      // placeholder is one label; a port is not allowed.
      const host = /^https:\/\/[^/]+(?=\/)/.exec(path)?.[0] ?? "";
      if (!path.startsWith("/", host.length) || /:\d/.test(host))
        throw new Error(`_headers line ${i + 1}: ${path} is not a path`);
      const source = (part: string, any: string, one: string): string =>
        part
          .split(/(\*|:[A-Za-z]\w*)/)
          .map((p) => (p === "*" ? any : p.startsWith(":") && p.length > 1 ? one : escape(p)))
          .join("");
      const pattern =
        source(host, "[^/]*", "[^/.]+") + source(path.slice(host.length), ".*", "[^/]+");
      rules.push({ path, pattern: new RegExp(`^${pattern}$`), set: [], remove: [] });
      return;
    }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`_headers line ${i + 1}: a header before any path`);
    const removed = /^\s+!\s*([\w-]+)\s*$/.exec(line);
    if (removed?.[1]) return void rule.remove.push(removed[1].toLowerCase());
    const header = /^\s+([\w-]+):\s*(.*?)\s*$/.exec(line);
    if (!header?.[1] || header[2] === undefined || header[2] === "")
      throw new Error(`_headers line ${i + 1}: not a header`);
    rule.set.push([header[1].toLowerCase(), header[2]]);
  });
  return rules;
}

/**
 * The headers a path is sent with: `base` (what the host sets of its own,
 * such as the content type), then every rule that matches, in order.
 */
export function headersFor(
  rules: readonly HeaderRule[],
  path: string,
  base: Readonly<Record<string, string>> = {},
): Headers {
  const out = new Headers(base);
  const ruled = new Set<string>();
  for (const rule of rules) {
    if (!rule.pattern.test(path)) continue;
    for (const name of rule.remove) out.delete(name);
    for (const [name, value] of rule.set) {
      if (ruled.has(name)) out.set(name, `${out.get(name) ?? ""}, ${value}`);
      else out.set(name, value);
      ruled.add(name);
    }
  }
  return out;
}
