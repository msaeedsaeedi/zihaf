// SPDX-License-Identifier: GPL-2.0-only
// Zod schemas of the operation registry (ADR-021, as amended): the inputs
// every channel validates, and the result schema (INT-02). The engine's
// types are the source; test/schemas.test.ts holds these schemas to them.
// apps/worker/scripts/build-schema.ts writes the published JSON Schema from `registry`.

import {
  CHANNELS,
  LANGUAGES,
  MAX_OWN_FEET,
  MAX_OWN_WORDS,
  METRE_FREQUENCIES,
  METRE_GROUPS,
  METRE_VARIANTS,
  PROFILES,
} from "@zihaf/engine";
import * as z from "zod";

/** Schemas published in the JSON Schema, by name. */
export const registry = z.registry<{ id: string }>();
const named = <T extends z.ZodType>(id: string, schema: T): T => {
  registry.add(schema, { id });
  return schema;
};

const text = z.string();
const count = z.int().nonnegative();
const ruleId = z.string().regex(/^R-[A-Z0-9]+-\d{3}$/);
const weights = z.string().regex(/^[-=x]*$/);

export const Span = named("Span", z.strictObject({ start: count, end: count }));
export const Message = named("Message", z.strictObject({ ur: text.nullable(), en: text }));
export const Versions = named(
  "Versions",
  z.strictObject({
    engine: text,
    lexicon: text,
    catalogue: text,
    g2p: text.nullable(),
    config: text,
  }),
);
export const Work = named("Work", z.strictObject({ states: count, edges: count, ops: count }));

export const Reading = named(
  "Reading",
  z.strictObject({
    weights,
    syllables: z.array(text).nullable(),
    ruleSyllables: z.array(text).nullable(),
    cost: z.number().nonnegative(),
    rules: z.array(ruleId),
    source: z.enum([
      "exception",
      "lexicon",
      "plural",
      "variation",
      "derived",
      "compound",
      "g2p",
      "user",
    ]),
    entryIds: z.array(text),
  }),
);
export const WordAnalysis = named(
  "WordAnalysis",
  z.strictObject({
    span: Span,
    surface: text,
    key: text,
    readings: z.array(Reading),
    confidence: z.enum(["lexicon", "derived", "model"]).nullable(),
  }),
);
export const Foot = named(
  "Foot",
  z.strictObject({ id: text, nameUr: text, nameEn: text, first: count, last: count }),
);
export const WordSpan = named(
  "WordSpan",
  z.strictObject({ start: count, end: count, rules: z.array(text) }),
);
export const ImpliedIzafat = named(
  "ImpliedIzafat",
  z.strictObject({ words: z.array(z.strictObject({ word: count, spelling: text })), text }),
);
export const MetreMatch = named(
  "MetreMatch",
  z.strictObject({
    metreId: text,
    family: text,
    frequency: z.enum(METRE_FREQUENCIES),
    variant: z.enum(["base", "finalShort", "caesuraShort", "both"]),
    path: z.array(z.int().min(-1)).nullable(),
    weights: weights.nullable(),
    feet: z.array(Foot).nullable(),
    spans: z.array(WordSpan).nullable(),
    impliedIzafat: ImpliedIzafat.nullable(),
    cost: z.number().nonnegative(),
  }),
);
export const Diagnostic = named(
  "Diagnostic",
  z.strictObject({
    code: text,
    severity: z.enum(["error", "warning", "info"]),
    rule: ruleId.nullable(),
    message: Message,
    span: Span.nullable(),
  }),
);
export const LineResult = named(
  "LineResult",
  z.strictObject({
    input: text,
    level: z.enum(["fits", "notSure", "noFit", "notChecked"]),
    margin: z.enum(["clear", "close"]).nullable(),
    words: z.array(WordAnalysis),
    matches: z.array(MetreMatch),
    diagnostics: z.array(Diagnostic),
    versions: Versions,
    work: Work,
  }),
);
export const FreeVerse = named(
  "FreeVerse",
  z.strictObject({
    footId: text,
    nameUr: text,
    nameEn: text,
    group: z.enum(METRE_GROUPS),
    lines: z.array(
      z
        .strictObject({
          level: z.enum(["fits", "notSure"]),
          path: z.array(z.int().min(-1)),
          weights,
          read: weights,
          feet: z.array(Foot),
          spans: z.array(WordSpan),
          startsInFoot: z.boolean(),
          endsInFoot: z.boolean(),
          cost: z.number().nonnegative(),
        })
        .nullable(),
    ),
  }),
);
export const PoemResult = named(
  "PoemResult",
  z.strictObject({
    lines: z.array(LineResult),
    dominant: z
      .strictObject({ metreId: text, family: text, margin: z.enum(["clear", "close"]) })
      .nullable(),
    free: FreeVerse.nullable(),
    outliers: z.array(count),
  }),
);

