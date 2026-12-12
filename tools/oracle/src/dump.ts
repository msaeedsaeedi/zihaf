// SPDX-License-Identifier: GPL-2.0-only
// Reader for the legacy MySQL dump (WP-DAT-01). It extracts only the rows
// of tables it is asked for; every other table, including the site tables
// with personal data, is skipped without being parsed (§3, C-05).

export type Value = string | number | null;
export type Row = readonly Value[];

const ESCAPES: Readonly<Record<string, string>> = {
  "0": "\0",
  b: "\b",
  n: "\n",
  r: "\r",
  t: "\t",
  Z: "\x1a",
  "'": "'",
  '"': '"',
  "\\": "\\",
};

/** Parses the tuples after `VALUES` in one mysqldump INSERT statement. */
export function parseValues(sql: string, start: number): { rows: Row[]; end: number } {
  const rows: Row[] = [];
  let i = start;
  const fail = (what: string): never => {
    throw new Error(`dump: ${what} at offset ${i}`);
  };
  for (;;) {
    while (sql[i] === " " || sql[i] === "\n") i++;
    if (sql[i] !== "(") fail("expected (");
    i++;
    const row: Value[] = [];
    for (;;) {
      const c = sql[i];
      if (c === "'") {
        i++;
        let s = "";
        for (;;) {
          const d = sql[i];
          if (d === undefined) fail("unterminated string");
          if (d === "\\") {
            const e = sql[i + 1] ?? "";
            s += ESCAPES[e] ?? e;
            i += 2;
          } else if (d === "'" && sql[i + 1] === "'") {
            s += "'";
            i += 2;
          } else if (d === "'") {
            i++;
            break;
          } else {
            s += d;
            i++;
          }
        }
        row.push(s);
      } else if (sql.startsWith("NULL", i)) {
        row.push(null);
        i += 4;
      } else {
        const m = /^-?\d+(\.\d+)?/.exec(sql.slice(i, i + 40));
        if (!m) fail("unexpected value");
        row.push(Number(m?.[0]));
        i += m?.[0].length ?? 0;
      }
      if (sql[i] === ",") {
        i++;
      } else if (sql[i] === ")") {
        i++;
        break;
      } else {
        fail("expected , or )");
      }
    }
    rows.push(row);
    if (sql[i] === ",") {
      i++;
    } else if (sql[i] === ";") {
      return { rows, end: i + 1 };
    } else {
      fail("expected , or ;");
    }
  }
}

/** All rows of the named tables, in dump order. */
export function readTables(sql: string, tables: readonly string[]): Map<string, Row[]> {
  const out = new Map<string, Row[]>(tables.map((t) => [t, []]));
  // Every statement line that starts with INSERT or REPLACE, in any case, is
  // looked at. One that names a wanted table, quoted or not, in any form
  // other than the plain extended INSERT this reader parses (column list,
  // IGNORE, REPLACE, no backticks, …) is an error, never silently skipped.
  const re = /^(?:INSERT|REPLACE)\b[^\n]*/gim;
  for (let m = re.exec(sql); m; m = re.exec(sql)) {
    const plain = /^INSERT INTO `([^`]+)` VALUES /.exec(m[0]);
    if (!plain) {
      // The statement head: everything before the column list or VALUES.
      const head = m[0].split(/\(|\bVALUES?\b/i)[0] ?? "";
      const words = new Set(head.split(/[^\w$]+/));
      const named = tables.find((t) => words.has(t));
      if (named) throw new Error(`dump: unsupported statement for ${named} at offset ${m.index}`);
      continue;
    }
    const rows = out.get(plain[1] ?? "");
    if (!rows) continue;
    const { rows: got, end } = parseValues(sql, m.index + plain[0].length);
    rows.push(...got);
    re.lastIndex = end;
  }
  return out;
}
