// SPDX-License-Identifier: GPL-2.0-only
// The plain-text view of results, for a terminal. JSON output is the
// result itself (docs/reference/a-result-schema.md); this view leaves out
// words, readings and versions and is not meant to be parsed.

import type {
  Engine,
  IslahResult,
  LineResult,
  MetreEntry,
  PoemResult,
  Versions,
} from "@zihaf/engine";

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
    // R-CRW-012: the text lacks a mark this reading supplies, so the writer is told.
    if (m.impliedIzafat) out.push(`      with izafat not typed: ${m.impliedIzafat.text}`);
  }
  for (const d of r.diagnostics) out.push(`   ${d.severity} ${d.code}: ${d.message.en}`);
  return out.join("\n");
}

/** The lines, then the poem's metre and the lines off it (R-POEM-010); `at` gives a line's number. */
export function poemText(engine: Engine, r: PoemResult, at: (i: number) => number): string {
  const out = r.lines.map((l, i) => lineText(engine, l, at(i)));
  if (r.dominant) {
    const { metreId, margin } = r.dominant;
    const name = engine.metre(metreId)?.nameEn ?? metreId;
    const close = margin === "close" ? "; another metre fits nearly as well" : "";
    out.push(`poem: ${name} (${metreId})${close}`);
    if (r.outliers.length > 0) out.push(`   not in it: ${r.outliers.map(at).join(", ")}`);
  } else if (r.free) {
    const { nameEn, footId, lines } = r.free;
    out.push(`poem: free verse, foot ${nameEn} (${footId})`);
    // A line of free verse often fits no fixed metre, so its feet are given here.
    lines.forEach((l, i) => {
      if (!l) return;
      const feet = l.feet.map((f) => f.nameEn).join(" ");
      out.push(
        `   ${at(i)}: ${l.startsInFoot ? "…" : ""}${feet}${l.endsInFoot ? "…" : ""}  ${l.weights}`,
      );
    });
    if (r.outliers.length > 0) out.push(`   not in it: ${r.outliers.map(at).join(", ")}`);
  } else if (
    engine.config.profile === "improved" &&
    r.lines.filter((l) => l.level !== "notChecked").length > 1
  )
    // The parity profile chooses no metre for a poem, so it says nothing (R-POEM-001).
    out.push("poem: no one metre fits most of the lines");
  return out.join("\n");
}

export function islahText(engine: Engine, r: IslahResult, n: number): string {
  const head = lineText(engine, r.line, n);
  const word = (w: number): string => r.line.words[w]?.surface ?? "?";
  const rows = r.candidates.flatMap((c, i) => {
    const name = engine.metre(c.metreId)?.nameEn ?? c.metreId;
    const ties = c.ties.map((t) => [...new Set(t.map((p) => word(p.word)))].join(" + "));
    return [
      `   ${i + 1}. ${name} (${c.metreId}): ${c.edits === 0 ? "fits" : `${c.edits} edit(s)`}`,
      ...(c.impliedIzafat ? [`      with izafat not typed: ${c.impliedIzafat.text}`] : []),
      ...c.deviations.map((d) => `      ${word(d.word)}: ${d.message.en}`),
      ...(ties.length === 0 ? [] : [`      or the same in: ${ties.join(", ")}`]),
    ];
  });
  const held = engine.metre(r.poemMetre ?? "");
  const context = held
    ? `   Held to ${held.nameEn} (${held.id}).`
    : "   No metre was given and the lines do not settle one, so these are guesses.";
  // R-ISL-040: the word may be sound, so it is not called a typo.
  const close = r.closeWords.map((t) => {
    const names = t.metreIds.map((id) => engine.metre(id)?.nameEn ?? id);
    const more = names.length > 1 ? ` and ${names.length - 1} more` : "";
    return `   ${t.words.map(word).join(" ")}: not in the word list; a close word is ${t.spelling}, which fits ${names[0] ?? "?"}${more}`;
  });
  // A guess is only hedged when there is one.
  if (rows.length === 0)
    return [
      head,
      ...(held ? [context] : []),
      ...close,
      ...(close.length === 0 ? ["   no candidates"] : []),
    ].join("\n");
  return [head, context, ...close, ...rows].join("\n");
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
