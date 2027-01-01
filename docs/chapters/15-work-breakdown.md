# Work breakdown and milestones {#sec-wbs}

Work is broken down by component, not by time. Each work package produces a verifiable deliverable and names the requirements it serves, so it maps to one epic in the tracker (WP-OPS-05). Milestones are capability gates, not dates.

## Work packages

| ID | Package | Deliverable | Depends on | Serves |
|------------------|--------------------------------|-------------------------------------------------------------|--------------------|-------------------------|
| **Foundations** |  |  |  |  |
| WP-GOV-01 | Licence and attribution | NOTICE, AUTHORS; ADR-014 decided | – | C-01 |
| WP-OPS-01 | Repository and CI | Bun workspace; Oxlint, Oxfmt, type check, tests, build, file budget, secret scan; previews | – | QR-14/15 |
| WP-OPS-06 | npm release pipeline | CI stages `@zihaf/engine`, `@zihaf/data` and `@zihaf/cli` with provenance, as ESM with declarations, from a tag, and the maintainer approves them on npm (ADR-053); versions ([§@sec-data]); changelog in Urdu and English (#194) | ENG-12, OPS-01 | FR-DEV-01 |
| WP-OPS-07 | Security checks | The strict CSP of [§@sec-crosscutting] and its check; a dependency audit in CI (#195) | WEB-01, OPS-01 | [§@sec-crosscutting], threats |
| WP-DOC-01 | Contributor docs | CONTRIBUTING, AGENTS.md, templates | OPS-01 | QR-14 |
| WP-OPS-04 | Toolchain spike | TypeScript 7, Bun, Astro 7, Preact and Zod in one throwaway workspace; type check, lint, test and build pass; OQ-11 closed | – | ADR-017/018 |
| WP-OPS-05 | Issue backlog | One tracker issue per work package with dependencies, milestone and acceptance criteria | – | ADR-024 |
| **Oracle and data** |  |  |  |  |
| WP-ORC-01 | Oracle harness | Docker image; JSON output; MySQL 5.6 | – | QR-01 |
| WP-ORC-02 | Oracle validation | 4 Ghalib ghazals and 50 lines explained | ORC-01 | QR-01 |
| WP-DAT-01 | Migration tool | Lexicon files; cleaning report; reconciled counts | – | FR-LEX-02 |
| WP-DAT-02 | Lexicon lint | L-01–L-11 in CI; baseline of legacy findings | DAT-01 | FR-LEX-02 |
| WP-DAT-03 | Catalogue export | Feet and metre files; round-trip test; L-20–L-27 | – | FR-MTR-01 |
| WP-DAT-04 | Rule specification | Template; rules extracted per module | ORC-01 | QR-02 |
| WP-DAT-05 | Corpora | Ghalib text, differential set, spot-check and broken sets; development and held-out split with the hash list. Metre labels are Pritchett's (ADR-033); golden v0 and the broken-set check come through WP-QA-06 (ADR-029) | DAT-03 | QR-01, QR-16 |
| WP-DAT-07 | Lexicon coverage pack | Cited rows for the spellings Ghalib's diwan sends to heuristics, marked unreviewed; noon-ghunna rule. The maintainer's check of the rows went through WP-QA-06 (ADR-029) | DAT-01 | FR-TAQ-07 |
| WP-DAT-06 | Catalogue expansion | Additional metres, each with a cited source | DAT-03, MS-4 | FR-TAQ-01 |
| WP-DAT-08 | Unknown-word collection | After v1 (ADR-023): opt-in, table, weekly pull request of candidate entries (#196) | API-01, MS-4 | FR-LEX-03 |
| **Engine** |  |  |  |  |
| WP-ENG-01 | Normaliser, tokeniser | Rules and property tests | DAT-04 | FR-TAQ-05 |
| WP-ENG-02 | Lexicon build and read | Trie artefact; size measured | DAT-01, ENG-01 | QR-06 |
| WP-ENG-03 | Weight assignment | Build-time port of `assignCode`; parity report; lint L-12 | ENG-02 | QR-01 |
| WP-ENG-04 | Lattice | Cross-word rules; carry states | ENG-03 | FR-TAQ-01 |
| WP-ENG-14 | Reference matcher | Brute-force path enumeration over small lattices; property-test generators for variable-length readings, licences and caesuras | – | FR-TAQ-01, ADR-007 |
| WP-ENG-05 | Catalogue compiler, matcher | Catalogue artefact; bit-parallel matcher ([§@sec-matcher]) that agrees with the reference matcher; counters | DAT-03, ENG-04, ENG-14 | FR-TAQ-01/03 |
| WP-ENG-06 | Hindi and zamzama | Automaton track; Mir lines pass, prose and broken lines fail | ENG-05 | FR-TAQ-09 |
| WP-ENG-07 | Poem level | Dominant metre, outliers, rubai, free verse | ENG-05 | FR-TAQ-02/08/10 |
| WP-ENG-08 | Islah | Error layers, alignment, deviations, ties, words close to an unknown one | ENG-05 | FR-ISL-01..04, FR-ISL-07 |
| WP-ENG-09 | Cost learning | EM job for licence costs, reading priors and metre prior; improved profile | ENG-05, DAT-05 | ADR-008 |
| WP-ENG-10 | Unknown-word model | Training; model artefact; BM-ACC-04; R-WGT-070 and R-WGT-080 in guessed words; guessed words marked in the result and the taqti view | ENG-02 | FR-TAQ-07 |
| WP-ENG-11 | Explanations | After v1 (ADR-048): templates; bilingual output | ENG-08 | QR-12 |
| WP-ENG-12 | Public API and CLI | Engine API; operation registry; JSON Schema; CLI | ENG-05 | FR-DEV-01 |
| WP-ENG-13 | Repair suggestions | After v1 (ADR-048): research and a plan agreed first; pattern index; closed-class swaps; reordering; rescans | ENG-08 | FR-ISL-05 |
| WP-ENG-15 | Improved lookup sources | Costed suffix derivation, compound split and noon-ghunna reading in the improved profile; measured on and off | ENG-02, QA-02 | FR-TAQ-07 |
| WP-ENG-16 | Improved reading rules | The improved profile's proposed reading rules and their costs (R-LEX-010, R-LEX-040, R-LEX-050, R-LEX-060, R-NRM-041, R-WGT-020, R-WGT-030, R-WGT-070 for known words); measured on and off. R-WGT-080, and R-WGT-070 for words weighed from their letters, came with WP-ENG-10 (#34) | ENG-03, QA-02 | FR-TAQ-05, FR-TAQ-07 |
| WP-ENG-17 | Qafiya and radif | After v1 (ADR-023): rhyme rules (R-QAF) from cited sources, the rime key, the check across a ghazal ([§@sec-future-rhyme]) (#197) | ENG-07, MS-4 | FR-ISL-06 |
| WP-ENG-18 | Devanagari input | After v1 (ADR-023): transliteration to Urdu script, and a Devanagari test subset (#198) | ENG-01, MS-4 | FR-TAQ-11 |
| **Quality** |  |  |  |  |
| WP-QA-01 | Behaviour diff | CI comment listing changed results | ENG-12 | QR-02 |
| WP-QA-02 | Benchmark harness | Suite, counters, baseline ADR; built with the first matcher so each later improvement is measured on and off | ENG-05 | QR-03..06, QR-16 |
| WP-QA-03 | Generated corpora | Tiling and corruption generators | ENG-05 | FR-ISL-01/04 |
| WP-QA-04 | Browser performance | Interactive and size checks | WEB-02 | QR-03/05 |
| WP-QA-06 | Golden lines from published scansions | Golden v0: at least 100 lines, the pilot's 20 among them, mostly in metres and rules the Ghalib labels do not cover ([§@sec-corpora]), copied from published worked scansions with their pages and checked a second time, after a 20-line pilot; a sample of the broken set checked by the maintainer (ADR-036). The review sheets of ADR-029 are built and not sent | ENG-12 | QR-01, QR-16 |
| WP-QA-07 | Prosody questions answered from sources | Each question of `docs/evidence/expert-questions.md` answered, disputed or without a published answer, with citations (ADR-036, #183) | – | QR-02, QR-12 |
| WP-QA-08 | Regression corpus | The file of public-domain lines, each with its citation, that show the fault of a confirmed report or a fixed bug, never a reporter's text (ADR-050, [§@sec-corpora]); its lint, and the test that reads it (#199) | API-01 | QR-02 |
| WP-QA-09 | QR-16 measurement | The three rates of QR-16 on the scale benchmark's inputs ([§@sec-ev-scale]), prose included, in one run (#200) | ENG-09 | QR-16 |
| WP-QA-10 | The site's promises checked | The engine compared in Bun, Node, workerd and Chrome; no request while scanning, offline use and axe checked in a browser in CI ([§@sec-promises], #112) | WEB-03, WEB-07 | QR-07, QR-08, QR-10, QR-11 |
| WP-QA-05 | Public benchmark | After v1 (ADR-023): datasets, scoring script, docs | QA-03, DAT-05 | *Measured in public* ([Ch. @sec-intro]) |
| **Research** |  |  |  |  |
| WP-RES-01 | Evaluation protocol | Research questions, hypotheses, metrics, baselines, cutoffs, statistics and the development/test split, fixed before the matcher is tuned; the tested scoring script ([Ch. @sec-research], ADR-027) | DAT-05 | RQ1–RQ5 |
| WP-RES-02 | Annotation agreement | Second annotator on a sample of the golden corpus; agreement report | DAT-05, QA-06, OQ-17 | QR-01, RQ5 |
| WP-RES-03 | Evaluation run | One scripted run on the held-out test part; results frozen with engine, data and config hashes | MS-2, RES-01, QA-06 (held-out golden lines) | RQ1–RQ4 |
| WP-RES-04 | Paper | Draft, artefact release and submission to the venue chosen under OQ-16 | RES-03 | RQ1–RQ5 |
| **Web** |  |  |  |  |
| WP-WEB-01 | Site skeleton | Astro 7 and Preact at first, React since ADR-043; design tokens, fonts, RTL, in-place i18n | OPS-01 | FR-UI-01 |
| WP-WEB-02 | Worker integration | Message protocol, line cache, loading | ENG-12, WEB-01 | FR-TAQ-04 |
| WP-WEB-03 | Taqti view | Result levels, syllable grid with per-cell explanations, feet, reading picker, diacritics bar ([§@sec-web-views]) | WEB-02 | FR-TAQ-01..07 |
| WP-WEB-04 | Islah view | Form and pinned metre, alignment, ties. After v1 (ADR-048): what is left of it, with explanations and suggestions (#50) | ENG-08, WEB-03 | FR-ISL-01..05, FR-ISL-07 |
| WP-WEB-05 | Bahr details | Each metre's details in the bahr dialog (ADR-045); examples from published sources (#148) | DAT-03, WEB-01 | FR-MTR-01 |
| WP-WEB-06 | Phonetic keyboard | Component with legacy key map | WEB-01 | FR-UI-02 |
| WP-WEB-07 | Offline | Service worker, version checks | WEB-02 | FR-UI-03, QR-08 |
| WP-WEB-08 | Report flow | Form, consent, bot check | API-01 | FR-REP-01/02 |
| WP-WEB-09 | Rhythm playback | After v1 (ADR-023): plays a metre's pattern from its details; no milestone yet (#201) | WEB-05, MS-4 | FR-MTR-02 |
| **API and agents** |  |  |  |  |
| WP-API-01 | Worker and reports | Static assets routing, router, migrations, bot check, limits, hourly retention job | ENG-12 | FR-REP-01/02 |
| WP-API-02 | Public API | Endpoints, OpenAPI, CPU measurements | API-01 | FR-DEV-02, FR-AGT-01 |
| WP-AGT-01 | Static agent files | llms.txt, llms-full.txt, metres.json | DAT-03 | FR-AGT-01 |
| WP-AGT-02 | Remote MCP | Tools, contract tests; the same tools over stdio in the CLI (`zihaf mcp`, INT-08, ADR-013) | API-01 | FR-AGT-02 |
| WP-AGT-03 | WebMCP adapter | After v1 (ADR-023): feature-detected tools | WEB-02 | FR-AGT-03 |
| WP-AGT-04 | Code Mode evaluation | After v1 (ADR-023): report and ADR | AGT-02 | ADR-013 |
| **Operations** |  |  |  |  |
| WP-OPS-02 | Observability | Logs, alerts, synthetic check; the cookie-less web analytics of [§@sec-privacy] | API-01 | QR-13 |
| WP-OPS-03 | Launch readiness | Privacy policy (`/privacy/`), credits page (`/credits/`), what's new page (`/changelog/`), about page (`/about/`), how to use page (`/help/`), launch checklist (§9) | The rest of MS-4 | C-06, QR-09 |

## Milestones

::: {#fig-milestones}
![](../figures/milestones.typ)

Milestones. The critical path (blue) runs from the architecture baseline through the oracle and the exact matcher. The research track's evaluation and paper follow exact parity.
:::

| ID | Capability | Exit criteria |
|------------|------------------------------|------------------------------------------------------------------------------------------------------------------|
| MS-0 | Architecture baseline | (1) Rule specification v1: every rule family has entries, each with a status; disputed rules are marked provisional, not blocking. (2) Data provenance: decided by ADR-025 (inherited data under the upstream GPL-2.0, origin IDs kept). (3) Exact matching proven: the reference matcher and the bit-parallel prototype agree under property tests (WP-ENG-14). (4) Toolchain spike passes (WP-OPS-04, OQ-11). (5) This document has no known inconsistency and is released as version 1.0; later changes go through ADRs. |
| MS-1 | Oracle and data | Oracle runs and is validated; lexicon and catalogue in git with lint green; cleaning report reviewed. Golden v0 moved to WP-QA-06 (ADR-029): its labels come from published scansions (ADR-036). |
| MS-2 | Exact parity | Parity-profile matcher agrees with the oracle on the differential corpus or every difference is classified; CLI scan works. |
| MS-3 | Live taqti beta | Taqti view with worker, offline and reports on a preview deployment; QR-03/05/06 baselines measured; the prosody questions answered from published sources (ADR-036, #183). |
| MS-4 | Islah and v1 launch | Islah's diagnosis of a misra, alone and in its poem; the launch gate of ADR-036 (every prosody question has an outcome, no disputed rule, golden v0 at its target; QR-12 left it with ADR-048); the rest of v1 as ADR-023 lists it, static agent files included; npm packages at 1.0 (WP-OPS-06); public launch (WP-OPS-03). |
| MS-5 | Coverage | Explanations and repair suggestions (WP-ENG-11, WP-ENG-13, WP-WEB-04; ADR-048), catalogue expansion (WP-DAT-06), qafiya and radif (WP-ENG-17), Devanagari input (WP-ENG-18); the HTTP API and MCP (WP-API-02, WP-AGT-02), which left v1 on 31 December 2026 (ADR-023). |
| MS-6 | Agents after v1 | WebMCP adapter and Code Mode evaluation; the public benchmark (WP-QA-05) is planned here too (ADR-023). Static agent files moved into MS-4 on 6 December 2026, because they are in v1 scope. |

## Releases and npm

Packages are made and checked by `tools/release`, staged from CI with provenance, and public once the maintainer approves them on npm ([§@sec-npm], WP-OPS-06, ADR-053). 0.1.0 is the first version there. Two conditions govern what is published:

- **Code readiness.** `0.x` pre-releases come after MS-2 (exact parity, CLI works); `1.0` ships with the public launch at MS-4.
- **Data rights.** `@zihaf/data` carries the lexicon converted from Aruuz and is published under GPL-2.0-only with credit (ADR-025).

The `@zihaf` scope is reserved through the npm organisation (#64), so the names cannot be taken. The unscoped name `zihaf` is to be published after v1, so that `npx zihaf` runs the command (decided 1 January 2027, #113); until then it is not reserved.

## Parallel streams

MS-0 needs no code beyond the spike and the reference matcher, and runs alongside WP-ORC-01, WP-ORC-02 and WP-DAT-01 (local only). After MS-1, four streams run with little coordination: engine (the WP-ENG packages); data and rules (WP-DAT-04/05, WP-QA-06/07); web skeleton and metre details (WP-WEB-01, WP-WEB-05, WP-AGT-01); research (WP-RES-01..04). Good first issues come mostly from the second stream.
