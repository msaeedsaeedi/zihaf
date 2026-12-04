---
id: ADR-013
title: "Layered agent access; Code Mode deferred"
status: accepted
---

**Decision.** In order: static files and npm/CLI with stdio MCP; remote MCP with batch tools; WebMCP behind feature detection. Code Mode evaluated later (WP-AGT-04). Under ADR-023, v1 stops after remote MCP.

**Consequences.** Cheapest, most robust channels first; experimental APIs isolated in adapters.
