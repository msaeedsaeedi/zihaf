// SPDX-License-Identifier: GPL-2.0-only
// Metrics of the evaluation protocol (docs/evidence/eval-protocol.md §4) and
// the files they read: a truth file and one output file per system and test
// set. Every line of the truth file is scored; a line without an output is
// "no answer" and scores 0 (not accepted, for acceptance). An output for a
// line not in the truth file, or a metre outside the catalogue, is an error.

/** One line of a test set and what is known about it. */
export interface Truth {
  readonly id: string;
  /** The resampling unit: poem, or article for prose (§6). */
  readonly unit: string;
  /** Catalogue metre ID; null for a line the labels mark irregular. */
  readonly metre?: string | null;
  /** Golden weights, one string per word (T-golden). */
  readonly weights?: readonly string[];
  /**
   * The corruption (T-broken). `word` is the index in the broken line of the
   * added or replacing word; for a drop, of the word after the gap.
   */
  readonly broken?: { readonly op: "drop" | "add" | "replace"; readonly word: number };
}

export type Acceptance = "fits" | "notSure" | "no";

export interface ReadingOut {
  readonly metre: string;
  readonly weights: readonly string[];
}

/** A system's answer for one line, in the scoring format. */
export interface Output {
  readonly id: string;
  /** Metres by rank; a group of several is a tie, or an unranked list. Empty: no metre. */
  readonly metres: readonly (readonly string[])[];
  readonly accepted: Acceptance | null;
  /** The first-ranked reading. */
  readonly reading: ReadingOut | null;
  /** Every reading the system shows. */
  readonly readings: readonly ReadingOut[];
  /** Islah: the word the system names first. */
  readonly word: number | null;
  /** Islah: the nearest metres, nearest first. */
  readonly near: readonly string[];
}

export interface LineScore {
  readonly id: string;
  readonly unit: string;
  readonly score: number;
  readonly answered: boolean;
}

const ACCEPTANCE = new Set<string>(["fits", "notSure", "no"]);

function acceptance(v: unknown, where: string): Acceptance | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !ACCEPTANCE.has(v))
    throw new Error(`${where}: acceptance ${JSON.stringify(v)} is not fits, notSure or no`);
  return v as Acceptance;
}

const jsonLines = (text: string): unknown[] =>
  text
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l, i) => {
      try {
        return JSON.parse(l) as unknown;
      } catch {
        throw new Error(`line ${i + 1}: not JSON`);
      }
    });

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** A truth file: JSON lines with `id`, `unit` and, as the test set needs, `metre`, `weights`, `broken`. */
export function readTruth(text: string): Truth[] {
  const seen = new Set<string>();
  return jsonLines(text).map((v, i) => {
    if (!isObj(v) || typeof v["id"] !== "string" || typeof v["unit"] !== "string")
      throw new Error(`truth line ${i + 1}: needs string id and unit`);
    if (seen.has(v["id"])) throw new Error(`truth: line ${v["id"]} repeated`);
    seen.add(v["id"]);
    return v as unknown as Truth;
  });
}

/**
 * System outputs: JSON lines in the scoring format, or the simple TSV
 * `id, metres[, accepted]` where metres are ranks split by `;` and ties
 * within a rank by `,`. Missing fields mean no answer.
 */
export function readOutputs(text: string): Output[] {
  const first = text.trimStart()[0];
  if (first === "{")
    return jsonLines(text).map((v, i) => {
      if (!isObj(v) || typeof v["id"] !== "string")
        throw new Error(`output line ${i + 1}: needs a string id`);
      return {
        id: v["id"],
        metres: (v["metres"] as string[][] | undefined) ?? [],
        accepted: acceptance(v["accepted"], v["id"]),
        reading: (v["reading"] as ReadingOut | undefined) ?? null,
        readings: (v["readings"] as ReadingOut[] | undefined) ?? [],
        word: typeof v["word"] === "number" ? v["word"] : null,
        near: (v["near"] as string[] | undefined) ?? [],
      };
    });
  const [head, ...rows] = text.replace(/\n$/u, "").split("\n");
  if (!head?.startsWith("id\tmetres"))
    throw new Error("outputs: TSV header must start with id, metres");
  return rows.map((r) => {
    const [id = "", metres = "", acc = ""] = r.split("\t");
    return {
      id,
      metres:
        metres === ""
          ? []
          : metres.split(";").map((g) =>
              g
                .split(",")
                .map((m) => m.trim())
                .filter((m) => m !== ""),
            ),
      accepted: acceptance(acc, id),
      reading: null,
      readings: [],
      word: null,
      near: [],
    };
  });
}

