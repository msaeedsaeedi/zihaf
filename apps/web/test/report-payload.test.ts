// SPDX-License-Identifier: GPL-2.0-only
// The report form's payload (WP-WEB-08) against the Worker's own schema,
// on real engine results: the contract FR-REP-02 asks for.
import { beforeAll, describe, expect, test } from "bun:test";
import { createEngine, type Engine, type LineResult } from "@zihaf/engine";
import { MAX_BODY, ReportInput, ulid } from "@zihaf/worker/report";
import { loadArtefacts } from "../src/engine/loader.ts";
import {
  buildReport,
  expectedFor,
  expectedWeights,
  givenWeights,
  MAX_NOTE,
  MAX_REPORT_BYTES,
  outcome,
  REPORT_KINDS,
  type ReportChoice,
  reportBytes,
  reportNumber,
} from "../src/report/payload.ts";
import { BASE, fakeSite, LINES } from "./engine-fakes.ts";

let engine: Engine;
let results: LineResult[];
beforeAll(async () => {
  const site = await fakeSite();
  engine = createEngine((await loadArtefacts(BASE, { fetch: site.fetch })).artefacts);
  results = engine.scanPoem([...LINES, "یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا"]).lines;
});

// Long enough to stand for a real token (they run to about a thousand characters).
const TOKEN = "0.".padEnd(1200, "x");
const choice = (over: Partial<ReportChoice> = {}): ReportChoice => ({
  kind: "line",
  consent: false,
  word: null,
  expected: "",
  note: "",
  ...over,
});

