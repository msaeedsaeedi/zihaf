// SPDX-License-Identifier: GPL-2.0-only
// Report intake (FR-REP-01/02, WP-API-01): the payload, its checks and how it
// is stored. Versions and the engine's result come with every report; the
// input text, the word and the reporter's note only with consent (QR-10).
// Everything else is held to IDs and weights: the result (level, metre IDs,
// variants, weights), the versions and what was expected, so a report sent
// without consent carries no free text at all.
import * as z from "zod";
import type { Db } from "./env.ts";

/** §10: a report body over this is refused. */
export const MAX_BODY = 4 * 1024;

const short = (max: number) => z.string().min(1).max(max);
/** A version or hash: letters, digits and `.+-_`, never free text. */
const version = (max: number) => short(max).regex(/^[\w.+-]+$/);
const weights = z
  .string()
  .regex(/^[-=x]*$/)
  .max(200);

/** The engine's result for a report, with nothing the user typed. */
export const ReportOutput = z.strictObject({
  level: z.enum(["fits", "notSure", "noFit", "notChecked"]),
  matches: z
    .array(
      z.strictObject({
        metreId: short(80).regex(/^[a-z0-9-]+$/),
        variant: z.enum(["base", "finalShort", "caesuraShort", "both"]),
        weights: weights.nullable(),
      }),
    )
    .max(20),
  /** Per word, the weights of each reading. */
  words: z.array(z.array(weights).max(16)).max(40),
});

export const ReportInput = z
  .strictObject({
    kind: z.enum(["word", "line", "metre", "islah", "other"]),
    versions: z.strictObject({
      engine: version(40),
      lexicon: version(80),
      catalogue: version(80),
      g2p: version(80).nullable(),
      config: version(40),
    }),
    output: ReportOutput,
    consent: z.boolean(),
    text: short(1000).optional(),
    word: short(100).optional(),
    /**
     * What the reporter expected: weights, or a metre ID. Intake also checks
     * that an ID is in the deployed catalogue (catalogue.ts, #154).
     */
    expected: short(200)
      .regex(/^(?:[a-z0-9-]+|[-=x ]+)$/)
      .optional(),
    note: short(1000).optional(),
    /** The Turnstile token (FR-REP-01). */
    turnstile: short(2048),
  })
  .refine(
    (r) => r.consent || (r.text === undefined && r.word === undefined && r.note === undefined),
    {
      message: "text, word and note need consent",
      path: ["consent"],
    },
  );
export type ReportInput = z.infer<typeof ReportInput>;

/** An expected value made only of weights; anything else names a metre. */
export const isWeights = (expected: string): boolean => /^[-=x ]+$/.test(expected);

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A ULID: 48 bits of milliseconds, 80 random bits; sorts by time. */
export function ulid(
  now: number,
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  let time = "";
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = (CROCKFORD[t % 32] as string) + time;
    t = Math.floor(t / 32);
  }
  const r = random(16);
  let rest = "";
  for (let i = 0; i < 16; i++) rest += CROCKFORD[(r[i] as number) % 32];
  return time + rest;
}

/** Stores a checked report and its audit entry; returns its ID. */
export async function storeReport(db: Db, r: ReportInput, now: Date): Promise<string> {
  const id = ulid(now.getTime());
  const time = now.toISOString();
  await db.batch([
    db
      .prepare(
        `INSERT INTO reports (id, time, kind, text, word, expected, note, engine_version,
           lexicon_version, catalogue_version, g2p_version, config_hash, output, consent, updated)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        time,
        r.kind,
        r.consent ? (r.text ?? null) : null,
        r.consent ? (r.word ?? null) : null,
        r.expected ?? null,
        r.consent ? (r.note ?? null) : null,
        r.versions.engine,
        r.versions.lexicon,
        r.versions.catalogue,
        r.versions.g2p,
        r.versions.config,
        JSON.stringify(r.output),
        r.consent ? 1 : 0,
        time,
      ),
    db
      .prepare("INSERT INTO audit_log (id, time, actor, action, target) VALUES (?, ?, ?, ?, ?)")
      .bind(ulid(now.getTime()), time, "intake", "report.created", id),
  ]);
  return id;
}
