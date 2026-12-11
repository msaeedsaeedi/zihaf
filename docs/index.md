# Document control {.unnumbered}

## Revision history {.unnumbered}

| Version | Date | Change |
|--------------|----------------------|------------------------------------------------------------------------------------------------------------------------|
| 0.1.0 | 2 Dec 2026 | First complete draft (working title "Qalam"). |
| 0.2.0 | 3 Dec 2026 | Renamed to Zihaf. Word lookup removed from scope (deferred). Code listings moved out of the architecture chapters into reference appendices A–C as field tables. Legacy facts re-verified against the source; corrections in [§@sec-legacy-data]. Prose shortened; diagrams redrawn; new theme. |
| 0.3.0 | 4 Dec 2026 | Architecture review 1. Toolchain moved to TypeScript 7, Bun, Oxlint/Oxfmt, Astro 7 with Preact islands, MCP SDK v2 (ADR-017, ADR-018). One Worker for site, API and MCP (ADR-019). Static output budget of 400 files, no per-word or per-language pages (ADR-020, QR-15). One operation registry (ADR-021). Report triage by hourly batch (ADR-022). Focused v1 scope approved by the maintainer (ADR-023). Five packages instead of eight. Trunk-based development with one CI gate (ADR-024). |
| 0.4.0 | 5 Dec 2026 | Research findings applied. New appendix F (evidence) with sources, sample sizes and the test set in `docs/evidence/`. No generative models (C-08); Urdu script only (C-09). Hindi metre a Must. Reading and metre priors, metre families, per-metre extra short, implied izafat, result levels with "not sure", islah against the poem's or a pinned metre, over-acceptance benchmark (QR-16). Amendments to ADR-006, ADR-008, ADR-023. |
| 0.4.1 | 5 Dec 2026 | Benchmark at scale added to the Evidence appendix: urdubahr.com's in-page engine and Aruuz-Nigar on 3,260 Ghalib lines, 1,000 broken lines and 1,000 prose sentences, with the scripts in `docs/evidence/tools/`. QR-16 now states a concrete bar. |
| 0.5.0 | 6 Dec 2026 | Phase 0, first pass, after an external review. Lattice state now includes the syllable offset, with a reference matcher before the kernel (ADR-007 amended, WP-ENG-14). Registry split: operation table in the engine, Zod schemas in the worker (ADR-021 amended). Engine defaults and channel ceilings for the islah budget. Provenance stated as an independent rebuild; no vendored legacy tree. Static agent files and remote MCP moved into MS-4 (ADR-023 amended). New MS-0 architecture baseline, toolchain spike and issue backlog. Rule specification skeleton (`docs/prosody/rules.md`) and *proposed* status. Planned assets marked as planned. Development and test split. New research chapter ([Ch. @sec-research]), WP-RES-01..04, OQ-16, OQ-17. |
| 0.5.1 | 6 Dec 2026 | Data used under the upstream GPL-2.0 while the author has not replied (ADR-025); OQ-01 no longer blocks. Expert approached with a working preview at MS-3 (ADR-026); golden v0 maintainer-labelled and marked unreviewed. |
| 0.5.2 | 6 Dec 2026 | Toolchain spike (WP-OPS-04): TypeScript 7.0, Bun 1.4, Oxlint, Oxfmt, Astro 7.4, Preact 11 and Zod 4 pass together; OQ-11 closed (`astro check` on TypeScript 6 in `apps/web`). ADR-018 amended. Rule for optional fields in engine types. |
| 0.5.3 | 6 Dec 2026 | Reference matcher and prototype kernel (WP-ENG-14) in `packages/engine`: agreement on 10,000 random lattices, matches and cheapest paths; MS-0 condition 3 met. R-MTR-010 entry: a caesura needs a plain boundary. CI runs the code checks. |
| 1.0.0 | 6 Dec 2026 | Architecture baseline (MS-0). All five conditions met: rule specification v1 skeleton with statuses; data provenance by ADR-025; exact matching proven against the reference matcher (WP-ENG-14); toolchain spike passed (OQ-11); no known inconsistency. ADR-014 accepted; `AUTHORS` added. From this version, design changes go through ADRs. |
| 1.0.1 | 6 Dec 2026 | Oracle harness built (WP-ORC-01): the legacy classes run unchanged under Mono against MySQL 5.6; the Windows fallback is not needed. |
| 1.0.2 | 6 Dec 2026 | Oracle validated (WP-ORC-02): 35 of 37 lines of the stored Ghalib ghazals reproduce their metre, both misses explained as lexicon gaps; case-insensitive table names needed. |
| 1.0.3 | 6 Dec 2026 | Rule specification extracted (WP-DAT-04): every rule cites its legacy line or source; legacy pipeline corrected (suffix derivation, overwriting line rules, poem level); LD-16, LD-17. |
| 1.0.4 | 6 Dec 2026 | Normaliser and tokeniser built (WP-ENG-01): property tests for idempotence, monotone position map and diacritic invariance; parity cleaning agrees with the oracle on 62 lines; rule R-TOK-040 (line budget). |
| 1.0.5 | 6 Dec 2026 | Lexicon migrated (WP-DAT-01): 96,348 legacy rows reconcile to 95,599 written, 578 dropped, 171 held; cleaning report in `data/lexicon/migration/`; App. B lexicon format settled (file names, IDs for plurals and variations, multiple exception codes); R-LEX-001 corrected (variations are added, not substituted). |
| 1.0.6 | 6 Dec 2026 | Metre catalogue exported (WP-DAT-03): 152 metres and 37 feet as TSV in `data/catalogue/` (planned as YAML in `data/metres/`), rebuilding the legacy arrays exactly; lint L-20–L-27 and R-MTR-040 checks with waivers for eight legacy entries; anomaly report; frequency defaults to the legacy usage flag (OQ-14). The caesura defect is renumbered LD-18, because LD-16 was already taken. |
| 1.0.7 | 6 Dec 2026 | Lexicon lint (WP-DAT-02): L-01–L-11 in CI through `bun run lint:data`, also run for data-only pull requests; L-04 checks syllables against pronunciation conventions and L-05 numbers senses among base rows; 1,198 legacy findings baselined for review; L-12 moves to WP-ENG-03. |
| 1.0.8 | 6 Dec 2026 | MS-1 test review, engine text stage: parity fixture grows to 143 oracle lines (every deleted character, .NET white-space character and diacritic); exact-value tests for tokeniser and normaliser; R-NRM-013 lists its 15 consonants. |
| 1.0.9 | 7 Dec 2026 | MS-1 review, data: the L-04 article rule no longer hides lost letters (1,212 legacy findings baselined); a non-integer sense is L-06; more migration parity notes; tests for every data mutant the review left alive, except two equivalent ones; CI checks the oracle scripts; a hand-run workflow regenerates `data/` and fails on any change. |
| 1.0.10 | 7 Dec 2026 | Weight assignment (WP-ENG-03): legacy `assignCode`, the letter-count scans and the unknown-word guesswork ported line by line; the port agrees with the oracle on all 97,758 lexicon readings in each weighing context and on 15,407 seeded random inputs, including those where legacy throws (`docs/evidence/weights-parity.md`). Lint L-12 compares the lexicon's weights with legacy's. Oracle driver 3 adds the `assign`, `words` and `guess` modes. |
| 1.0.11 | 7 Dec 2026 | Contributor docs (WP-DOC-01): `AGENTS.md` states the non-negotiables for AI coding agents (§12); CONTRIBUTING points to it. |
| 1.0.12 | 7 Dec 2026 | MS-1 close reviews acted on: R-G2P-900 states how legacy counts letters (ھ and ں counted, shadda not doubled); the weighing contexts trim as .NET does and read only homograph suffixes 1–12; L-12 contexts legacy never reaches are counted by cause; §12 CI text matches the workflow; `AGENTS.md` lists the generated files. |
| 1.0.13 | 8 Dec 2026 | Lexicon build and read (WP-ENG-02): a minimal automaton over lookup keys with 12-byte reading records in legacy source order (R-LEX-001, R-LEX-060), weights precomputed; 778 KB after brotli against the 1.2 MB budget (QR-06). Its lookups agree with the oracle on 40,872 of 41,180 single-word keys; each other key has a recorded cause (`docs/evidence/lexicon-artefact.md`). |
| 1.0.14 | 8 Dec 2026 | Repository and CI (WP-OPS-01): `bun run build` writes the placeholder site and the artefacts to `apps/web/dist`; CI checks the 400-file budget (QR-15) and scans each pull request for secrets; per-PR previews on Cloudflare with a token limited to Workers Scripts (§12, "Previews"). |
| 1.0.15 | 8 Dec 2026 | §12 "Previews": the first deploy confirmed that Workers Scripts edit is the only permission the token needs. |
| 1.0.16 | 8 Dec 2026 | Corpora, first part (WP-DAT-05): Ghalib's text and a differential set of 19,265 lines from Urdu Wikisource with pinned revisions; the 70/30 split by poem with a held-out hash list; the spot-check set; a trusted broken set of 612 lines; lint L-30–L-35. Metre labels and golden v0 wait for OQ-08. |
| 1.0.17 | 10 Dec 2026 | Corpus cleaning (WP-DAT-05): a section cut by a pasted heading and repeated section numbers are dropped (one Ghalib ghazal), as are editors' notes and heading-only lines; footnote marks inside lines become spaces. Ghalib 3,159 lines in 271 ghazals; differential 19,264; broken set rebuilt, 622 lines. |
| 1.0.18 | 10 Dec 2026 | Noon-ghunna variant (WP-DAT-07, R-WGT-050): a ں spelling not in the lexicon reads as its ن entry without the final short, built into the lexicon artefact (format 2) for the improved profile. Coverage rows: 96 words legacy guesses at in the development Ghalib lines, cited to Platts and the Rekhta Dictionary and read only by the improved profile (R-LEX-001); 795 KB after brotli. |
| 1.0.19 | 10 Dec 2026 | Evaluation protocol (WP-RES-01, ADR-027): six pre-registered hypotheses, held-out test sets, cutoffs chosen on development data, paired bootstrap over poems with Holm's procedure, and what is reported if a claim fails (`docs/evidence/eval-protocol.md`). Over-acceptance is tested on unfiltered corruptions of held-out lines; costs learned without the test poet are reported as a secondary profile. |
| 1.0.20 | 10 Dec 2026 | MS-1 close review: lint L-02 ties an ID's prefix to the row's kind and the build refuses an `n:` row that is not a base row, so no new row reaches the parity profile; the lookup-parity generator sends the oracle only the keys of legacy's dictionary; the `regenerate` workflow no longer reruns the legacy migration; held-out guard and preview-token wording made exact. |
| 1.0.21 | 10 Dec 2026 | Lattice, parity profile (WP-ENG-04, part 1): legacy cross-word rules ported in legacy order and checked against the oracle's new `crossword` mode (driver 4) on 4,000 random lines; parity lattice in legacy tree order with rule IDs on every edge. Rule entries R-CRW-010/011/030 corrected from the oracle (line-final izafat, the ی case, alif-wasl after the article). Oracle README: `words` mode already applies izafat. |
| 1.0.22 | 10 Dec 2026 | Lattice, improved profile (WP-ENG-04, part 2): ataf and alif-wasl are optional edges at a licence cost, typed izafat and the article still replace the plain reading; izafat and ataf boundaries are vowel-carried and alif-wasl boundaries consonant-carried (R-MTR-010); the added vowel is split into a free short and a costed long edge. Provisional licence costs of 1 until WP-ENG-09. Rule entries state each improved-profile difference from legacy. |
| 1.0.23 | 10 Dec 2026 | Matcher, parity profile (WP-ENG-05, part 1): catalogue artefact; legacy's metre forms as kernel patterns with two new tokens (`S`, a short `x` does not fill; `X`, a syllable only `x` fills) and legacy's partial caesura check; agrees with the oracle's new `metre` mode (driver 5) on 4,000 random lines and every reading path. Work counters count machine-word operations. Rule entries R-MTR-001/002/003 state legacy's parity details. |
| 1.0.24 | 10 Dec 2026 | Matcher, improved profile (WP-ENG-05, part 2): each metre takes only the extra shorts its catalogue entry allows, at a licence cost (provisionally 1); the caesura falls after a caesura short; patterns carry a cost in the kernel; for each metre the cheapest form and path, ordered by cost. Differences from legacy limited to those the rule entries name. |
| 1.0.25 | 10 Dec 2026 | Lookup-time readings, parity profile (issue #86): suffix derivation, guesswork, compound split and `---` in legacy order (R-LEX-020, R-LEX-030, R-G2P-900, R-G2P-910), tested against the oracle on 6,700 seeded words after the parity line cleaning (R-NRM-900); the one known difference, a legacy exception on a one-letter vowelled form, documented under R-LEX-020. |
| 1.0.26 | 11 Dec 2026 | Hindi and zamzama metres, parity profile (WP-ENG-06): legacy's two state machines run over the lattice and count each metre as legacy lists it (R-MTR-020); readings with characters other than `= - x` get no edge. The oracle gains a `scan` mode (driver 6) for raw lines; on 3,611 lines (3,561 of Mir, 50 of the spot-check set) the whole parity pipeline gives legacy's metres, except through held lexicon rows and the lookup-parity differences of R-LEX-001. |
| 1.0.27 | 11 Dec 2026 | Engine API (WP-ENG-12, part 1): `createEngine` with scan line, scan poem, islah, metres and versions in both profiles; every field of the result schema, with fields later work packages fill set to null or empty and flagged by diagnostics; the operation table with each channel's ceilings; Zod schemas in `apps/worker` and the generated JSON Schema `packages/engine/schema/zihaf.schema.json`. Result levels as built: R-RNK-040. |
| 1.0.28 | 11 Dec 2026 | CLI (WP-ENG-12, part 2): `zihaf scan`, `islah`, `metres`, `version`, `lint` and `build-data` in `apps/cli`, through the operation table with the CLI's ceilings; artefacts checked against `version.json`; `bench`, `diff` and `mcp` named with the work packages that build them. |
| 1.0.29 | 11 Dec 2026 | Behaviour diff (WP-QA-01): `zihaf diff` compares every development corpus result between a git ref and the working tree in both profiles; the `behaviour` workflow posts it on each pull request and asks for the `behaviour-change` label when results change (§11). The held-out part is never scanned. |
| 1.0.30 | 11 Dec 2026 | Previews (§12): each pull request gets a Worker Preview, deleted with its GitHub deployments marked inactive when the pull request is merged or closed. §9 records that the deployment from `main` is not built yet. |
| 1.0.31 | 11 Dec 2026 | Benchmark harness (WP-QA-02, ADR-028): `zihaf bench` runs engine configurations as variants and reports acceptance, legacy agreement, work counters, time and sizes in `docs/evidence/benchmark.md`; the `behaviour` workflow compares work counters between base and head, fails above +10% until the `work-increase` label acknowledges it, and publishes interleaved wall times. |
| 1.0.32 | 11 Dec 2026 | Deferred work has an owner (CONTRIBUTING.md, "Deferred work"): the improved profile's lookup sources and reading rules become WP-ENG-15 (#109) and WP-ENG-16 (#110); rule entries name the issue for each part not built; a test checks that every deferral in the docs names its owner and that every cost and test a rule names exists. R-WGT-030 corrected: legacy has no general final-cluster rule (oracle). |
| 1.0.33 | 11 Dec 2026 | Second-look audit (`docs/evidence/second-look-audit.md`): rule examples rerun on the oracle, three corrected (R-LEX-060, R-WGT-060, R-WGT-080) and five cross-word examples now give the code and the metrical reading apart; closed issues checked against their criteria; owners filed for the gaps (#112, #113, #114, R-LEX-040 in #110). |
| 1.0.34 | 11 Dec 2026 | No replies from the original author or Pritchett (ADR-029): OQ-01 and OQ-08 closed. Metre labels, golden v0, the broken-set check and the coverage-row review come from the expert through a new review dashboard (WP-QA-06); Pritchett's metre per Ghalib ghazal is cited as a cross-check that the expert does not see while labelling. WP-DAT-05 and WP-DAT-07 keep the parts that need no expert. |
| 1.0.35 | 11 Dec 2026 | Pritchett's metre per Ghalib ghazal fetched politely from her new address (franpritchett.com) and matched to the development poems by first verse (`data/corpus/pritchett-ghalib.tsv`, ADR-029 revised); R2's address updated. |

## Status {.unnumbered}

Baseline (version 1.0, MS-0). The design is fixed; a change to it needs an ADR, and every release adds a row above. Items marked [TBD]{.badge} need a decision from a named person ([Chapter @sec-open]). Numbers marked [Target]{.badge} are planning estimates; each becomes binding only when the first benchmark run measures a baseline and an ADR records the budget.

## Basis of facts {#sec-basis .unnumbered}

This document is the project's source of truth, so every factual statement has a stated basis.

| Kind of statement | How it was established | State |
|--------------------------------------|------------------------------------------------------------------------------------------------|----------------------|
| Legacy code and data | Read from `sayedzeeshan/Aruuz` at commit `058fcd6`; row counts and data-quality figures computed by script from `DB/AruuzDB.sql`; cited line numbers checked on 3 Dec 2026. | [Verified]{.badge} |
| Cloudflare free-plan limits | Request, CPU and D1 limits checked against Cloudflare documentation on 3 Dec 2026 [@R17; @R18]; 20,000 static files per version, 64 MiB script size and 1 s start-up checked on 4 Dec 2026 [@R17; @R35; @R36]. | [Verified]{.badge} |
| Tool versions | Major lines as of 4 Dec 2026 from vendor announcements and release pages: TypeScript 7.0 [@R30], Bun 1.4 [@R32], Astro 7 [@R33], MCP specification 2026-07-28 and TypeScript SDK v2 [@R34], Oxlint type-aware rules [@R31]. Exact versions that work together were checked by the toolchain spike on 6 Dec 2026 (`docs/evidence/toolchain-spike/`). | [Verified]{.badge} |
| Peer projects and competitors | Public pages as of 2 Dec 2026; four tools spot-checked by hand on ≤50 lines on 4 Dec 2026 ([App. @sec-evidence]). Small samples: indications, not rankings. | [Unverified]{.badge} |
| Research findings | Primary sources read in full; one run of Aruuz-Nigar over Ghalib's diwan; method and scripts in [App. @sec-evidence] and `docs/evidence/`. | [Verified]{.badge} for what was measured |
| Performance, size, accuracy | Design estimates. Only a correctness prototype of the matcher exists; nothing has been measured yet. | [Target]{.badge} |
| Prosody rules and examples | Follow the legacy engine and Pritchett [@R1]; authoritative only after expert sign-off. | [Unverified]{.badge} |
| Research venue dates | Reported by the maintainer on 6 Dec 2026 ([§@sec-research-venues]). | [Unverified]{.badge} |

## Reviewers {.unnumbered}

| Role | Reviews | State |
|------------------------------------------------|--------------------------------------------------|----------------------------------------------------------|
| Maintainer | Whole document | Author |
| Prosody expert | [Ch. @sec-primer], -@sec-engine; rules; golden corpus | [Not named]{.badge} |
| Original author (S. Z. Asghar) | [Ch. @sec-intro], -@sec-legacy; licence | Contacted 2 Dec 2026 |

## Identifiers {.unnumbered}

IDs are stable and never reused; withdrawn items keep their ID with status [Superseded]{.badge}.

| Prefix | Meaning | Defined in |
|------------------------------|------------------------------------------------------------------------------------------------|------------------------------|
| FR, QR | Functional, quality requirement | [Ch. @sec-requirements] |
| C, A | Constraint, assumption | [Ch. @sec-requirements] |
| R-xxx-nnn | Prosody or engine rule | Rule specification; families in [§@sec-rulefamilies] |
| L | Data lint rule | [App. @sec-formats] |
| INT, RS | Interface, runtime scenario | [Ch. @sec-interfaces], -@sec-runtime |
| BM | Benchmark | [Ch. @sec-verification] |
| ADR | Architecture decision | [Ch. @sec-decisions] |
| RSK, OQ | Risk, open question | [Ch. @sec-risks], -@sec-open |
| WP, MS | Work package, milestone | [Ch. @sec-wbs] |
| LD | Legacy defect | [App. @sec-defects] |

::: {#contents}
:::
