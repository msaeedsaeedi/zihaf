// SPDX-License-Identifier: GPL-2.0-only
// Metrics of the evaluation protocol (docs/evidence/eval-protocol.md §4) on
// hand-made outputs whose scores are worked out by hand: partial credit,
// no answer, the dropped-word case, and the input formats.

import { describe, expect, test } from "bun:test";
import {
  acc01,
  acc05top3,
  acc05word,
  acc07,
  acc09,
  acc10,
  fromIslahResult,
  fromLineResult,
  type Output,
  readOutputs,
  readTruth,
  summary,
  type Truth,
} from "../src/eval/index.ts";

// Two families: r (r1, r2) and h (h1).
const families = new Map([
  ["r1", "r"],
  ["r2", "r"],
  ["h1", "h"],
]);
const out = (o: Partial<Output> & { id: string }): Output => ({
  metres: [],
  accepted: null,
  reading: null,
  readings: [],
  word: null,
  near: [],
  ...o,
});

describe("BM-ACC-01, top-1 metre", () => {
  const truth: Truth[] = [
    { id: "a", unit: "p", metre: "r1" },
    { id: "b", unit: "p", metre: "r1" },
    { id: "c", unit: "q", metre: "h1" },
    { id: "d", unit: "q", metre: "h1" },
    { id: "e", unit: "q", metre: null }, // irregular: not scored
  ];
  const outputs = [
    out({ id: "a", metres: [["r2"], ["h1"]] }), // same family: 1
    out({ id: "b", metres: [["r1", "h1"]] }), // tie at the top, one of two in family: 0.5
    out({ id: "c", metres: [["r1", "r2", "h1"]] }), // unranked list of three: 1/3
    // d: no output at all → no answer, 0
    out({ id: "e", metres: [["r1"]] }),
  ];
  test("family level, with partial credit for ties and zero for no answer", () => {
    const s = acc01(truth, outputs, families);
    expect(s.map((x) => [x.id, x.score])).toEqual([
      ["a", 1],
      ["b", 0.5],
      ["c", 1 / 3],
      ["d", 0],
    ]);
    expect(summary(s)).toEqual({
      correct: 1 + 0.5 + 1 / 3,
      n: 4,
      rate: (1 + 0.5 + 1 / 3) / 4,
      noAnswer: 1,
    });
  });
  test("exact metre, the secondary number", () => {
    expect(acc01(truth, outputs, families, { exact: true }).map((x) => x.score)).toEqual([
      0,
      0.5,
      1 / 3,
      0,
    ]);
  });
  test("a metre outside the catalogue is an error, not a silent miss", () => {
    expect(() => acc01(truth, [out({ id: "a", metres: [["zz"]] })], families)).toThrow("zz");
  });
  test("an output for a line not in the truth file is an error", () => {
    expect(() => acc01(truth, [out({ id: "nope", metres: [["r1"]] })], families)).toThrow("nope");
  });
});

describe("BM-ACC-09 and BM-ACC-10, full-line taqti and reading recall", () => {
  const truth: Truth[] = [
    { id: "a", unit: "p", metre: "r1", weights: ["=-", "=="] },
    { id: "b", unit: "p", metre: "r1", weights: ["=-", "=="] },
    { id: "c", unit: "p", metre: "r1", weights: ["=-", "=="] },
    { id: "d", unit: "p", metre: "r1", weights: ["=-", "=="] },
  ];
  const outputs = [
    out({ id: "a", reading: { metre: "r1", weights: ["=-", "=="] } }), // right
    out({
      id: "b",
      reading: { metre: "r2", weights: ["=-", "=="] }, // right weights, wrong metre
      readings: [
        { metre: "r2", weights: ["=-", "=="] },
        { metre: "r1", weights: ["=-", "=="] },
      ],
    }),
    out({ id: "c", reading: { metre: "r1", weights: ["=--", "="] } }), // same line weights, split differently
    out({ id: "d" }), // no reading
  ];
  test("every syllable and the metre; another split of the same weights is wrong", () => {
    expect(acc09(truth, outputs).map((x) => x.score)).toEqual([1, 0, 0, 0]);
  });
  test("recall: the golden reading among those shown, the first reading included", () => {
    expect(acc10(truth, outputs).map((x) => x.score)).toEqual([1, 1, 0, 0]);
  });
});

describe("BM-ACC-07, acceptance", () => {
  const truth: Truth[] = ["a", "b", "c", "d"].map((id) => ({ id, unit: "p" }));
  const outputs = [
    out({ id: "a", accepted: "fits" }),
    out({ id: "b", accepted: "notSure" }),
    out({ id: "c", accepted: "no" }),
  ];
  test("fits only; not sure and no answer are not accepted", () => {
    expect(acc07(truth, outputs).map((x) => x.score)).toEqual([1, 0, 0, 0]);
  });
  test("fits or not sure, the second number", () => {
    expect(acc07(truth, outputs, { notSure: true }).map((x) => x.score)).toEqual([1, 1, 0, 0]);
  });
});