type Metres = ReadonlyMap<string, string>;

/** Pairs each truth line with its output; errors on outputs for unknown lines and on unknown metres. */
function join(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families?: Metres,
): Map<string, Output> {
  const ids = new Set(truth.map((t) => t.id));
  const byId = new Map<string, Output>();
  for (const o of outputs) {
    if (!ids.has(o.id)) throw new Error(`output for line ${o.id}, which is not in the truth file`);
    if (byId.has(o.id)) throw new Error(`two outputs for line ${o.id}`);
    if (families !== undefined)
      for (const m of [...o.metres.flat(), ...o.near, ...(o.reading ? [o.reading.metre] : [])])
        if (!families.has(m)) throw new Error(`line ${o.id}: metre ${m} is not in the catalogue`);
    byId.set(o.id, o);
  }
  return byId;
}

function scoreLines(
  truth: readonly Truth[],
  outputs: readonly Output[],
  keep: (t: Truth) => boolean,
  score: (t: Truth, o: Output) => { score: number; answered: boolean },
  families?: Metres,
): LineScore[] {
  const byId = join(truth, outputs, families);
  return truth.filter(keep).map((t) => {
    const o = byId.get(t.id);
    const s = o === undefined ? { score: 0, answered: false } : score(t, o);
    return { id: t.id, unit: t.unit, ...s };
  });
}

/**
 * BM-ACC-01 (and BM-ACC-02 on poem-level files): the share of the
 * top-ranked group that is in the label's family (or is the label's metre,
 * with `exact`). Lines labelled irregular are not scored.
 */
export function acc01(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families: Metres,
  opts: { readonly exact?: boolean } = {},
): LineScore[] {
  const fam = (m: string): string => families.get(m) ?? `?${m}`;
  return scoreLines(
    truth,
    outputs,
    (t) => typeof t.metre === "string",
    (t, o) => {
      const top = o.metres[0] ?? [];
      if (top.length === 0) return { score: 0, answered: false };
      const want = t.metre ?? "";
      const hit = top.filter((m) => (opts.exact ? m === want : fam(m) === fam(want))).length;
      return { score: hit / top.length, answered: true };
    },
    families,
  );
}

const sameWeights = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((w, i) => w === b[i]);

/** BM-ACC-09: the first-ranked reading has every word's golden weights, in the golden metre. */
export function acc09(truth: readonly Truth[], outputs: readonly Output[]): LineScore[] {
  return scoreLines(
    truth,
    outputs,
    (t) => t.weights !== undefined && typeof t.metre === "string",
    (t, o) =>
      o.reading === null
        ? { score: 0, answered: false }
        : {
            score:
              o.reading.metre === t.metre && sameWeights(o.reading.weights, t.weights ?? [])
                ? 1
                : 0,
            answered: true,
          },
  );
}

/** BM-ACC-10: the golden reading is among the readings shown (the first included). */
export function acc10(truth: readonly Truth[], outputs: readonly Output[]): LineScore[] {
  return scoreLines(
    truth,
    outputs,
    (t) => t.weights !== undefined && typeof t.metre === "string",
    (t, o) => {
      const all = [...(o.reading ? [o.reading] : []), ...o.readings];
      if (all.length === 0) return { score: 0, answered: false };
      return {
        score: all.some((r) => r.metre === t.metre && sameWeights(r.weights, t.weights ?? []))
          ? 1
          : 0,
        answered: true,
      };
    },
  );
}

/** BM-ACC-07: accepted means `fits`; with `notSure`, also `notSure`. No answer is not accepted. */
export function acc07(
  truth: readonly Truth[],
  outputs: readonly Output[],
  opts: { readonly notSure?: boolean } = {},
): LineScore[] {
  return scoreLines(
    truth,
    outputs,
    () => true,
    (_t, o) =>
      o.accepted === null
        ? { score: 0, answered: false }
        : {
            score:
              o.accepted === "fits" || (opts.notSure === true && o.accepted === "notSure") ? 1 : 0,
            answered: true,
          },
  );
}

