// SPDX-License-Identifier: GPL-2.0-only
// Scores oracle output on the spot-check set (docs/evidence/r4-testset.json)
// at metre-family level, as the research-phase scorer r4_score.py did (in
// git at commit 7f0c65a). A result counts as the expected metre when its name
// starts with the expected name ("… محذوف مقطوع" counts for "… محذوف"); any
// Hindi metre counts for "بحرِ ہندی". Tashdid is ignored.

export interface TestLine {
  readonly id: string;
  readonly cat: string;
  readonly text: string;
  readonly meter: string;
}

export interface Scan {
  readonly exact: readonly string[];
  readonly fuzzy: readonly { meter: string; score: number }[];
  readonly ms?: number;
}

const TASHDID = /ّ/g;

export function sameFamily(expected: string, got: string): boolean {
  const g = got.replace(TASHDID, "");
  if (expected.startsWith("بحرِ ہندی")) return g.includes("ہندی");
  return g.startsWith(expected.replace(TASHDID, ""));
}

/** Python's round(): halves go to the even neighbour (r4_score.py printed times with it). */
export function roundHalfEven(x: number): number {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

/** The verdict for one line, as r4_score.py wrote it. */
export function verdict(line: TestLine, scan: Scan): string {
  const cat = line.cat.split("-")[0] ?? "";
  const exp = line.meter;
  const ex = new Set(scan.exact);
  const best = scan.fuzzy.length === 0 ? undefined : Math.min(...scan.fuzzy.map((f) => f.score));
  const top = new Set(scan.fuzzy.filter((f) => f.score === best).map((f) => f.meter));
  const tie = top.size > 1 ? ` tie=${top.size}` : "";
  const hit = (ms: Iterable<string>) => [...ms].some((m) => sameFamily(exp, m));
  if (cat === "clean" || cat === "tricky" || cat === "noise") {
    if (hit(ex)) return "exact-correct";
    if (ex.size > 0) return "wrong-metre-accepted";
    return hit(top) ? `nearest-correct${tie}` : "missed";
  }
  if (cat === "broken") {
    if (ex.size > 0) return `accepted (${hit(ex) ? "same metre" : "other metre"})`;
    return `${hit(top) ? "nearest-correct" : "nearest-wrong"}${tie}`;
  }
  return ex.size === 0 ? "rejected" : "accepted-non-verse";
}

/**
 * The scorer's text report: per category, the count of each verdict (in
 * Python's dict notation, first-seen order), then one line per test line.
 */
export function scoreReport(lines: readonly TestLine[], scans: readonly Scan[]): string {
  const byCat = new Map<string, { id: string; v: string; ms: number }[]>();
  lines.forEach((line, i) => {
    const cat = line.cat.split("-")[0] ?? "";
    const scan = scans[i];
    if (scan === undefined) throw new Error(`no scan for ${line.id}`);
    const list = byCat.get(cat) ?? [];
    list.push({ id: line.id, v: verdict(line, scan), ms: roundHalfEven(scan.ms ?? 0) });
    byCat.set(cat, list);
  });
  const out: string[] = [];
  for (const [cat, list] of byCat) {
    const counts = new Map<string, number>();
    for (const { v } of list) {
      const k = v.split(" tie")[0] ?? v;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    out.push(`${cat} {${[...counts].map(([k, n]) => `'${k}': ${n}`).join(", ")}}`);
    for (const { id, v, ms } of list) out.push(`   ${id} ${v} (${ms} ms)`);
  }
  return out.join("\n");
}
