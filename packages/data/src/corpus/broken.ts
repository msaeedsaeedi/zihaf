// SPDX-License-Identifier: GPL-2.0-only
// Candidate broken lines for the trusted broken set (§7 "Corpora"; BM-ACC-07,
// QR-16): a real line with one word dropped, added or replaced by a word of a
// different letter length. The same three operations as the research run
// (make_broken.py, in git at commit 7f0c65a), with a seeded generator so the
// candidates are the same on every machine.

/** Mulberry32: a small seeded generator; returns numbers in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** What a person found of a broken line (data/corpus/README.md, "Broken set"). */
export type Verdict = "broken" | "scans" | "unsure";

/**
 * The verdict in a `checked` cell, `<verdict> (<who>, <date>)` and a note
 * after a colon; null if the line is not checked, undefined if the cell is
 * neither, so that a misspelt `scans` is not read as unchecked.
 */
export function verdictOf(checked: string): Verdict | null | undefined {
  if (checked === "") return null;
  const m = /^(broken|scans|unsure) \([^(),]+, \d{4}-\d{2}-\d{2}\)(?:: \S.*)?$/u.exec(checked);
  return m?.[1] as Verdict | undefined;
}

export type Operation = "drop" | "add" | "replace";

export interface Corruption {
  /** The ID of the line it was made from. */
  readonly from: string;
  readonly op: Operation;
  readonly text: string;
}

/** Short words that fit almost anywhere, for "add". */
const SHORT = ["بھی", "تو", "ہی", "نہ", "اب", "سب"] as const;

// Urdu letters are all in the BMP, so UTF-16 length counts them.
const letters = (w: string): number => w.length;

/**
 * Up to `n` corruptions of distinct lines with 6–14 words, chosen and
 * changed by a generator seeded with `seed`. Replacement words come from the
 * same lines and differ in length by at least two letters, so the weight
 * almost always changes.
 */
export function corrupt(
  lines: readonly { readonly id: string; readonly text: string }[],
  n: number,
  seed: number,
): Corruption[] {
  const rng = mulberry32(seed);
  const pick = <T>(xs: readonly T[]): T => {
    const x = xs[Math.floor(rng() * xs.length)];
    if (x === undefined) throw new Error("corrupt: pick from an empty list");
    return x;
  };
  const pool = lines.filter((l) => {
    const k = l.text.split(" ").length;
    return k >= 6 && k <= 14;
  });
  const vocab = [...new Set(pool.flatMap((l) => l.text.split(" ")))]
    .filter((w) => /^\p{L}[\p{L}\p{M}]*$/u.test(w))
    .sort();
  // Partial Fisher–Yates: the first n of a seeded shuffle.
  const order = [...pool];
  const out: Corruption[] = [];
  for (let i = 0; i < Math.min(n, order.length); i++) {
    const j = i + Math.floor(rng() * (order.length - i));
    const line = order[j];
    const here = order[i];
    if (line === undefined || here === undefined) throw new Error("corrupt: index out of range");
    order[j] = here;
    order[i] = line;
    const w = line.text.split(" ");
    const k = Math.floor(rng() * w.length);
    const op = pick(["drop", "add", "replace"] as const);
    const word = w[k] ?? "";
    let next: string[];
    if (op === "drop") next = [...w.slice(0, k), ...w.slice(k + 1)];
    else if (op === "add") next = [...w.slice(0, k), pick([...SHORT, pick(vocab)]), ...w.slice(k)];
    else {
      const far = vocab.filter((v) => Math.abs(letters(v) - letters(word)) >= 2);
      next = [...w.slice(0, k), pick(far), ...w.slice(k + 1)];
    }
    out.push({ from: line.id, op, text: next.join(" ") });
  }
  return out;
}

/**
 * The `checked` value of each new broken line, carried from the previous
 * file by its source line and text: a rebuild renumbers the rows, so the ID
 * would attach a person's verdict to a different line.
 */
export function carryChecked(
  old: readonly { from: string; text: string; checked: string }[],
  fresh: readonly { from: string; text: string }[],
): string[] {
  const byLine = new Map(old.map((r) => [`${r.from}\t${r.text}`, r.checked]));
  return fresh.map((r) => byLine.get(`${r.from}\t${r.text}`) ?? "");
}
