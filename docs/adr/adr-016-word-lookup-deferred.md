---
id: ADR-016
title: "Word lookup deferred"
status: accepted
---

**Context.** A dictionary view of words (UI page, API endpoint, MCP tool, CLI command) is a second product beside taqti and islah, with its own expectations of coverage and meaning.

**Decision.** Remove it from v1. The lexicon stays internal engine data; repair suggestions remain part of islah results.

**Consequences.** Smaller interface surface and work plan; FR-LEX-01 withdrawn. May return after v1 through a new ADR.