describe("FR-REP-02: the payload is the Worker's contract", () => {
  test("every kind, with and without consent, parses with the Worker's schema", () => {
    for (const r of results)
      for (const kind of REPORT_KINDS)
        for (const consent of [false, true]) {
          const body = buildReport(
            r,
            choice({ kind, consent, word: r.words[0]?.surface ?? null, note: "یہ غلط ہے" }),
            TOKEN,
          );
          const parsed = ReportInput.safeParse(body);
          expect({ kind, consent, issues: parsed.error?.issues ?? [] }).toEqual({
            kind,
            consent,
            issues: [],
          });
        }
  });

  test("versions and the engine's result come with every report", () => {
    const r = results[0] as LineResult;
    const body = buildReport(r, choice(), TOKEN);
    expect(body.versions).toEqual(r.versions);
    expect(body.output.level).toBe(r.level);
    expect(body.output.matches.map((m) => m.metreId)).toEqual(
      r.matches.slice(0, 20).map((m) => m.metreId),
    );
    expect(body.output.words).toEqual(r.words.map((w) => w.readings.map((x) => x.weights)));
  });

  test("a weight or bahr of the user's own is not sent as the engine's answer", () => {
    const line = "دل ناداں تجھے ہوا کیا ہے";
    const free = engine.scanLine(line);
    const word = 2;
    const own = engine.scanLine(line, {}, [{ word, weights: "==" }]);
    expect(own.words[word]?.readings.at(-1)?.source).toBe("user");
    expect(givenWeights(own, word)).toBe("22");
    const open = engine.scanLine(line, {}, [{ word, weights: "=x-" }]);
    expect(givenWeights(open, word)).toBe("2x1");
    expect(expectedWeights(givenWeights(open, word))).toBe("=x-");
    expect(givenWeights(free, word)).toBe("");
    expect(givenWeights(own, null)).toBe("");
    const body = buildReport(own, choice({ kind: "word", word: "تجھے", expected: "==" }), TOKEN);
    expect(body.output.words).toEqual(free.words.map((w) => w.readings.map((r) => r.weights)));
    // Every match rests on the user's weight.
    expect(own.matches.length).toBeGreaterThan(0);
    expect(body.output.matches).toEqual([]);
    expect(ReportInput.safeParse(body).success).toBe(true);
    const bahr = engine.scanLine(line, { ownFeet: ["faailaatun", "mafaailun", "failun"] });
    expect(bahr.matches.map((m) => m.metreId)).toEqual(["own"]);
    expect(buildReport(bahr, choice(), TOKEN).output.matches).toEqual([]);
  });

  test("QR-10: without consent, nothing the reporter typed or scanned is sent", () => {
    for (const r of results) {
      const body = buildReport(
        r,
        choice({ kind: "word", word: r.words[1]?.surface ?? "دل", note: "a note", consent: false }),
        TOKEN,
      );
      const sent = JSON.stringify(body);
      expect(sent).not.toContain(r.input);
      // No word of the line, in any form, and no note.
      for (const w of r.words) expect(sent).not.toContain(w.surface);
      expect(sent).not.toContain("a note");
      expect(Object.keys(body).sort()).toEqual(
        ["consent", "kind", "output", "turnstile", "versions"].sort(),
      );
    }
  });

  test("with consent: the line, the chosen word and the note", () => {
    const r = results.at(-1) as LineResult;
    const body = buildReport(
      r,
      choice({ kind: "word", word: "ہماری", consent: true, note: "  قرأت  " }),
      TOKEN,
    );
    expect(body.text).toBe("یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا");
    expect(body.word).toBe("ہماری");
    expect(body.note).toBe("قرأت");
    // The word goes only with a word report; an empty note is left out.
    const line = buildReport(r, choice({ kind: "line", word: "تھی", consent: true }), TOKEN);
    expect("word" in line).toBe(false);
    expect("note" in line).toBe(false);
  });

  test("an expected metre may be any catalogue ID; expected weights as typed", () => {
    const r = results[0] as LineResult;
    for (const m of engine.metres()) {
      const body = buildReport(r, choice({ kind: "metre", expected: m.id }), TOKEN);
      expect({ id: m.id, ok: ReportInput.safeParse(body).success }).toEqual({ id: m.id, ok: true });
    }
    expect(expectedWeights(" 2 1 2 ")).toBe("= - =");
    expect(expectedWeights("=-x")).toBe("=-x");
    expect(expectedWeights("")).toBe("");
    expect(expectedWeights("فاعلن")).toBeNull();
    expect(expectedWeights("=-3")).toBeNull();
    const weights = buildReport(r, choice({ kind: "word", expected: "= - =" }), TOKEN);
    expect(ReportInput.safeParse(weights).success).toBe(true);
  });

  test("only the field shown for the kind is expected; a hidden one is not sent", () => {
    expect(expectedFor("word", " 2 1 ", "ramal")).toBe("= -");
    expect(expectedFor("line", "=-", "ramal")).toBe("ramal");
    expect(expectedFor("metre", "=-", "ramal")).toBe("ramal");
    expect(expectedFor("other", "=-", "ramal")).toBe("");
    expect(expectedFor("word", "فاعلن", "")).toBeNull();
  });

  test("the size limit is the Worker's, and a full note on a long line fits it", () => {
    expect(MAX_REPORT_BYTES).toBe(MAX_BODY);
    const longest = results.reduce((a, b) =>
      reportBytes(buildReport(b, choice(), TOKEN)) > reportBytes(buildReport(a, choice(), TOKEN))
        ? b
        : a,
    );
    const body = buildReport(
      longest,
      choice({
        kind: "word",
        word: "ی".repeat(150),
        consent: true,
        note: "ی".repeat(MAX_NOTE + 50),
      }),
      TOKEN,
    );
    expect([body.note?.length, body.word?.length]).toEqual([MAX_NOTE, 100]);
    expect(ReportInput.safeParse(body).success).toBe(true);
    expect(reportBytes(body)).toBeLessThanOrEqual(MAX_BODY);
    expect(reportBytes(body)).toBe(new TextEncoder().encode(JSON.stringify(body)).byteLength);
  });

  test("each answer of the Worker has its own message", () => {
    expect([201, 400, 403, 413, 429, 503, 500].map(outcome)).toEqual([
      "sent",
      "malformed",
      "botCheck",
      "tooLarge",
      "tooMany",
      "closed",
      "malformed",
    ]);
  });
});

describe("ADR-051: the report's number, as the Worker answers it", () => {
  test("shown only when it is one", () => {
    const id = "01JFABCDEFGHJKMNPQRSTVWXYZ";
    expect(reportNumber({ id })).toBe(id);
    for (const bad of [null, undefined, "x", {}, { id: 1 }, { id: "" }, { id: `${id}0` }])
      expect(reportNumber(bad)).toBeNull();
    expect(reportNumber({ id: "<b>01JFABCDEFGHJKMNPQRST" })).toBeNull();
  });

  test("the Worker's own IDs are accepted", () => {
    for (let i = 0; i < 50; i++) {
      const id = ulid(Date.UTC(2026, 11, 27) + i);
      expect(reportNumber({ id })).toBe(id);
    }
  });
});
