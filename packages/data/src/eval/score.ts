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

/** Text without a byte-order mark and with LF line ends. */
const clean = (text: string): string => text.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");

const jsonLines = (text: string): unknown[] =>
  clean(text)
    .split("\n")
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.trim() !== "")
    .map(({ l, i }) => {
      try {
        return JSON.parse(l) as unknown;
      } catch {
        throw new Error(`line ${i + 1}: not JSON`);
      }
    });

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
const isIndex = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const OPS = new Set<string>(["drop", "add", "replace"]);

/**
 * A truth file: JSON lines with `id`, `unit` and, as the test set needs,
 * `metre` (a catalogue ID, or null for an irregular line), `weights` (one
 * string per word) and `broken` (`op`, `word`). A field of the wrong shape
 * is an error; a missing one is an error only for a metric that needs it.
 */
export function readTruth(text: string): Truth[] {
  const seen = new Set<string>();
  return jsonLines(text).map((v, i) => {
    const at = `truth line ${i + 1}`;
    if (
      !isObj(v) ||
      typeof v["id"] !== "string" ||
      v["id"] === "" ||
      typeof v["unit"] !== "string" ||
      v["unit"] === ""
    )
      throw new Error(`${at}: needs string id and unit`);
    const id = v["id"];
    if (seen.has(id)) throw new Error(`truth: line ${id} repeated`);
    seen.add(id);
    const t: { -readonly [K in keyof Truth]: Truth[K] } = { id, unit: v["unit"] };
    if ("metre" in v) {
      const m = v["metre"];
      if (m !== null && (typeof m !== "string" || m === ""))
        throw new Error(`${at}: metre must be a catalogue ID or null`);
      t.metre = m;
    }
    if ("weights" in v) {
      if (!isStrings(v["weights"]) || v["weights"].some((w) => !/^[-=]+$/u.test(w)))
        throw new Error(`${at}: weights must be one string of - and = per word`);
      t.weights = v["weights"];
    }
    if ("broken" in v) {
      const b = v["broken"];
      if (!isObj(b) || typeof b["op"] !== "string" || !OPS.has(b["op"]) || !isIndex(b["word"]))
        throw new Error(`${at}: broken must be {op: drop|add|replace, word: index}`);
      t.broken = { op: b["op"] as "drop" | "add" | "replace", word: b["word"] };
    }
    return t;
  });
}

function readingOf(v: unknown, at: string): ReadingOut {
  if (!isObj(v) || typeof v["metre"] !== "string" || !isStrings(v["weights"]))
    throw new Error(`${at}: a reading needs metre and weights (strings)`);
  return { metre: v["metre"], weights: v["weights"] };
}

/**
 * System outputs: JSON lines in the scoring format, or the simple TSV
 * `id, metres[, accepted]` where metres are ranks split by `;` and ties
 * within a rank by `,`. Missing fields mean no answer; a field of the wrong
 * shape is an error.
 */
