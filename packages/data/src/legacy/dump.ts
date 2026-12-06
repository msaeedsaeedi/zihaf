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
  const re = /^INSERT INTO `([^`]+)` VALUES /gm;
  for (let m = re.exec(sql); m; m = re.exec(sql)) {
    const rows = out.get(m[1] ?? "");
    if (!rows) continue;
    const { rows: got, end } = parseValues(sql, m.index + m[0].length);
    rows.push(...got);
    re.lastIndex = end;
  }
  return out;
}
