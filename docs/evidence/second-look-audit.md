# Second-look audit, 11 December 2026

Why: the benchmark (#108) showed the improved profile's lookup sources were never built. They had been put off four times with no owner (#109). This audit checks whether other things were missed the same way. It covers four parts: rule examples against the oracle, closed issues against their acceptance criteria, rule status against code and tests, and requirements against work packages. Done on `main` at c5c9a3e, with PR #111 (the deferral checks) open.

The oracle runs used `tools/oracle/src/oracle.ts` in modes `words`, `guess`, `assign` and `crossword`. Every input is a word or phrase from `docs/prosody/rules.md`, none from the private `inputdata` lines (C-05).

## Summary

| Part | Checked | Found | Action |
|---|---|---|---|
| Rule examples marked *(oracle)* | 34 concrete examples, plus 3 normaliser rules | 3 wrong, 5 gave a metrical reading as if it were the code, 1 oracle-mode difference | Corrected in this PR; #114 |
| Closed issues | 23 issues with checklists | 1 closed with a criterion unmet (#30), 1 decision left with no owner (#64) | #30 reopened on 11 Dec 2026; #113 |
| Rule status | 32 *legacy-only* rules; the cost and test names of every rule | R-WGT-030 not a legacy rule; 17 unowned costs and test names; R-LEX-040 unowned | #111, #110 |
| Requirements | 49 FR and QR | 5 QRs with no work package and no named verification | #112 |

No closed issue had a ticked box. Every criterion below was checked against the repository, not against the PR text.

## 1. Rule examples against the oracle

**Wrong, corrected here:**

| Rule | Example said | Oracle | Note |
|---|---|---|---|
| R-LEX-060 | ہوا `-=` | ہوا `-x` only (`words`) | The rule's own statement excludes it: the first reading ends in `x` |
| R-WGT-060 | بھائی `=-` | `=x` (`words`) | The weights test already expected `=x` |
| R-WGT-080 | legacy gives ہوئی `==` | lookup `-x`, `=x` (exceptions table); guesswork `=x` | |

**A reading written where the code was meant, made explicit here.** The oracle gives the code; the example gave how a metre reads it:

| Rule | Example said | Oracle code |
|---|---|---|
| R-CRW-010 | شبِ `-=` | `xx` |
| R-CRW-011 | زندگیِ `=-=-` | `=--x`, `=-xx` |
| R-CRW-020 | دوست `==` before و | `=x` |
| R-CRW-020 | مے `-=` before و | `-x` |
| R-CRW-010 | غمِ `xx`, read `-=` | `xx` (already explicit) |

**Oracle modes disagree.** دارُ السلام: `words` gives السلام `-=-`, while `crossword` gives `=-` with a graft on دارُ. The engine follows the `crossword` fixture. Issue #114 finds out which mode is right about what it reports.

**Matched the oracle** (no change): ززززززز `---`; تلستان `=-=-`; کی, ہے `x`; آج `=-`; دوا `-=`; دشمن `==`; باندھ `=-`; دنیا `==`; دوست `=-` (exceptions table); کارد `==`; کار, یار, آپ `=-`; اونٹ `=-`; تراسن, تراسں `-==`; زمیں `-x`; شوخیٔ `=-x`, `=xx`; دارُ `==`; دل اب and دل آیا graft `-` on دل; کوئی اب, no graft; فی الحال, no change. The three normaliser rules without oracle-backed tests also match: R-NRM-018 (ا + madda → آ), R-NRM-031 (U+200B and U+FEFF removed: دلنشیں), R-NRM-034 (محمد ﷺ scans as محمد).

## 2. Closed issues against their criteria

The two criteria every issue carries (docs updated, IDs in commits) are not listed. Evidence is a file, test or record in the repository.

| Issue | Criteria | Verdict | Evidence or gap |
|---|---|---|---|
| #10 Licence | NOTICE, AUTHORS; ADR-014 | met | `NOTICE`, `AUTHORS` credit the origin; ADR-014 accepted |
| #11 Repository and CI | workspace; lint, format, types, tests, build, file budget, secret scan; previews | met | `ci.yml` (incl. secret scan), `tools/ci/file-budget.sh` (since 11 Dec 2026, the site check in `apps/web/integrations/check-site.ts`), `preview.yml` |
| #12 Contributor docs | CONTRIBUTING, AGENTS.md, templates | met | files present |
| #13 Toolchain spike | stack in one workspace; checks pass; versions recorded; OQ-11 closed | met | OQ-11 closed 6 Dec 2026 (ch. 16) |
| #14 Issue backlog | every work package has an issue | met | every WP in ch. 15 has an issue, including WP-ENG-15/16 (#109, #110) |
| #15 Oracle harness | Docker image; JSON output; MySQL 5.6 | met | `tools/oracle/`, `db/Dockerfile` pins `mysql:5.6` |
| #16 Oracle validation | 4 ghazals and 50 lines explained | met, with a caveat | `docs/evidence/oracle-validation.md`; its expectations were set by the maintainer and are unverified until the expert's 50 lines replace them at MS-3 (ADR-026) |
| #17 Migration tool | lexicon files; cleaning report; reconciled counts | met | `data/lexicon/`, `data/lexicon/migration/` |
| #18 Lexicon lint | L-01–L-12 in CI | met | `bun run lint:data` in `check` |
| #19 Catalogue export | files; round-trip test; L-20–L-26 | met | `data/catalogue/`, round-trip test, L-20–L-27 |
| #20 Rule specification | sources cited; full entries for MS-1/MS-2 rules | met, one gap | 58 full entries, all with a source. Index-only rules belong to later packages (R-ISL → WP-ENG-08, R-POEM → WP-ENG-07, R-RNK-010..030 → WP-ENG-09, R-G2P-001 → WP-ENG-10), except R-LEX-040, which had no owner: added to #110 |
| #24 Normaliser, tokeniser | rules and property tests | met | `normalise.test.ts`, `tokenise.test.ts` (fast-check, 10,000 runs) |
| #25 Lexicon build | trie artefact; size measured | met | `docs/evidence/lexicon-artefact.md` |
| #26 Weight assignment | port of `assignCode`; parity report | met | `docs/evidence/weights-parity.md` |
| #27 Lattice | cross-word rules; carry states | met, split | R-CRW-012 split out to #97 with the maintainer's agreement |
| #28 Reference matcher | path enumeration; generators incl. Hindi; prototype agrees on ≥ 10,000 cases | met | `test/reference.ts`, `arbitraries.ts` (Hindi patterns, caesuras, carries), `matcher.test.ts` (10,000 runs) |
| #29 Catalogue, matcher | artefact; kernel agrees with reference; counters | met | `matcher.test.ts` ADR-007 block; `work` in results |
| #36 API and CLI | API; operation registry; JSON Schema; CLI | met | `packages/engine/src/api/`, `zihaf.schema.json`, `apps/cli` |
| #38 Behaviour diff | CI comment | met | `behaviour.yml` |
| #39 Benchmark harness | suite, counters, baseline ADR; measured on and off | met | `docs/evidence/benchmark.md`, ADR-028 |
| #63 Document 1.0 | spike and matcher folded in; no inconsistency; ADRs from then on | met | `docs/meta/document.yml` 1.0.x; ADRs since |
| #64 npm names | scope reserved; owner and 2FA recorded | met, one gap | scope reserved through the npm org; the unscoped name `zihaf` was "left as a separate decision" with no owner: #113 |
| #86 Lookup-time readings | in legacy order; oracle parity; Tests fields | met for parity | `lookup-time.test.ts`; its improved counterpart had no owner: #109 |
| #30 Hindi and zamzama (closed by PR #102, reopened 11 Dec 2026) | "prose and broken lines fail" | **not met** | reopened with a comment listing what is left |

## 3. Rule status against code and tests

- **Legacy-only rules:** 32 on `main`. R-WGT-030 had no test and was wrong (next item). Of the other 31, 28 have tests backed by an oracle fixture or by examples run through the oracle; the remaining three are the normaliser rules in part 1, now checked.
- **R-WGT-030** was called legacy-only, but legacy has no general final-cluster rule. It reads دوست `=-` only from its exceptions table (#111 corrects the entry).
- **Improved-profile costs and test names** that a rule cites but nothing builds: 17 at first, all now owned (#109, #110, #30, #34, #97). PR #111's test keeps it that way. Among them, R-LEX-010, R-NRM-041 and R-WGT-080 promise tests that do not exist; on this branch their Tests fields still say so, and #111 rewrites them as not built (#110). (Later: R-WGT-080 moved to #34 in #126.)
- **R-LEX-040** (spelling variants) had no owner: added to #110.

## 4. Requirements against work packages

- **FRs marked later:** all are owned by ADR-023, which defers them past v1 (FR-LEX-03, FR-MTR-02; FR-TAQ-11 and FR-ISL-06 were already later). FR-LEX-01 is withdrawn.
- **QRs with no work package** in chapter 15's "Serves" column: QR-07 (byte-identical on any runtime), QR-08 (offline), QR-09 (cost), QR-10 (privacy) and QR-11 (accessibility). Chapter 11 names a verification for none of them: it lists an accessibility check for web and API as blocking, without naming QR-11, and that check is not built (#112). #112 assigns owners and checks.

## Not covered

- PRs merged without an issue were not audited against their own descriptions.
- Issues that are still open were not checked: they have not claimed to be done.
- Expert questions (A1–A10, B4) are prosody judgements, not this audit's to settle (C-08).