export function readOutputs(text: string): Output[] {
  const body = clean(text);
  if (body.trimStart().startsWith("{"))
    return jsonLines(body).map((v, i) => {
      const at = `output line ${i + 1}`;
      if (!isObj(v) || typeof v["id"] !== "string" || v["id"] === "")
        throw new Error(`${at}: needs a string id`);
      const metres = v["metres"] ?? [];
      if (!Array.isArray(metres) || !metres.every(isStrings))
        throw new Error(`${at}: metres must be a list of ranks, each a list of metre IDs`);
      const near = v["near"] ?? [];
      if (!isStrings(near)) throw new Error(`${at}: near must be a list of metre IDs`);
      const readings = v["readings"] ?? [];
      if (!Array.isArray(readings)) throw new Error(`${at}: readings must be a list`);
      const word = v["word"] ?? null;
      if (word !== null && !isIndex(word)) throw new Error(`${at}: word must be an index`);
      return {
        id: v["id"],
        metres: metres.filter((g) => g.length > 0),
        accepted: acceptance(v["accepted"], v["id"]),
        reading:
          v["reading"] === undefined || v["reading"] === null ? null : readingOf(v["reading"], at),
        readings: readings.map((r) => readingOf(r, at)),
        word,
        near,
      };
    });
  const [head, ...rows] = body.split("\n").filter((l) => l.trim() !== "");
  if (!head?.startsWith("id\tmetres"))
    throw new Error("outputs: TSV header must start with id, metres");
  return rows.map((r, i) => {
    const [id = "", metres = "", acc = ""] = r.split("\t");
    if (id === "") throw new Error(`outputs: row ${i + 2} has no id`);
    return {
      id,
      metres:
        metres === ""
          ? []
          : metres
              .split(";")
              .map((g) =>
                g
                  .split(",")
                  .map((m) => m.trim())
                  .filter((m) => m !== ""),
              )
              .filter((g) => g.length > 0),
      accepted: acceptance(acc.trim(), id),
      reading: null,
      readings: [],
      word: null,
      near: [],
    };
  });
}

/** Every metre named by the truth or an output is a catalogue ID (§10: never guessed by the scorer). */
export function checkMetres(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families: ReadonlyMap<string, string>,
): void {
  for (const t of truth)
    if (typeof t.metre === "string" && !families.has(t.metre))
      throw new Error(`truth line ${t.id}: metre ${t.metre} is not in the catalogue`);
  for (const o of outputs)
    for (const m of [
      ...o.metres.flat(),
      ...o.near,
      ...(o.reading ? [o.reading.metre] : []),
      ...o.readings.map((r) => r.metre),
    ])
      if (!families.has(m)) throw new Error(`line ${o.id}: metre ${m} is not in the catalogue`);
}

/** The field a metric needs, on every truth line: missing it is an error, never a silently smaller test set. */
function need(
  truth: readonly Truth[],
  field: "metre" | "weights" | "broken",
  metric: string,
): void {
  for (const t of truth)
    if (t[field] === undefined) throw new Error(`${metric}: truth line ${t.id} has no ${field}`);
}

type Metres = ReadonlyMap<string, string>;

