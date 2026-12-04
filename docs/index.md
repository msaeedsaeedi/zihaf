# Document control {.unnumbered}

## Revision history {.unnumbered}

| Version | Date | Change |
|--------------|----------------------|------------------------------------------------------------------------------------------------------------------------|
| 0.1.0 | 2 Dec 2026 | First complete draft (working title "Qalam"). |
| 0.2.0 | 3 Dec 2026 | Renamed to Zihaf. Word lookup removed from scope (deferred). Code listings moved out of the architecture chapters into reference appendices A–C as field tables. Legacy facts re-verified against the source; corrections in [§@sec-legacy-data]. Prose shortened; diagrams redrawn; new theme. |
| 0.3.0 | 4 Dec 2026 | Architecture review 1. Toolchain moved to TypeScript 7, Bun, Oxlint/Oxfmt, Astro 7 with Preact islands, MCP SDK v2 (ADR-017, ADR-018). One Worker for site, API and MCP (ADR-019). Static output budget of 400 files, no per-word or per-language pages (ADR-020, QR-15). One operation registry (ADR-021). Report triage by hourly batch (ADR-022). Focused v1 scope approved by the maintainer (ADR-023). Five packages instead of eight. Trunk-based development with one CI gate (ADR-024). |

## Status {.unnumbered}

Draft for review. Items marked [TBD]{.badge} need a decision from a named person ([Chapter @sec-open]). Numbers marked [Target]{.badge} are planning estimates; each becomes binding only when the first benchmark run measures a baseline and an ADR records the budget.

## Basis of facts {#sec-basis .unnumbered}

This document is the project's source of truth, so every factual statement has a stated basis.

| Kind of statement | How it was established | State |
|--------------------------------------|------------------------------------------------------------------------------------------------|----------------------|
| Legacy code and data | Read from `sayedzeeshan/Aruuz` at commit `058fcd6`; row counts and data-quality figures computed by script from `DB/AruuzDB.sql`; cited line numbers checked on 3 Dec 2026. | [Verified]{.badge} |
| Cloudflare free-plan limits | Request, CPU and D1 limits checked against Cloudflare documentation on 3 Dec 2026 [@R17; @R18]; 20,000 static files per version, 64 MiB script size and 1 s start-up checked on 4 Dec 2026 [@R17; @R35; @R36]. | [Verified]{.badge} |
| Tool versions | Major lines as of 4 Dec 2026 from vendor announcements and release pages: TypeScript 7.0 [@R30], Bun 1.4 [@R32], Astro 7 [@R33], MCP specification 2026-07-28 and TypeScript SDK v2 [@R34], Oxlint type-aware rules [@R31]. Exact minor versions are pinned when code starts. | [Verified]{.badge} / [Unverified]{.badge} |
| Peer projects and competitors | From their public pages as of 2 Dec 2026; not independently tested. | [Unverified]{.badge} |
| Performance, size, accuracy | Design estimates; nothing has been built or measured yet. | [Target]{.badge} |
| Prosody rules and examples | Follow the legacy engine and Pritchett [@R1]; authoritative only after expert sign-off. | [Unverified]{.badge} |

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

```{=latex}
{\hypersetup{linkcolor=ink}\tableofcontents}
```
