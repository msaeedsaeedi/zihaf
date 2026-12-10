// SPDX-License-Identifier: GPL-2.0-only
// The plain-text view of results, for a terminal. JSON output is the
// result itself (docs/reference/a-result-schema.md); this view leaves out
// words, readings and versions and is not meant to be parsed.

import type { Engine, IslahResult, LineResult, MetreEntry, Versions } from "@zihaf/engine";

const LEVEL = {
  fits: "fits",
  notSure: "not sure",
  noFit: "does not fit",
  notChecked: "not checked",
} as const;

/** One line's verdict, its metres and its diagnostics; `n` is its line number in the input. */
export function lineText(engine: Engine, r: LineResult, n: number): string {
  const out = [`${n}: ${LEVEL[r.level]}  ${r.input}`];
  for (const m of r.matches) {
    const name = engine.metre(m.metreId)?.nameEn ?? m.metreId;
    const variant = m.variant === "base" ? "" : `, ${m.variant}`;
    out.push(`   ${name} (${m.metreId}${variant})${m.weights === null ? "" : `  ${m.weights}`}`);
  }
  for (const d of r.diagnostics) out.push(`   ${d.severity} ${d.code}: ${d.message.en}`);
  return out.join("\n");
}

export function islahText(engine: Engine, r: IslahResult, n: number): string {
  const head = lineText(engine, r.line, n);
  if (r.candidates.length === 0) return `${head}\n   no candidates`;
  const rows = r.candidates.map(
    (c, i) => `   ${i + 1}. ${engine.metre(c.metreId)?.nameEn ?? c.metreId}: ${c.edits} edit(s)`,
  );
  return [head, ...rows].join("\n");
}

export function metreRow(m: MetreEntry): string {
  return [m.id, m.group, m.frequency, m.pattern, m.nameEn, m.nameUr].join("\t");
}

export function metreText(m: MetreEntry): string {
  const rows: [string, string][] = [
    ["id", m.id],
    ["name", `${m.nameEn} (${m.nameUr})`],
    ["group", m.group],
    ["frequency", m.frequency],
    ["pattern", m.pattern],
    ["variants", m.variants.length === 0 ? "none" : m.variants.join(", ")],
  ];
  return rows.map(([k, v]) => `${k}: ${v}`).join("\n");
}

export function versionsText(v: Versions): string {
  return Object.entries(v)
    .map(([k, x]) => `${k}: ${x ?? "none"}`)
    .join("\n");
}
