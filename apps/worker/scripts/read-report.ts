// SPDX-License-Identifier: GPL-2.0-only
// Shows the maintainer what a reporter typed, which is in D1 and in no triage
// issue (ADR-050): `bun run --cwd apps/worker report <report ID>`. Reads
// production with the maintainer's own Cloudflare login (`wrangler login`) and
// writes nothing. Nothing it shows may be committed or published (C-05).
import { join } from "node:path";

/** The version the deploy pins (.github/workflows/deploy.yml). */
export const WRANGLER = "wrangler@4.171.1";

interface Typed {
  readonly text: string | null;
  readonly word: string | null;
  readonly note: string | null;
}

/** wrangler takes SQL as text, with no values to bind, so only a ULID gets in. */
export function queryFor(id: string): string {
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id) || id.length !== 26)
    throw new Error("not a report ID: 26 capital letters and digits, as in the issue's title");
  return `SELECT text, word, note FROM reports WHERE id = '${id}'`;
}

/** Without control characters, which could drive the terminal; line breaks stay. */
const plain = (s: string): string => s.replace(/[^\P{Cc}\n]/gu, "");

export function shown(row: Typed | undefined): string {
  if (!row) return "No report has this ID.";
  const parts = [
    ["Misra", row.text],
    ["Word", row.word],
    ["Note", row.note],
  ].flatMap(([label, value]) => (typeof value === "string" ? [`${label}: ${plain(value)}`] : []));
  return parts.length > 0
    ? parts.join("\n")
    : "The report holds nothing the reporter typed: none was sent, or it was deleted.";
}

if (import.meta.main) {
  const sql = queryFor(process.argv[2] ?? "");
  const run = Bun.spawnSync(
    ["bunx", WRANGLER, "d1", "execute", "zihaf", "--remote", "--json", "--command", sql],
    { cwd: join(import.meta.dir, ".."), stderr: "inherit" },
  );
  const out = run.stdout.toString();
  if (!run.success) {
    console.error(out);
    process.exit(1);
  }
  const [result] = JSON.parse(out) as { results: Typed[] }[];
  if (!result) throw new Error("wrangler gave no result");
  console.log(shown(result.results[0]));
}