describe("BM-ACC-05, islah", () => {
  const truth: Truth[] = [
    { id: "rep", unit: "p", metre: "r1", broken: { op: "replace", word: 2 } },
    { id: "add", unit: "p", metre: "r1", broken: { op: "add", word: 0 } },
    { id: "drop", unit: "p", metre: "h1", broken: { op: "drop", word: 3 } },
    { id: "drop2", unit: "p", metre: "h1", broken: { op: "drop", word: 3 } },
    { id: "drop3", unit: "p", metre: "h1", broken: { op: "drop", word: 3 } },
    { id: "none", unit: "p", metre: "h1", broken: { op: "replace", word: 1 } },
  ];
  const outputs = [
    out({ id: "rep", word: 2, near: ["r2", "h1"] }),
    out({ id: "add", word: 1, near: ["h1", "h1", "h1", "r1"] }),
    out({ id: "drop", word: 2, near: ["r1"] }), // left of the gap
    out({ id: "drop2", word: 3 }), // right of the gap
    out({ id: "drop3", word: 4 }), // not a neighbour
  ];
  test("word rank 1; for a dropped word either neighbour of the gap counts", () => {
    expect(acc05word(truth, outputs).map((x) => [x.id, x.score])).toEqual([
      ["rep", 1],
      ["add", 0],
      ["drop", 1],
      ["drop2", 1],
      ["drop3", 0],
      ["none", 0],
    ]);
  });
  test("top-3 metre: the true family among the first three nearest", () => {
    expect(acc05top3(truth, outputs, families).map((x) => x.score)).toEqual([1, 0, 0, 0, 0, 0]);
  });
});

describe("input formats", () => {
  test("truth JSONL; a line without a unit is an error", () => {
    expect(readTruth('{"id":"a","unit":"p","metre":"r1"}\n')).toEqual([
      { id: "a", unit: "p", metre: "r1" },
    ]);
    expect(() => readTruth('{"id":"a"}\n')).toThrow("unit");
  });
  test("a repeated line ID is an error", () => {
    expect(() => readTruth('{"id":"a","unit":"p"}\n{"id":"a","unit":"p"}\n')).toThrow("a");
  });
  test("simple metre-per-line TSV: ';' between ranks, ',' within a tie, empty for no answer", () => {
    const o = readOutputs("id\tmetres\taccepted\na\tr1,r2;h1\tfits\nb\t\t\n");
    expect(o).toEqual([
      out({ id: "a", metres: [["r1", "r2"], ["h1"]], accepted: "fits" }),
      out({ id: "b" }),
    ]);
  });
  test("JSONL in the scoring format", () => {
    expect(readOutputs('{"id":"a","metres":[["r1"]],"accepted":"no"}\n')).toEqual([
      out({ id: "a", metres: [["r1"]], accepted: "no" }),
    ]);
  });
  test("an unknown acceptance value is an error", () => {
    expect(() => readOutputs("id\tmetres\taccepted\na\tr1\tyes\n")).toThrow('"yes"');
  });
});

describe("Zihaf's result schema", () => {
  const word = (w: string[]): object => ({ readings: w.map((weights) => ({ weights })) });
  const match = (
    metreId: string,
    cost: number,
    path: number[] | null,
    weights: string | null,
  ): object => ({
    metreId,
    cost,
    path,
    weights,
  });
  test("ties at the top are matches of equal least cost; the first match gives the reading", () => {
    const line = {
      level: "fits",
      words: [word(["=-", "=="]), word(["==", "x"])],
      matches: [
        match("r1", 0.5, [0, 1], "=-="),
        match("h1", 0.5, [1, 1], "==="),
        match("r2", 2, null, null),
      ],
    };
    const o = fromLineResult("a", line);
    expect(o.metres).toEqual([["r1", "h1"], ["r2"]]);
    expect(o.accepted).toBe("fits");
    // Per-word weights are the line's realised weights cut by each chosen reading's length.
    expect(o.reading).toEqual({ metre: "r1", weights: ["=-", "="] });
    expect(o.readings).toEqual([
      { metre: "r1", weights: ["=-", "="] },
      { metre: "h1", weights: ["==", "="] },
    ]);
  });
  test("noFit and notChecked are not accepted", () => {
    expect(fromLineResult("a", { level: "noFit", words: [], matches: [] }).accepted).toBe("no");
    expect(fromLineResult("a", { level: "notChecked", words: [], matches: [] }).accepted).toBe(
      "no",
    );
  });
  test("islah: the first candidate's typo word, else its first deviation; near metres in order", () => {
    const islah = (c: object[]): object => ({
      line: { level: "noFit", words: [], matches: [] },
      candidates: c,
    });
    const cand = (metreId: string, typo: number | null, devs: number[]): object => ({
      metreId,
      typo: typo === null ? null : { word: typo, spelling: "" },
      deviations: devs.map((w) => ({ word: w })),
    });
    expect(fromIslahResult("a", islah([cand("r1", 4, [1]), cand("h1", null, [])]))).toMatchObject({
      word: 4,
      near: ["r1", "h1"],
    });
    expect(fromIslahResult("a", islah([cand("r1", null, [2, 0])])).word).toBe(2);
    expect(fromIslahResult("a", islah([])).word).toBeNull();
  });
});
