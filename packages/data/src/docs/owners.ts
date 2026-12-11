// SPDX-License-Identifier: GPL-2.0-only
// Deferred work must have an owner (CONTRIBUTING.md, "Deferred work"). The
// improved profile's lookup sources were written up as "not built yet" four
// times without an issue, and nothing noticed until the benchmark measured
// them (#109). These checks fail when a deferral names no owner, when a rule
// names a cost or diagnostic the engine does not have, or when a rule's Tests
// field promises test names that do not exist, unless the rule says which
// issue builds it.

/** A deferral, a missing cost or diagnostic, or a missing test, with where it is. */
export interface OwnerFinding {
  readonly file: string;
  readonly what: string;
}

const DEFERRAL =
  /not built yet|not yet built|later work|comes? later|are later|is later|\bwaits? for\b/i;
/** An issue, work package or open question owns the work; or it is declared out of scope. */
const OWNER = /#\d+|\bWP-[A-Z]+-\d+|\bOQ-\d+|\bnot planned\b/;
/** In a rule's Tests field: the parts not built and the issue that builds them. */
const NOT_BUILT = /not built[^|]*#\d+/i;

/**
 * Sentences that put work off without naming its owner. Sentences end at a
 * full stop, colon or semicolon followed by a space, or at a line end; block
 * attribute lines (`::: {…}`) are skipped.
 */
export function unownedDeferrals(file: string, text: string): OwnerFinding[] {
  const out: OwnerFinding[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith(":::")) continue;
    for (const s of line.split(/(?<=[.;:])\s+/))
      if (DEFERRAL.test(s) && !OWNER.test(s)) out.push({ file, what: s.trim() });
  }
  return out;
}

interface Rule {
  readonly id: string;
  readonly fields: ReadonlyMap<string, string>;
  readonly body: string;
}

/** Rule entries of `docs/prosody/rules.md`: `#### R-…` headings and their field tables. */
export function readRules(text: string): Rule[] {
  const parts = text.split(/^#### (R-[A-Z0-9]+-\d+)\b.*$/m);
  const rules: Rule[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const body = parts[i + 1] ?? "";
    const fields = new Map<string, string>();
    for (const m of body.matchAll(/^\| ([A-Z][a-z]+) \| (.*) \|$/gm))
      if (m[1] !== undefined && m[2] !== undefined) fields.set(m[1], m[2]);
    rules.push({ id: parts[i] ?? "", fields, body });
  }
  return rules;
}

/** IDs in the names of `test(…)` and `describe(…)` calls. */
export function testNameIds(source: string): Set<string> {
  const ids = new Set<string>();
  for (const m of source.matchAll(/\b(?:test|describe)(?:\.\w+)?\(\s*(["'`])((?:(?!\1).)*)\1/gs))
    for (const id of (m[2] ?? "").matchAll(/\b(?:R|WP|BM|FR|QR)-[A-Z0-9]+(?:-\d+)?\b/g))
      ids.add(id[0]);
  return ids;
}

/**
 * Rule entries that promise what the code lacks: a cost or diagnostic name
 * (`lex.derived`) that `engineSource` never mentions, or a Tests field whose
 * "names contain `X`" has no test named with X. A Tests field that says what
 * is not built and gives its issue ("Improved: not built (#109)") owns both.
 */
export function ruleGaps(
  file: string,
  rules: readonly Rule[],
  engineSource: string,
  testIds: ReadonlySet<string>,
): OwnerFinding[] {
  const out: OwnerFinding[] = [];
  for (const r of rules) {
    const tests = r.fields.get("Tests") ?? "";
    if (NOT_BUILT.test(tests)) continue;
    const names = new Set(
      [...r.body.matchAll(/`((?:lex|wgt|licence|nrm|tok|eng|api|mtr|rnk)\.[a-z_]+)`/g)].map(
        (m) => m[1] ?? "",
      ),
    );
    for (const n of names)
      if (!engineSource.includes(n))
        out.push({ file, what: `${r.id}: \`${n}\` is not in the engine and no issue builds it` });
    for (const m of tests.matchAll(/names contain `([^`]+)`/g)) {
      const id = m[1] ?? "";
      if (!testIds.has(id))
        out.push({ file, what: `${r.id}: no test name contains \`${id}\` and no issue builds it` });
    }
  }
  return out;
}
