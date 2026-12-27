// SPDX-License-Identifier: GPL-2.0-only
// The hourly job: deletes what is no longer kept (App. B). Reports are in D1
// and nowhere else; the maintainer reads and closes them with
// scripts/reports.ts (ADR-051).
import type { Env } from "./env.ts";

/** How long what a reporter typed is kept while the report is open (ADR-050). The privacy page and the report form state it; apps/web/test/privacy.test.tsx reads this line. */
export const TEXT_DAYS = 90;
/** How long a closed report and an audit entry are kept, in months. The privacy page states it; apps/web/test/privacy.test.tsx reads this line. */
export const RETENTION_MONTHS = 24;
const DAY = 86_400_000;

/**
 * One run, in one batch: what a reporter typed goes TEXT_DAYS after the report
 * was sent, whatever its status; closed reports go 24 months after closing,
 * audit entries 24 months after they are written. `updated` stays when the
 * text goes, since the 24 months count from it. A database failure fails the
 * run (the next one tries again), never the Worker.
 */
export async function retain(env: Env, now = new Date()): Promise<{ failed: boolean }> {
  const db = env.DB;
  if (!db) return { failed: false };
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  // 29 February less 24 months is no date and becomes 1 March: take 28 February.
  if (cutoff.getUTCDate() !== now.getUTCDate()) cutoff.setUTCDate(0);
  try {
    await db.batch([
      db
        .prepare(
          `UPDATE reports SET text = NULL, word = NULL, note = NULL
           WHERE time <= ? AND (text IS NOT NULL OR word IS NOT NULL OR note IS NOT NULL)`,
        )
        .bind(new Date(now.getTime() - TEXT_DAYS * DAY).toISOString()),
      db
        .prepare(
          "DELETE FROM reports WHERE status IN ('fixed', 'wont_fix', 'duplicate') AND updated < ?",
        )
        .bind(cutoff.toISOString()),
      db.prepare("DELETE FROM audit_log WHERE time < ?").bind(cutoff.toISOString()),
    ]);
    return { failed: false };
  } catch {
    return { failed: true };
  }
}
