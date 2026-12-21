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
  checkMetres,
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

describe("missing and malformed fields are errors, never a smaller test set", () => {
  test("a line without the field the metric needs", () => {
    const t = readTruth('{"id":"a","unit":"p","metre":"r1"}\n{"id":"b","unit":"p"}\n');
    expect(() => acc01(t, [], families)).toThrow("truth line b has no metre");
    expect(() => acc09(t.slice(0, 1), [])).toThrow("truth line a has no weights");
    expect(() => acc05word(t, [])).toThrow("broken");
  });
  test("fields of the wrong shape", () => {
    expect(() => readTruth('{"id":"a","unit":"p","metre":5}\n')).toThrow("metre");
    expect(() => readTruth('{"id":"a","unit":"p","weights":"=-"}\n')).toThrow("weights");
    expect(() => readTruth('{"id":"a","unit":"p","weights":["=x"]}\n')).toThrow("weights");
    expect(() => readTruth('{"id":"a","unit":"p","broken":{"op":"swap","word":1}}\n')).toThrow(
      "broken",
    );
    expect(() => readTruth('{"id":"a","unit":"p","broken":{"op":"drop","word":-1}}\n')).toThrow(
      "broken",
    );
    expect(() => readOutputs('{"id":"a","metres":["r1"]}\n')).toThrow("metres");
    expect(() => readOutputs('{"id":"a","metres":"r1"}\n')).toThrow("metres");
    expect(() => readOutputs('{"id":"a","reading":{"metre":"r1"}}\n')).toThrow("reading");
    expect(() => readOutputs('{"id":"a","word":1.5}\n')).toThrow("word");
  });
  test("a metre outside the catalogue, in the truth or in any output field, for every metric", () => {
    const t = readTruth('{"id":"a","unit":"p","metre":"r1","weights":["="]}\n');
    const bad = [out({ id: "a", reading: { metre: "ZZZ", weights: ["="] } })];
    expect(() => checkMetres(t, bad, families)).toThrow("ZZZ");
    expect(() =>
      checkMetres(readTruth('{"id":"a","unit":"p","metre":"r1x"}\n'), [], families),
    ).toThrow("r1x");
    expect(() =>
      checkMetres(t, [out({ id: "a", readings: [{ metre: "Q", weights: [] }] })], families),
    ).toThrow("Q");
  });
});

