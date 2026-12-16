// SPDX-License-Identifier: GPL-2.0-only
// The words batch's import (WP-QA-06, #116): on made-up rows, and the
// committed answers against the weights the engine gives the committed rows.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { keyReadings, readLexicon } from "@zihaf/data/lexicon";
import { engine, ROOT } from "../src/data.ts";
import { importWords, readAnswers } from "../src/import.ts";

const LIST =
  "code\tnumber\tref\tcandidate\nW-001\t1\tn:1 n:2\t12\nW-002\t2\tn:4\t22\nW-003\t3\tn:5\t2\n";
const HEAD =
  "# reviewer\tA. Reviewer\tdate\t2026-12-20\n" +
  "number\tcode\tref\tcandidate\tchoice\tcorrected\tnote\n";
const row = (id: string) => `${id}\tx\tDict p. 1; not yet reviewed (WP-DAT-07)`;
const files = () =>
  new Map([
    ["a.tsv", [row("n:1"), "m:9\tx\t", row("n:4"), ""].join("\n")],
    ["b.tsv", [row("n:2"), ""].join("\n")],
    ["c.tsv", [row("n:5"), row("n:14"), ""].join("\n")],
  ]);

describe("WP-QA-06: importing the words batch", () => {
  test("a confirmation marks every row of the question, and no other row", () => {
    const { changed, byHand } = importWords(
      readAnswers(`${HEAD}1\tW-001\tn:1 n:2\t12\tconfirm\t\t\n`, LIST),
      files(),
    );
    const done = (id: string) => `${id}\tx\tDict p. 1; checked: add (A. Reviewer, 2026-12-20)`;
    expect([...changed]).toEqual([
      ["a.tsv", [done("n:1"), "m:9\tx\t", row("n:4"), ""].join("\n")],
      ["b.tsv", [done("n:2"), ""].join("\n")],
    ]);
    expect(byHand).toEqual([]);
  });

  test("C-08: unsure, or a note alone, leaves the row unreviewed", () => {
    const sheet = readAnswers(
      `${HEAD}2\tW-002\tn:4\t22\tunsure\t\t\n3\tW-003\tn:5\t2\t\t\tremark\n`,
      LIST,
    );
    expect(importWords(sheet, files())).toEqual({ changed: new Map(), byHand: [] });
  });

  test("a correction is listed until the row is edited or removed by hand", () => {
    const sheet = readAnswers(`${HEAD}2\tW-002\tn:4\t22\tcorrect\t21\t\n`, LIST);
    expect(importWords(sheet, files())).toEqual({ changed: new Map(), byHand: ["W-002 n:4: 21"] });
    expect(importWords(sheet, new Map([["a.tsv", "m:9\tx\t\n"]])).byHand).toEqual([]);
  });

  test("a confirmed row missing from the lexicon is an error", () => {
    const sheet = readAnswers(`${HEAD}2\tW-002\tn:4\t22\tconfirm\t\t\n`, LIST);
    expect(() => importWords(sheet, new Map())).toThrow("W-002: no lexicon row n:4");
  });

  test.each([
    ["another row than was sent", "2\tW-002\tn:5\t22\tconfirm\t\t", "not as sent"],
    ["another candidate than was sent", "2\tW-002\tn:4\t21\tconfirm\t\t", "not as sent"],
    ["a code from another batch", "1\tG-001\tn:4\t22\tconfirm\t\t", "not as sent"],
    ["a choice that does not exist", "2\tW-002\tn:4\t22\tyes\t\t", "unknown choice"],
    ["a correction without a weight", "2\tW-002\tn:4\t22\tcorrect\t\t", "gives a weight"],
    ["a correction that is not a weight", "2\tW-002\tn:4\t22\tcorrect\t=-\t", "gives a weight"],
    ["a confirmation with a weight", "2\tW-002\tn:4\t22\tconfirm\t21\t", "gives a weight"],
  ])("%s is an error", (_, line, message) => {
    expect(() => readAnswers(`${HEAD}${line}\n`, LIST)).toThrow(message);
  });

  test("the same question answered twice, and a file naming nobody, are errors", () => {
    const l = "2\tW-002\tn:4\t22\tconfirm\t\t\n";
    expect(() => readAnswers(`${HEAD}${l}${l}`, LIST)).toThrow("answered twice");
    expect(() => readAnswers(HEAD.replace("A. Reviewer", "") + l, LIST)).toThrow("reviewer");
    expect(() => readAnswers(HEAD.replace("2026-12-20", "20 Dec") + l, LIST)).toThrow("date");
    for (const d of ["2026-13-45", "2026-02-31"])
      expect(() => readAnswers(HEAD.replace("2026-12-20", d) + l, LIST)).toThrow("no such date");
  });
});

describe("WP-QA-06: the answers of 13 December 2026, imported", () => {
  const read = (p: string) => readFileSync(join(ROOT, "tools", "review", p), "utf8");
  const sheet = readAnswers(read("response/words.tsv"), read("batches/words.tsv"));
  const digits = (w: string) => w.replace(/[=x]/g, "2").replace(/-/g, "1");

  test("every row asked about was answered, and is confirmed but W-080", () => {
    expect(sheet.answers).toHaveLength(81);
    expect(sheet.answers.filter((a) => a.choice !== "confirm").map((a) => a.code)).toEqual([
      "W-080",
    ]);
  });

  test("each confirmed row says who checked it, and the engine weighs it as confirmed", async () => {
    const rows = await readLexicon(join(ROOT, "data", "lexicon"));
    const readings = keyReadings(rows);
    const confirmed = sheet.answers.filter((a) => a.choice === "confirm");
    for (const a of confirmed)
      for (const ref of a.refs) {
        const r = rows.find((x) => x.id === ref);
        expect(r?.note, ref).toEndWith(`checked: add (${sheet.reviewer}, ${sheet.date})`);
        const own = (readings.get(r?.key ?? "") ?? []).filter((x) => x.id === ref);
        expect(
          own.map((x) => digits(x.weight)),
          ref,
        ).toEqual([a.candidate]);
      }
    expect(rows.filter((r) => r.note.includes("not yet reviewed"))).toEqual([]);
  });

  test("R-LEX-030: W-080, ہوگئے is read as corrected, 212, and n:95 is gone", async () => {
    const rows = await readLexicon(join(ROOT, "data", "lexicon"));
    expect(rows.some((r) => r.id === "n:95")).toBe(false);
    expect(rows.filter((r) => r.key === "ہوگا").map((r) => r.id)).toEqual(["n:10"]);
    const word = (await engine()).scanLine("ہوگئے").words[0];
    expect(word?.readings.map((r) => digits(r.weights))).toEqual(["212"]);
  });
});
