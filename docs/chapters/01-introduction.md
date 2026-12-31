# Introduction and goals {#sec-intro}

## Purpose

This document is the reference for building Zihaf, an open-source rebuild of the Aruuz Urdu prosody engine. It records the requirements, the architecture, the decisions behind it and the plan of work. Every requirement, decision, risk and work item has a stable ID, so the tracker and the code link to this document rather than restating it.

## Product vision

::: {.keybox title="Vision"}
A poet types a line of Urdu verse and, while typing, sees its metre, its feet and the weight of every syllable. When a line breaks the metre, Zihaf points to the word that breaks it, explains why in Urdu or English, and suggests what would fit. It runs in the browser, works offline, costs nothing to operate, and every verdict can be traced to a written, tested rule. The explanations and suggestions come after v1 (ADR-048).
:::

Zihaf aims at four properties. Some are not unique: taqti.org says it also scans on the device, offline, with repair suggestions, and arooz.org and urdubahr.com also say when they are unsure (their own claims, [§@sec-landscape]). The survey found none of the four documented as a whole in one tool, as far as public pages show on 16 December 2026; it does not rank tools.

Explainable
: Every syllable weight and every deviation carries the IDs of the rules that produced it; explanations, after v1, are generated from those IDs.

Live
: Scanning runs on the user's device, fast enough to update on every keystroke (QR-03). Running on the device and offline is not new; the measured speed is what Zihaf adds.

Measured in public
: Engine, data and benchmark are open. Accuracy is a published number on a published dataset. Other open engines exist (Aruuz Nigar); for the closed tools read, we found no published method or data.

Honest when unsure
: A line that fits only a rare metre, or two close readings, is reported as *not sure*, not as a fit. Accepting broken lines is the most common failure in the tools tested ([§@sec-ev-tools]); the survey has not tested taqti.org.

## Scope

| Category | Content |
|--------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| v1 | Taqti’ (scansion) of lines and poems; islah (diagnosis of metre errors: the misra, the word and the foot; explanations and repair suggestions come after v1, ADR-048); each metre's details; report-a-mistake flow; offline use; CLI and npm packages; static files for AI agents (ADR-023). |
| Later (v1.x) | HTTP API; agent access through an MCP server; larger metre catalogue; qafiya and radif checks; Devanagari input; in-page agent tools (WebMCP); rhythm playback; opt-in unknown-word collection; public benchmark (ADR-023). |
| Not planned for v1 | Word lookup (a dictionary view of a word's readings) in the UI, API, MCP and CLI. The lexicon remains internal engine data. May return after v1. |
| Out of scope | User accounts, saved poems, poetry browsing or publishing, shareable result links, social features, challenges or gamification, Roman-script input, an originality check against published lines, generative AI in the engine (C-08), proprietary data sources. |

Without accounts or share links, the only user content the system ever stores is a report the user chooses to submit (ADR-011, [§@sec-privacy]).

## Stakeholders

| Stakeholder | Interest | Involvement |
|----------------------------------------|----------------------------------------------------------|-----------------------------------------------------------|
| Poets and learners | Correct verdicts, clear explanations, speed on a phone | Use the site; send reports |
| Maintainer | A correct, maintainable, zero-cost system | Owns architecture and reviews |
| Prosody scholars | Rules that match established aruuz | Their published work settles the rules and the golden corpus (ADR-036) |
| Original author | Credit, licence respected | Asked about licence and data provenance; no reply (OQ-01, ADR-029) |
| Contributors | Clear standards, approachable tasks | Data, rules, engine, UI |
| AI agents | Accurate, versioned answers | CLI and npm packages, static files; an MCP server after v1 |

## Quality goals {#sec-quality-goals}

Ranked; when two conflict, the higher one wins. [Chapter @sec-requirements] makes each measurable.

| \# | Goal | Meaning here | Measured by |
|:----:|--------------------------------|----------------------------------------------------------------------------------------------|------------------------|
| 1 | Correctness | Every behaviour is a numbered rule with tests; no result changes silently. | QR-01, QR-02, QR-07 |
| 2 | Explainability | Every deviation names a word and a rule. | FR-ISL-03; QR-12 once there are explanations (ADR-048) |
| 3 | Interactive speed | Results while typing on a mid-range phone. | QR-03–QR-06 |
| 4 | Frugality | Free hosting tiers; no servers to patch. | QR-09 |
| 5 | Contributability | A volunteer can make a correct change safely. | QR-14 |

Privacy (QR-10) is a constraint, not a ranked goal: no design may send poem text off the device without explicit consent.

## Name and attribution

Zihaf ([زحاف]{.ur}, the systematic alteration of a metrical foot) is an independent rebuild of `github.com/sayedzeeshan/Aruuz`: new code, written from scratch, that derives its prosody rules, metre catalogue and lexicon from his work and therefore stays under GPL-2.0 (ADR-014). It is not a fork: the repository does not carry the upstream history or source, and the oracle builds the original engine from upstream at a pinned commit. The original author is credited in `NOTICE`, on the site and in this document. He was contacted on 2 December 2026 and has not replied, so Zihaf goes ahead as an independent rebuild; a reply reopens the question (OQ-01, ADR-029).
