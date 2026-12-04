# Interfaces {#sec-interfaces}

All interfaces expose the same engine and the same result schema. For the same input, versions and configuration, the browser, API, MCP server and CLI return byte-identical results (QR-07). Exact fields, endpoints and messages are in Appendices -@sec-schema and -@sec-app-interfaces.

::: {#fig-interfaces}
```{=latex}
\input{figures/interfaces}
```

Interfaces around the engine. Every channel returns the same result schema. Dashed: WebMCP tools call the page's engine worker; static files are generated from the engine's catalogue at build time.
:::

| ID | Interface | Contract | Consumers |
|------------|----------------------------------|------------------------------------------------------------------------------------------|--------------------|
| INT-01 | Engine library | Created from artefact buffers and a configuration. Offers: scan a line, scan a poem, islah, list metres. Synchronous, pure; never fails on user input; fails only on corrupt artefacts. | all channels, npm users |
| INT-02 | Result schema | JSON, published as JSON Schema. Adding optional fields is a minor version; removing or changing fields a major one. | all |
| INT-03 | Worker messages | Initialise, scan poem, islah, cancel; replies result, update, error. Latest request wins while typing. | site UI |
| INT-04 | HTTP API | `/api/v1`: scan, islah, metres, version, reports. JSON; errors as problem details [@R14]; OpenAPI published. | integrators, agents |
| INT-05 | Remote MCP | Read-only, Streamable HTTP, stateless per the 2026-07-28 specification (no sessions). Tools: scan poem, islah, list metres, get metre. | AI agents |
| INT-06 | WebMCP | Same tools registered in the page, executed by the user's own engine worker; feature-detected. Deferred after v1 (ADR-023). | browser agents (later) |
| INT-07 | Static files | `llms.txt`, `llms-full.txt`, `metres.json`, OpenAPI, manifest: five files, regenerated each build. | crawlers, agents |
| INT-08 | CLI | Scan, islah, metres, lint, build data, bench, diff, stdio MCP. | developers |

## Design rules

- **One engine, one registry.** Every channel is an adapter; none adds prosody logic. Each operation is defined once (input schema, limits, handler, output) and the HTTP routes, MCP tools, CLI commands, worker messages and OpenAPI document are generated from that definition (ADR-021).
- **Batches.** Tools and endpoints accept a whole poem, so an agent makes one call per ghazal, not per line.
- **Provenance.** Every response carries artefact versions and rule IDs, so callers can relay the engine's verdict instead of guessing.
- **Bounded work.** API and MCP limits (24 lines, 4,000 characters, islah budget 2) are sized to the free plan's 10 ms CPU limit and adjusted from measurements (WP-API-02). If useful requests cannot fit, that is a scaling trigger ([§@sec-scaling]).
- **Caching.** API results are cached under a hash of the normalised input, versions and configuration.
- **Experimental APIs wait.** WebMCP is in a Chrome origin trial and has already changed its entry point [Unverified]{.badge}; it and Cloudflare's Code Mode are deferred until after v1 (ADR-023).
