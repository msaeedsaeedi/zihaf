---
id: ADR-023
title: "Focused v1 scope"
status: accepted
---

**Context.** The plan carried channels and pipelines that do not serve taqti or islah directly, each with its own code, tests, privacy text and operations.

**Decision.** v1 is taqti, islah, metre pages, reports, offline use, npm packages and CLI, HTTP API and remote MCP. Deferred until after launch: unknown-word collection (FR-LEX-03), WebMCP (FR-AGT-03), the Code Mode evaluation (WP-AGT-04), rhythm playback (FR-MTR-02) and the public benchmark (WP-QA-05). Devanagari input and qafiya/radif were already later.

**Consequences.** D1 holds only reports and the audit log; no opt-in flow to design (OQ-06); milestone MS-6 shrinks to remote MCP and static agent files.

**Approved.** By the maintainer, 4 December 2026.

**Amended 5 December 2026.** Also out of scope: Roman-script input (C-09), an index of known or published lines (no originality check), and social features, challenges or gamification. Hindi and zamzama metres move into v1 as a Must (FR-TAQ-09).

**Amended 6 December 2026.** Remote MCP and static agent files are v1, so they move from MS-6 into MS-4; MS-6 now holds only the post-v1 agent work (WebMCP, Code Mode).

**Owners, added 17 December 2026.** Each deferred item has a work package in Chapter 15: unknown-word collection WP-DAT-08, WebMCP WP-AGT-03, the Code Mode evaluation WP-AGT-04, rhythm playback WP-WEB-09, the public benchmark WP-QA-05, Devanagari input WP-ENG-18, qafiya and radif WP-ENG-17.

**Amended 17 December 2026.** The public benchmark (WP-QA-05) is planned in MS-6, where the tracker already has it (#44). MS-6 holds the work after v1 that is not metre coverage: WebMCP, the Code Mode evaluation and the public benchmark.

**Amended 25 December 2026.** Explanations and repair suggestions come after v1; v1 keeps the diagnosis (ADR-048).

**Amended 31 December 2026.** The HTTP API (WP-API-02, #56) and MCP, remote and in the CLI (`zihaf mcp`; WP-AGT-02, #58), come after v1. They are planned in MS-5, beside the metre coverage, not in MS-6. Until then, programs and agents can scan with the npm packages and the CLI; the static agent files stay in v1.

**Changed since.** The metre pages are gone: a metre's details are in the bahr dialog (ADR-045).
