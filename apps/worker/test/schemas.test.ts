// SPDX-License-Identifier: GPL-2.0-only
// The operation registry's Zod schemas (ADR-021): they describe exactly the
// engine's types (checked by the compiler), accept what the engine returns
// on real lines, reject malformed input, and the committed JSON Schema is
// the one they generate.

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  createEngine,
  type GetMetreInput as GetMetreInputT,
  type IslahInput as IslahInputT,
  type IslahResult as IslahResultT,
  type LineResult as LineResultT,
  type ListMetresInput as ListMetresInputT,
  type MetreEntry as MetreEntryT,
  OPERATIONS,
  type PoemResult as PoemResultT,
  type ScanInput as ScanInputT,
  type Versions as VersionsT,
} from "@zihaf/engine";
import type * as z from "zod";
import { catalogueArtefact, readFeet, readMetres } from "@zihaf/data/catalogue";
import { encodeLexicon, keyReadings, readLexicon } from "@zihaf/data/lexicon";
import { jsonSchema, jsonSchemaText, metresSchema } from "../src/json-schema.ts";
import {
  GetMetreInput,
  IslahInput,
  IslahResult,
  LineResult,
  ListMetresInput,
  MetreEntry,
  OPERATION_SCHEMAS,
  PoemResult,
  ScanInput,
  Versions,
} from "../src/schemas.ts";

// Compile-time: each schema's type and the engine's are assignable both ways.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const same = <A, B>(ok: Same<A, B>): Same<A, B> => ok;
same<z.infer<typeof LineResult>, LineResultT>(true);
same<z.infer<typeof PoemResult>, PoemResultT>(true);
same<z.infer<typeof IslahResult>, IslahResultT>(true);
same<z.infer<typeof MetreEntry>, MetreEntryT>(true);
same<z.infer<typeof Versions>, VersionsT>(true);
same<z.infer<typeof ScanInput>, ScanInputT>(true);
same<z.infer<typeof IslahInput>, IslahInputT>(true);
same<z.infer<typeof ListMetresInput>, ListMetresInputT>(true);
same<z.infer<typeof GetMetreInput>, GetMetreInputT>(true);
// The check can fail: a type missing a field is not the same.
// @ts-expect-error
same<z.infer<typeof Versions>, Omit<VersionsT, "g2p">>(true);

const ROOT = join(import.meta.dir, "..", "..", "..");
const engine = createEngine({
  lexicon: encodeLexicon(keyReadings(await readLexicon(join(ROOT, "data", "lexicon")))).bytes,
  catalogue: JSON.parse(
    JSON.stringify(
      catalogueArtefact(
        readMetres(readFileSync(join(ROOT, "data", "catalogue", "metres.tsv"), "utf8")),
        readFeet(readFileSync(join(ROOT, "data", "catalogue", "feet.tsv"), "utf8")),
      ),
    ),
  ),
});
const lines: string[] = readFileSync(
  join(ROOT, "packages", "data", "test", "fixtures", "scan.jsonl"),
  "utf8",
)
  .replace(/\n$/, "")
  .split("\n")
  .filter((_, i) => i % 20 === 0)
  .map((l) => (JSON.parse(l) as { in: string }).in);

describe("WP-ENG-12 ADR-021: the schemas accept what the engine returns", () => {
  test("scan results in both profiles, with the unusual lines", () => {
    const extra = ["", "، ، ؟", "دل 12 ہے", "دل ززززززز ہے", "ًدل", "ززززززز", "اینڈا اینڈا راہ"];
    for (const profile of ["parity", "improved"] as const) {
      const r = OPERATIONS.scanPoem.run(engine, { lines: [...lines, ...extra], profile });
      expect(PoemResult.safeParse(r).error).toBeUndefined();
    }
  });

  test("islah, metres and version", () => {
    const pairs = [
      [OPERATION_SCHEMAS.islah.result, OPERATIONS.islah.run(engine, { lines: lines.slice(0, 3) })],
      [OPERATION_SCHEMAS.listMetres.result, OPERATIONS.listMetres.run(engine, {})],
      [OPERATION_SCHEMAS.getMetre.result, OPERATIONS.getMetre.run(engine, { id: "x" })],
      [
        OPERATION_SCHEMAS.getMetre.result,
        OPERATIONS.getMetre.run(engine, { id: engine.metres()[0]?.id ?? "" }),
      ],
      [OPERATION_SCHEMAS.version.result, OPERATIONS.version.run(engine, {})],
    ] as const;
    for (const [schema, value] of pairs) expect(schema.safeParse(value).error).toBeUndefined();
  });

  test("every operation in the engine's table has schemas, and no others", () => {
    expect(Object.keys(OPERATION_SCHEMAS).sort()).toEqual(Object.keys(OPERATIONS).sort());
  });
});

