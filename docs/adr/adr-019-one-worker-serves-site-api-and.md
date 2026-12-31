---
id: ADR-019
title: "One Worker serves site, API and MCP"
status: accepted
---

**Decision.** A single Worker with static assets. Requests to `/api/*` and `/mcp` run the script; every other path is served from the assets without running it (since ADR-054 the script also runs for a file that is not there). The same Worker runs the hourly job (retention since ADR-051).

**Consequences.** One deploy, one version, one preview per pull request; site and API cannot drift apart and roll back together.
