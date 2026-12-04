---
id: ADR-001
title: "Scansion runs in the browser"
status: accepted
---

**Context.** The free plan allows 10 ms CPU per Worker request; live scanning needs a result per keystroke.

**Decision.** The engine runs in a Web Worker on the user's device; the server runs the same engine only for the API and MCP.

**Consequences.** Instant results, offline use, zero per-user cost, privacy by default. The lexicon must be small enough to download (QR-06).