/** Pairs each truth line with its output; errors on outputs for unknown lines and on unknown metres. */
function join(
  truth: readonly Truth[],
  outputs: readonly Output[],
  families?: Metres,
): Map<string, Output> {
  const ids = new Set(truth.map((t) => t.id));
  if (families !== undefined) checkMetres(truth, outputs, families);
  const byId = new Map<string, Output>();
  for (const o of outputs) {
    if (!ids.has(o.id)) throw new Error(`output for line ${o.id}, which is not in the truth file`);
    if (byId.has(o.id)) throw new Error(`two outputs for line ${o.id}`);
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
  need(truth, "metre", "acc01");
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
  need(truth, "metre", "acc09");
  need(truth, "weights", "acc09");
  return scoreLines(
    truth,
    outputs,
    (t) => typeof t.metre === "string",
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
  need(truth, "metre", "acc10");
  need(truth, "weights", "acc10");
  return scoreLines(
    truth,
    outputs,
    (t) => typeof t.metre === "string",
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
  need(truth, "broken", "acc05word");
  return scoreLines(
    truth,
    outputs,
    () => true,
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
  need(truth, "broken", "acc05top3");
  need(truth, "metre", "acc05top3");
  return scoreLines(
    truth,
    outputs,
    (t) => typeof t.metre === "string",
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
  readonly variant?: string;
  readonly spans?: readonly { readonly start: number; readonly end: number }[] | null;
}
interface ZLine {
  readonly level: string;
  readonly words: readonly { readonly readings: readonly { readonly weights: string }[] }[];
  readonly matches: readonly ZMatch[];
}

/** Metre ID → pattern in the catalogue's notation (`/` between feet, `+` at a caesura). */
export type MetrePatterns = ReadonlyMap<string, string>;

/**
 * The match's weights as its metre reads them: each `x` (a syllable the word
 * allows either way) takes the weight of its place in the metre's pattern,
 * with the extra final short (R-MTR-002) or the short at the caesura
 * (R-MTR-003) when the match's variant has one. The pattern, not the match's
 * feet, since the feet do not yet allow for a caesura short (#222). A Hindi
 * or zamzama metre (a long may be two shorts, R-MTR-020) keeps its `x`, so
 * such a match never has the golden weights.
 */
function realised(m: ZMatch, patterns: MetrePatterns): string {
  const weights = m.weights ?? "";
  const pattern = patterns.get(m.metreId);
  if (pattern === undefined) throw new Error(`unknown metre ${m.metreId}`);
  const v = m.variant ?? "base";
  const place = (
    pattern.replaceAll("+", v === "caesuraShort" || v === "both" ? "-" : "") +
    (v === "finalShort" || v === "both" ? "-" : "")
  ).replaceAll("/", "");
  // A Hindi pattern, with its `(=)`, never has the weights' length.
  if (place.length !== weights.length) return weights;
  return weights
    .split("")
    .map((c, i) => (c === "x" ? (place[i] ?? c) : c))
    .join("");
}

/**
 * Per-word weights: the realised weights cut by each word's span (R-MTR-070),
 * which counts what cross-word rules add or take (an izafat's syllable);
 * without spans, by the length of each word's chosen reading.
 */
function wordWeights(line: ZLine, m: ZMatch, patterns: MetrePatterns): string[] | null {
  if (!m.path || m.weights === null || m.weights === undefined) return null;
  const weights = realised(m, patterns);
  if (m.spans !== null && m.spans !== undefined) {
    const tiled = m.spans.every((s, i) => s.start === (m.spans?.[i - 1]?.end ?? 0));
    return tiled && m.spans.at(-1)?.end === weights.length
      ? m.spans.map((s) => weights.slice(s.start, s.end))
      : null;
  }
  const out: string[] = [];
  let at = 0;
  for (const [i, r] of m.path.entries()) {
    const len = line.words[i]?.readings[r]?.weights.length;
    if (len === undefined) return null;
    out.push(weights.slice(at, at + len));
    at += len;
  }
  return at === weights.length ? out : null;
}

/**
 * A LineResult as an output: metres grouped by cost, the matches of least
 * cost forming the top group (a tie); the reading of the first match of
 * least cost is the first-ranked one. Accepted: `fits` → fits, `notSure` →
 * notSure, `notChecked` → no answer, `noFit` → no.
 */
export function fromLineResult(id: string, value: unknown, patterns: MetrePatterns): Output {
  const line = value as ZLine;
  // Grouped by cost, cheapest first, whatever order the matches come in;
  // the parity profile gives every match cost 0, so its list is one tie.
  const metres: string[][] = [];
  const costs = [...new Set(line.matches.map((m) => m.cost))].toSorted((x, y) => x - y);
  for (const c of costs)
    metres.push(line.matches.filter((m) => m.cost === c).map((m) => m.metreId));
  const readings: ReadingOut[] = [];
  for (const m of line.matches) {
    const w = wordWeights(line, m, patterns);
    if (w !== null) readings.push({ metre: m.metreId, weights: w });
  }
  const least = costs[0];
  const firstMatch = line.matches.find((m) => m.cost === least);
  const firstW = firstMatch === undefined ? null : wordWeights(line, firstMatch, patterns);
  return {
    id,
    metres,
    // notChecked: the engine declined (an unknown word, nothing to scan), so no answer (§4).
    accepted:
      line.level === "fits"
        ? "fits"
        : line.level === "notSure"
          ? "notSure"
          : line.level === "notChecked"
            ? null
            : "no",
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
export function fromIslahResult(id: string, value: unknown, patterns: MetrePatterns): Output {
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
  return {
    ...fromLineResult(id, r.line, patterns),
    word,
    near: r.candidates.map((x) => x.metreId),
  };
}