/** BM-ACC-05 word rank 1: the word named first is the corrupted one; for a drop, either neighbour of the gap. */
export function acc05word(truth: readonly Truth[], outputs: readonly Output[]): LineScore[] {
  return scoreLines(
    truth,
    outputs,
    (t) => t.broken !== undefined,
    (t, o) => {
      if (o.word === null) return { score: 0, answered: false };
      const b = t.broken ?? { op: "replace", word: -1 };
      const ok = b.op === "drop" ? o.word === b.word - 1 || o.word === b.word : o.word === b.word;
      return { score: ok ? 1 : 0, answered: true };
    },
  );
}

/** BM-ACC-05 top-3 metre: the true metre's family is among the families of the three nearest. */
export function acc05top3(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families: Metres,
): LineScore[] {
  return scoreLines(
    truth,
    outputs,
    (t) => t.broken !== undefined && typeof t.metre === "string",
    (t, o) => {
      if (o.near.length === 0) return { score: 0, answered: false };
      const want = families.get(t.metre ?? "");
      return {
        score: o.near.slice(0, 3).some((m) => families.get(m) === want) ? 1 : 0,
        answered: true,
      };
    },
    families,
  );
}

/** Lines correct (partial credit summed), lines scored, the rate, and how many had no answer. */
export function summary(scores: readonly LineScore[]): {
  correct: number;
  n: number;
  rate: number;
  noAnswer: number;
} {
  const correct = scores.reduce((a, s) => a + s.score, 0);
  return {
    correct,
    n: scores.length,
    rate: scores.length === 0 ? Number.NaN : correct / scores.length,
    noAnswer: scores.filter((s) => !s.answered).length,
  };
}

// --- Zihaf's result schema (App. A) ----------------------------------------

interface ZMatch {
  readonly metreId: string;
  readonly cost: number;
  readonly path?: readonly number[] | null;
  readonly weights?: string | null;
}
interface ZLine {
  readonly level: string;
  readonly words: readonly { readonly readings: readonly { readonly weights: string }[] }[];
  readonly matches: readonly ZMatch[];
}

/** Per-word realised weights: the line's weights cut by the length of each word's chosen reading. */
function wordWeights(line: ZLine, m: ZMatch): string[] | null {
  if (!m.path || m.weights === null || m.weights === undefined) return null;
  const out: string[] = [];
  let at = 0;
  for (const [i, r] of m.path.entries()) {
    const len = line.words[i]?.readings[r]?.weights.length;
    if (len === undefined) return null;
    out.push(m.weights.slice(at, at + len));
    at += len;
  }
  return at === m.weights.length ? out : null;
}

/**
 * A LineResult as an output: metres grouped by cost, the matches of least
 * cost forming the top group (a tie); the first match's reading is the
 * first-ranked one. Accepted: `fits` → fits, `notSure` → notSure, else no.
 */
export function fromLineResult(id: string, value: unknown): Output {
  const line = value as ZLine;
  const metres: string[][] = [];
  let last: number | undefined;
  for (const m of line.matches) {
    if (last !== undefined && m.cost === last) metres.at(-1)?.push(m.metreId);
    else metres.push([m.metreId]);
    last = m.cost;
  }
  const readings: ReadingOut[] = [];
  for (const m of line.matches) {
    const w = wordWeights(line, m);
    if (w !== null) readings.push({ metre: m.metreId, weights: w });
  }
  const firstMatch = line.matches[0];
  const firstW = firstMatch === undefined ? null : wordWeights(line, firstMatch);
  return {
    id,
    metres,
    accepted: line.level === "fits" ? "fits" : line.level === "notSure" ? "notSure" : "no",
    reading:
      firstMatch !== undefined && firstW !== null
        ? { metre: firstMatch.metreId, weights: firstW }
        : null,
    readings,
    word: null,
    near: [],
  };
}

/**
 * An IslahResult as an output: the line's scan as above, plus the word the
 * first candidate names first (its typo word, else its first deviation's)
 * and the candidates' metres in order.
 */
export function fromIslahResult(id: string, value: unknown): Output {
  const r = value as {
    readonly line: unknown;
    readonly candidates: readonly {
      readonly metreId: string;
      readonly typo?: { readonly word: number } | null;
      readonly deviations?: readonly { readonly word: number }[];
    }[];
  };
  const c = r.candidates[0];
  const word = c === undefined ? null : (c.typo?.word ?? c.deviations?.[0]?.word ?? null);
  return { ...fromLineResult(id, r.line), word, near: r.candidates.map((x) => x.metreId) };
}
