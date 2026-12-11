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
  /\bnot (?:yet )?(?:built|implemented|done)\b|\blater (?:work|release)|\bcomes? later|\b(?:are|is) later\b(?! in)|\bdeferred\b|\bstill to come\b|\bwaits? for\b/i;
/** An issue, work package, open question or decision record owns the work; or it is declared out of scope. */
const OWNER = /#\d+|\bWP-[A-Z]+-\d+|\bOQ-\d+|\bADR-\d+|\bnot planned\b/;
/** A sentence of a rule's Tests field saying what is not built and which issue builds it. */
const NOT_BUILT = /not built/i;
const ISSUE = /#\d+/;

/**
 * Prose and table cells as units to split into sentences: wrapped prose lines
 * are joined, each table row and list item stands alone, and headings, code
 * blocks and block attribute lines (`::: {…}`) are skipped.
 */
function blocks(source: string): string[] {
  let text = source;
  const out: string[] = [];
  let para: string[] = [];
  let code = false;
  // YAML front matter (an ADR's title) is metadata, not prose.
  if (text.startsWith("---\n")) text = text.slice(text.indexOf("\n---", 3) + 4);
  const flush = (): void => {
    if (para.length > 0) out.push(para.join(" "));
    para = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      flush();
      code = !code;
      continue;
    }
    if (code) continue;
    if (line === "" || line.startsWith(":::") || line.startsWith("#")) flush();
    else if (line.startsWith("|") || /^([-*]|\d+\.) /.test(line)) {
      flush();
      out.push(line);
    } else para.push(line);
  }
  flush();
  return out;
}

/**
 * Sentences that put work off without naming its owner. A sentence ends at a
 * full stop, question mark, exclamation mark or semicolon followed by a space,
 * or at a table cell border. The owner must be in the same sentence; the check
 * cannot tell whether a cited issue is open or a work package is the right one.
 */
export function unownedDeferrals(file: string, text: string): OwnerFinding[] {
  const out: OwnerFinding[] = [];
  for (const b of blocks(text))
    for (const s of b.split(/(?<=[.;!?])\s+|\s\|\s/))
      if (DEFERRAL.test(s) && !OWNER.test(s)) out.push({ file, what: s.trim() });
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
 * "names contain `X`" has no test named with X ("names will contain" is for
 * tests not written yet). A missing name is owned only by a sentence of the
 * Tests field that names it, says "not built" and gives an issue
 * ("Improved: `lex.derived` is not built (#109)."). A promised test name is
 * never owned: it must exist. The engine names its licence costs in doc
 * comments on camelCase fields, so a name in a comment counts.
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
    const owned = tests.split(/(?<=[.;])\s+/).filter((s) => NOT_BUILT.test(s) && ISSUE.test(s));
    const names = new Set(
      [...r.body.matchAll(/`((?:lex|wgt|licence|nrm|tok|eng|api|mtr|rnk)\.[a-z_]+)`/g)].map(
        (m) => m[1] ?? "",
      ),
    );
    for (const n of names)
      if (!engineSource.includes(n) && !owned.some((s) => s.includes(`\`${n}\``)))
        out.push({ file, what: `${r.id}: \`${n}\` is not in the engine and no issue builds it` });
    for (const m of tests.matchAll(/names contain `([^`]+)`/g)) {
      const id = m[1] ?? "";
      if (!testIds.has(id)) out.push({ file, what: `${r.id}: no test name contains \`${id}\`` });
    }
  }
  return out;
}