describe("WP-ENG-12 ADR-021: the schemas reject malformed values", () => {
  const ok = OPERATIONS.scanPoem.run(engine, { lines: lines.slice(0, 1), profile: "parity" });
  const line = ok.lines[0] as LineResultT;

  test("inputs", () => {
    const bad = [
      [ScanInput, {}],
      [ScanInput, { lines: [] }],
      [ScanInput, { lines: ["دل"], profile: "best" }],
      [ScanInput, { lines: ["دل"], metreGroups: [] }],
      [ScanInput, { lines: ["دل"], extra: 1 }],
      [ScanInput, { lines: ["دل"], profile: undefined }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: -1, reading: 0 }] }],
      [ScanInput, { lines: ["دل"], metre: 3 }],
      [ScanInput, { lines: ["دل"], metre: undefined }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0 }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, reading: 1.5 }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, reading: 0, extra: 1 }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, weights: "12" }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, reading: 0, weights: "=" }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, izafat: true }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ line: 0, word: 0, izafat: false, reading: 0 }] }],
      [ScanInput, { lines: ["دل"], fixed: [{ word: 0, izafat: false }] }],
      [ScanInput, { lines: ["دل"], ownWords: [{ word: "", weights: "=" }] }],
      [ScanInput, { lines: ["دل"], ownWords: [{ word: "دل", weights: "" }] }],
      [IslahInput, { lines: ["دل"], ownFeet: [] }],
      [IslahInput, { lines: ["دل"], ownFeet: Array.from({ length: 9 }, () => "failun") }],
      [IslahInput, { lines: ["دل"], focus: -1 }],
      [IslahInput, { lines: ["دل"], islahBudget: 1.5 }],
      [ListMetresInput, { group: "ghazal" }],
      [GetMetreInput, {}],
    ] as const;
    for (const [schema, value] of bad)
      expect([JSON.stringify(value), schema.safeParse(value).success]).toEqual([
        JSON.stringify(value),
        false,
      ]);
    expect(ScanInput.safeParse({ lines: ["دل"], profile: "parity" }).success).toBe(true);
    expect(
      ScanInput.safeParse({ lines: ["دل"], fixed: [{ line: 0, word: 0, reading: 0 }] }).success,
    ).toBe(true);
    for (const input of [ScanInput, IslahInput])
      expect(
        input.safeParse({
          lines: ["دل"],
          fixed: [
            { line: 0, word: 0, weights: "-=" },
            { line: 0, word: 0, izafat: false },
          ],
          ownWords: [{ word: "دل", weights: "=" }],
          ownFeet: ["failun"],
        }).success,
      ).toBe(true);
    expect(ScanInput.safeParse({ lines: ["دل"], metre: "hazaj" }).success).toBe(true);
  });

  test("results", () => {
    const bad: unknown[] = [
      { ...line, level: "maybe" },
      { ...line, extra: true },
      { ...line, margin: undefined },
      { ...line, words: [{ ...line.words[0], readings: [{ weights: "=?" }] }] },
      {
        ...line,
        diagnostics: [
          { code: "x", severity: "fatal", rule: null, message: { ur: null, en: "" }, span: null },
        ],
      },
      { ...line, matches: [{ ...line.matches[0], path: [-2] }] },
      { ...line, versions: { ...line.versions, g2p: undefined } },
    ];
    for (const value of bad) expect(LineResult.safeParse(value).success).toBe(false);
    expect(LineResult.safeParse(line).success).toBe(true);
  });
});

describe("WP-ENG-12 INT-02: the published JSON Schema", () => {
  test("packages/engine/schema/zihaf.schema.json is generated from the schemas (apps/worker/scripts/build-schema.ts)", () => {
    const committed = readFileSync(
      join(ROOT, "packages", "engine", "schema", "zihaf.schema.json"),
      "utf8",
    );
    // Compared as data: the formatter may lay the file out its own way.
    expect(JSON.parse(committed)).toEqual(jsonSchema());
  });

  test("INT-07: packages/engine/schema/metres.schema.json is generated from the schema of /metres.json", () => {
    const committed = readFileSync(
      join(ROOT, "packages", "engine", "schema", "metres.schema.json"),
      "utf8",
    );
    expect(JSON.parse(committed)).toEqual(metresSchema());
  });

  test("it names every result and input, and references resolve", () => {
    const s = JSON.parse(jsonSchemaText()) as { $defs: Record<string, unknown> };
    for (const k of [
      "LineResult",
      "PoemResult",
      "IslahResult",
      "MetreEntry",
      "Versions",
      "ScanInput",
      "IslahInput",
    ])
      expect(Object.keys(s.$defs)).toContain(k);
    const refs = [...JSON.stringify(s).matchAll(/"\$ref":"#\/\$defs\/([A-Za-z]+)"/g)].map(
      (m) => m[1],
    );
    expect(refs.length).toBeGreaterThan(10);
    for (const r of refs) expect(Object.keys(s.$defs)).toContain(r ?? "");
  });
});