describe("input formats", () => {
  test("a byte-order mark, CRLF line ends and a trailing blank line are accepted", () => {
    expect(readOutputs('\uFEFF{"id":"a","accepted":"fits"}\r\n')).toEqual([
      out({ id: "a", accepted: "fits" }),
    ]);
    expect(readOutputs("id\tmetres\taccepted\r\na\tr1\tfits\r\n\r\n")).toEqual([
      out({ id: "a", metres: [["r1"]], accepted: "fits" }),
    ]);
    expect(readTruth('\uFEFF{"id":"a","unit":"p"}\r\n\r\n')).toEqual([{ id: "a", unit: "p" }]);
  });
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

// Metre ID → pattern, in the catalogue's notation; h1 is a Hindi metre.
const PATTERNS = new Map([
  ["r1", "-=/="],
  ["r2", "=="],
  ["r3", "=-+="],
  ["r4", "=-=-"],
  ["h1", "(=)/="],
]);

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
    const o = fromLineResult("a", line, PATTERNS);
    expect(o.metres).toEqual([["r1", "h1"], ["r2"]]);
    expect(o.accepted).toBe("fits");
    // Per-word weights are the line's realised weights cut by each chosen reading's length.
    expect(o.reading).toEqual({ metre: "r1", weights: ["=-", "="] });
    expect(o.readings).toEqual([
      { metre: "r1", weights: ["=-", "="] },
      { metre: "h1", weights: ["==", "="] },
    ]);
  });
  test("unsorted matches are grouped by cost; parity's all-zero costs make one tie", () => {
    const words = [word(["=-"]), word(["="])];
    const unsorted = {
      level: "fits",
      words,
      matches: [match("r2", 2, [0, 0], "=-="), match("h1", 1, [0, 0], "=-=")],
    };
    const o = fromLineResult("a", unsorted, PATTERNS);
    expect(o.metres).toEqual([["h1"], ["r2"]]);
    expect(o.reading?.metre).toBe("h1");
    const parity = {
      level: "fits",
      words,
      matches: [match("r1", 0, [0, 0], "=-="), match("h1", 0, [0, 0], "=-=")],
    };
    expect(fromLineResult("a", parity, PATTERNS).metres).toEqual([["r1", "h1"]]);
  });
  test("BM-ACC-09: each x takes the weight of its place in the metre", () => {
    // r1 is -= then =: the first x is under the short, the second under a long.
    const line = {
      level: "fits",
      words: [word(["x="]), word(["x"])],
      matches: [match("r1", 0, [0, 0], "x=x")],
    };
    expect(fromLineResult("a", line, PATTERNS).reading).toEqual({
      metre: "r1",
      weights: ["-=", "="],
    });
    const truth: Truth[] = [{ id: "a", unit: "p", metre: "r1", weights: ["-=", "="] }];
    expect(acc09(truth, [fromLineResult("a", line, PATTERNS)]).map((x) => x.score)).toEqual([1]);
  });

  test("BM-ACC-09: the extra final and caesura shorts are short; a Hindi metre keeps x", () => {
    const words = [word(["=="]), word(["x"])];
    const final = {
      level: "fits",
      words,
      matches: [{ ...match("r2", 0, [0, 0], "==x"), variant: "finalShort" }],
    };
    expect(fromLineResult("a", final, PATTERNS).reading?.weights).toEqual(["==", "-"]);
    // r3 =- + =: the short at its caesura is the third syllable.
    const caesura = {
      level: "fits",
      words: [word(["=-x"]), word(["x"])],
      matches: [{ ...match("r3", 0, [0, 0], "=-xx"), variant: "caesuraShort" }],
    };
    expect(fromLineResult("a", caesura, PATTERNS).reading?.weights).toEqual(["=--", "="]);
    // Without its variant the pattern is a syllable short, so nothing is settled.
    const base = { ...caesura, matches: [match("r3", 0, [0, 0], "=-xx")] };
    expect(fromLineResult("a", base, PATTERNS).reading?.weights).toEqual(["=-x", "x"]);
    // Even where the pattern's text has the weights' length.
    const even = {
      level: "fits",
      words: [word(["x="]), word(["x="])],
      matches: [match("h1", 0, [0, 0], "x=x=")],
    };
    expect(fromLineResult("a", even, PATTERNS).reading?.weights).toEqual(["x=", "x="]);
    const hindi = { level: "fits", words, matches: [match("h1", 0, [0, 0], "==x")] };
    expect(fromLineResult("a", hindi, PATTERNS).reading?.weights).toEqual(["==", "x"]);
    const truth: Truth[] = [{ id: "a", unit: "p", metre: "h1", weights: ["==", "="] }];
    expect(acc09(truth, [fromLineResult("a", hindi, PATTERNS)]).map((x) => x.score)).toEqual([0]);
  });

  test("BM-ACC-09: words are cut by their spans, which count an izafat's syllable", () => {
    // دلِ زار: the reading of دل is = alone; the izafat makes it =-.
    const line = {
      level: "fits",
      words: [word(["="]), word(["=-"])],
      matches: [
        {
          ...match("r4", 0, [0, 0], "=-=x"),
          spans: [
            { start: 0, end: 2 },
            { start: 2, end: 4 },
          ],
        },
      ],
    };
    expect(fromLineResult("a", line, PATTERNS).reading?.weights).toEqual(["=-", "=-"]);
    // Spans that do not tile the weights give no reading.
    const torn = { ...line, matches: [{ ...line.matches[0], spans: [{ start: 0, end: 2 }] }] };
    expect(fromLineResult("a", torn, PATTERNS).reading).toBeNull();
  });

  test("a metre the catalogue lacks stops the run", () => {
    const line = { level: "fits", words: [word(["x"])], matches: [match("nometre", 0, [0], "x")] };
    expect(() => fromLineResult("a", line, PATTERNS)).toThrow("unknown metre nometre");
  });

  test("noFit is not accepted; notChecked (the engine declined) is no answer", () => {
    expect(fromLineResult("a", { level: "noFit", words: [], matches: [] }, PATTERNS).accepted).toBe(
      "no",
    );
    expect(
      fromLineResult("a", { level: "notChecked", words: [], matches: [] }, PATTERNS).accepted,
    ).toBeNull();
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
    expect(
      fromIslahResult("a", islah([cand("r1", 4, [1]), cand("h1", null, [])]), PATTERNS),
    ).toMatchObject({
      word: 4,
      near: ["r1", "h1"],
    });
    expect(fromIslahResult("a", islah([cand("r1", null, [2, 0])]), PATTERNS).word).toBe(2);
    expect(fromIslahResult("a", islah([]), PATTERNS).word).toBeNull();
  });
});
