# Risks and technical debt {#sec-risks}

## Risk register

Likelihood (L) and impact (I); reviewed when a milestone closes.

| ID | Risk | L | I | Mitigation |
|-------------|-------------------------------------------------------------|:---------:|:---------:|------------------------------------------------------------|
| RSK-01 | Finding and reading published sources takes longer than planned. | [Med]{.badge} | [High]{.badge} | The open questions of parts A to C are answered (#183); a 20-line pilot before the golden lines (#116); generated corpora need no source. |
| RSK-02 | Dictionary provenance or licence is restrictive. | [Med]{.badge} | [High]{.badge} | Use under the upstream GPL-2.0 (ADR-025); the author was asked and has not replied (OQ-01, ADR-029); keep per-entry origin IDs; be ready to rebuild disputed parts. |
| RSK-03 | Original author objects to a competing rebuild. | [Med]{.badge} | [Med]{.badge} | Contacted 2 Dec 2026, no reply (OQ-01, ADR-029); collaboration stays open; credit prominently. |
| RSK-04 | Legacy classes do not build or run headless. | [Med]{.badge} | [High]{.badge} | Shims only; Windows runner fallback. |
| RSK-05 | Oracle collation differs from what production used. | [Med]{.badge} | [Med]{.badge} | MySQL 5.6 with the dump's default collation; validate on the stored Ghalib ghazals. |
| RSK-06 | Maintainer bandwidth; project stalls. | [High]{.badge} | [High]{.badge} | Small, independently useful work packages; this document lets others continue. |
| RSK-07 | Contribution quality drifts. | [Med]{.badge} | [Med]{.badge} | Enforced gates; behaviour diff on every PR; code owners. |
| RSK-08 | Costs learned from classical verse disfavour modern usage. | [Med]{.badge} | [Med]{.badge} | Smoothing, cost ceilings, modern lines in the golden set; parity profile. |
| RSK-09 | Unknown-word guesses are confidently wrong. | [Med]{.badge} | [Med]{.badge} | Mark them clearly; show alternatives; word reports feed the lexicon. |
| RSK-10 | Cloudflare changes free-plan limits. | [Low]{.badge} | [Med]{.badge} | Thin platform layer on standard Web APIs; static site portable. |
| RSK-11 | WebMCP or Code Mode change or disappear. | [High]{.badge} | [Low]{.badge} | Both deferred after v1 (ADR-023). |
| RSK-12 | A poet's copyright status differs by country. | [Low]{.badge} | [Med]{.badge} | Public domain in both Pakistan and India; citation per line; remove on request. |
| RSK-13 | Nastaliq is slow or heavy on low-end phones. | [Med]{.badge} | [Med]{.badge} | Font subsets; Naskh for dense views; measured in BM-INT-02. |
| RSK-14 | 30% of legacy entries have no language, so final-vowel flexibility may be wrong for Arabic and Persian words among them. | [Med]{.badge} | [Med]{.badge} | Report affected words; frequent ones are looked up first in cited dictionaries; an origin is never guessed ([App. @sec-formats]). |
| RSK-15 | New toolchain majors are young: Bun 1.4 (rewritten in Rust), TypeScript 7 (7.1 in use; programmatic API stable from that version), Oxfmt (pre-1.0). | [Med]{.badge} | [Low]{.badge} | Versions pinned; engine uses only web-standard APIs and runs on Node too; cross-runtime golden run (not built yet, #112); Biome or Node remain drop-in fallbacks. |
| RSK-16 | Some questions have no published answer, so provisional defaults stay in place and some are wrong for Urdu practice. | [Med]{.badge} | [Med]{.badge} | Every provisional default is marked in the rules and the question sheet; benchmarks report results with and without the disputed licences; launch needs no disputed rule (ADR-036). |

## Known technical debt

- The catalogue starts as legacy's enumerated list (152 metres), not generated from zihafat.
- Rubai coverage starts at legacy's 12 metres (OQ-04).
- The oracle reproduces the 2015 engine, not the live aruuz.com.
- Islah edit costs start hand-set until enough corruption data exists to tune them.