const Place = z.strictObject({ word: count, syllable: count });
export const Candidate = named(
  "Candidate",
  z.strictObject({
    metreId: text,
    cost: z.number().nonnegative(),
    edits: count,
    variant: z.enum(["base", "finalShort", "caesuraShort", "both"]),
    path: z.array(z.int().min(-1)),
    weights,
    spans: z.array(WordSpan),
    impliedIzafat: ImpliedIzafat.nullable(),
    alignment: z.array(z.enum(["match", "sub", "ins", "del"])),
    read: weights,
    feet: z.array(Foot).nullable(),
    deviations: z.array(
      z.strictObject({
        word: count,
        syllable: count,
        operation: z.enum(["sub", "ins", "del"]),
        expected: z.enum(["-", "="]).nullable(),
        rules: z.array(ruleId),
        message: Message,
      }),
    ),
    ties: z.array(z.array(Place)),
    suggestions: z.array(
      z.strictObject({ kind: z.enum(["wordSwap", "closedClass", "reorder"]), text }),
    ),
  }),
);
export const IslahResult = named(
  "IslahResult",
  z.strictObject({
    line: LineResult,
    basis: z.enum(["pin", "poem", "others", "line"]),
    poemMetre: text.nullable(),
    hedged: z.boolean(),
    candidates: z.array(Candidate),
    closeWords: z.array(
      z.strictObject({
        words: z.array(count),
        spelling: text,
        text,
        metreIds: z.array(text),
      }),
    ),
  }),
);
export const MetreEntry = named(
  "MetreEntry",
  z.strictObject({
    id: text,
    group: z.enum(METRE_GROUPS),
    nameUr: text,
    nameEn: text,
    frequency: z.enum(METRE_FREQUENCIES),
    pattern: text,
    variants: z.array(z.enum(METRE_VARIANTS)),
    supersededBy: z.string().nullable(),
    examples: z.array(text),
  }),
);
export const MetreList = named("MetreList", z.array(MetreEntry));
export const MetreEntryOrNull = named("MetreEntryOrNull", MetreEntry.nullable());

// Inputs. Lines are text; their number and size are the operation table's
// ceilings per channel (checkLimits), not part of the shape.
const lines = z.array(text).min(1);
const profile = z.enum(PROFILES).exactOptional();
// A reading the user chose (FR-TAQ-06). Indices only: whether the word and
// reading exist is known after the scan, whose line result reports a fix
// that names none; a channel rejects a line index past the lines sent. Or
// the weight the user gives the word (R-LEX-070), or their word that no
// izafat follows it (R-CRW-012).
const ownWeights = z.string().regex(/^[-=x]{1,12}$/);
export const FixedReading = named(
  "FixedReading",
  z.union([
    z.strictObject({ line: count, word: count, reading: count }),
    z.strictObject({ line: count, word: count, weights: ownWeights }),
    z.strictObject({ line: count, word: count, izafat: z.literal(false) }),
  ]),
);
export const OwnWord = named("OwnWord", z.strictObject({ word: text.min(1), weights: ownWeights }));
// The user's weights for a poem's words, and their own bahr (R-RNK-061).
const own = {
  ownWords: z.array(OwnWord).max(MAX_OWN_WORDS).exactOptional(),
  ownFeet: z.array(text).min(1).max(MAX_OWN_FEET).exactOptional(),
};
export const ScanInput = named(
  "ScanInput",
  z.strictObject({
    lines,
    profile,
    metreGroups: z.array(z.enum(METRE_GROUPS)).min(1).exactOptional(),
    // Whether the ID exists is the engine's to say (an input error).
    metre: text.exactOptional(),
    fixed: z.array(FixedReading).exactOptional(),
    ...own,
  }),
);
export const IslahInput = named(
  "IslahInput",
  z.strictObject({
    lines,
    focus: count.exactOptional(),
    islahBudget: count.exactOptional(),
    profile,
    metre: text.exactOptional(),
    fixed: z.array(FixedReading).exactOptional(),
    ...own,
  }),
);
export const ListMetresInput = named(
  "ListMetresInput",
  z.strictObject({ group: z.enum(METRE_GROUPS).exactOptional(), query: text.exactOptional() }),
);
export const GetMetreInput = named("GetMetreInput", z.strictObject({ id: text }));
export const VersionInput = named("VersionInput", z.strictObject({}));

/** Input and result schema of each operation in the engine's table. */
export const OPERATION_SCHEMAS = {
  scanPoem: { input: ScanInput, result: PoemResult },
  islah: { input: IslahInput, result: IslahResult },
  listMetres: { input: ListMetresInput, result: MetreList },
  getMetre: { input: GetMetreInput, result: MetreEntryOrNull },
  version: { input: VersionInput, result: Versions },
} as const;

export const Channel = z.enum(CHANNELS);
export const Language = z.enum(LANGUAGES);
