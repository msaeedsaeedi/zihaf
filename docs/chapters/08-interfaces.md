# Interfaces {#sec-interfaces}

All interfaces expose the same engine and the same result schema. For the same input, versions and configuration, the browser, API, MCP server and CLI return byte-identical results (QR-07). Exact fields, endpoints and messages are in Appendices -@sec-schema and -@sec-app-interfaces.

::: {#fig-interfaces}
![](../figures/interfaces.typ)

Interfaces around the engine. Every channel returns the same result schema. Dashed: WebMCP tools call the page's engine worker; static files are generated from the engine's catalogue at build time.
:::

| ID | Interface | Contract | Consumers |
|------------|----------------------------------|------------------------------------------------------------------------------------------|--------------------|
| INT-01 | Engine library | Created from artefact buffers and a configuration. Offers: scan a line, scan a poem, islah, list metres. Synchronous, pure; never fails on user input; fails only on corrupt artefacts. | all channels, npm users |
| INT-02 | Result schema | JSON, published as JSON Schema. Adding optional fields is a minor version; removing or changing fields a major one. | all |
| INT-03 | Worker messages | Initialise, run an operation (scan poem, islah), cancel; replies update, result, error. Latest request wins while typing. | site UI |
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

## Web app views {#sec-web-views}

The taqti and islah views follow what works in the tools tested ([§@sec-ev-tools]) and add what they lack.

- **What is being scanned.** The user picks the form (ghazal, nazm, free verse), optionally pins a metre, and may say whether the text is a classical poem or their own verse ([§@sec-islah]). Auto is the default.
- **Result levels.** *Fits*, *not sure*, *does not fit*, *not checked* with its reason; close alternatives are listed. Urdu wording is set by the maintainer, with the terms of published prosody books.
- **Taqti grid.** Words over syllable cells (each showing its letters, from the lexicon's syllable split), feet as bands, flexible syllables dotted, breaks in red, missing syllables as empty cells. Each cell explains its weight on hover or tap, and a tap lets the user choose another reading (FR-TAQ-06). On a broken word: the rules behind its weight and the repairs that fit.
- **Poems** open on "where it breaks". A notation switch shows `= -` or `2 1`.
- **A diacritics bar** by the input (zer, izafat, tashdid, khari zabar…), and a hint on ambiguous words: adding a mark chooses the reading. Vowelled input added 13 points of full-line accuracy in Tiryaki's study [@R37].
- **Examples in the same metre** on results and metre pages, only from corpora Zihaf may ship.
- **Not in scope:** Roman input, an originality check against published lines, share links, social features (ADR-023, ADR-011).

**Built (WP-WEB-06).** The taqti toolbar has a phonetic Urdu keyboard (FR-UI-02), on by default as on legacy and remembered: on a Latin keyboard each key types its Urdu letter, and a panel shows the layout. The map is legacy's: `bun run --cwd tools/oracle parity:keyboard` runs the 2015 site's own `keyboard.js` (pinned, SHA-checked) for every printable ASCII key and writes a fixture the site's map is tested against key by key. It keeps legacy's quirks (`/` types ÷; `(`, `.`, quotes, `!`, `%`, `&` and `2` type themselves) but two: a key legacy has no entry for (`@`, `#`, `_`…) inserts a NUL there and types itself here; and legacy exempts only keys with Ctrl, while here keys with Alt or Meta are exempt too, so other layouts' AltGr characters and Mac shortcuts reach the browser. Keys during an input method's composition and keys from a system Urdu keyboard are left to the browser.

**Built (WP-WEB-05).** `/metres/` lists every catalogue entry by group, and each has a page at `/metres/<id>/` (`apps/web/src/pages/metres/`): its names, pattern (in `= -` and `2 1`), feet with their names and patterns, zihafat (or *salim*), allowed variants, group, use, family and the other metres of the family, in both languages on the same page. A link opens the taqti view with the metre pinned (`/?metre=<id>`). The build fails if a required field is missing or if any entry lacks its page (FR-MTR-01); only a salim metre may have no zihafat. Zihafat are shown by their catalogue IDs, in Latin letters, in both languages. Examples come only from lines whose metre a published source names, cited (#148, ADR-036), never from the engine (C-08); until then a page says so. The pages are in the offline shell.

**Built (WP-WEB-03).** The home page is the taqti view, one column (`apps/web/src/taqti/`). The metre pin (R-RNK-060), the diacritics bar and the notation switch stay at the top while the user writes. Each line is its own field (Enter splits, Backspace joins, a multi-line paste becomes lines), and its result sits under it: the level, the metre, and on demand the grid and the other metres that fit (one per name). The grid puts words over their syllable cells (R-MTR-070), shows each flexible syllable dotted with the metre's reading of it, and draws feet as bands (R-MTR-060). Each cell shows its letters over its weight (R-WGT-090, #140), and where two words join the letters move as the rule says (R-MTR-070: دلِ is دِ, لِ); the word's panel names such cells. A word of one syllable shows itself. Where the lexicon has no split, as for exceptions (#164) and derived words, a cell shows its weight only. Each cell explains its weight on hover; a tap opens the word, with its rule IDs and, for a word with more than one reading, a picker that fixes one (FR-TAQ-06). A poem of two lines or more has a summary over its lines (#173): the poem's metre (R-POEM-010), whether another fits nearly as well, and a link to the first line that is not in it. Each line is read in the poem's family when it fits it, whatever is cheapest for the line alone, and may be in another metre of that family than the one named; its other metres stay in the list. A line that fits only metres outside the family keeps its level and is marked as not in the poem's metre. Without a poem's metre the link goes to the first line that fits none, and from three checked lines the summary says that most share no metre. Of two lines that both fit, but no metre in common, or only one at a strain (R-POEM-010), it says that they are in different metres. That message waits 1.5 s after the scan of the last edit, because a second line still being typed often fits some other metre. Of free verse (R-POEM-030) the summary names the foot instead of a metre; each line that fits it is read in that foot alone, its grid shows how many feet it has, and a foot that the line breaks is marked with an ellipsis. A pinned metre is not named again. *Every line fits* is said only when every line was checked and is in the poem's metre. The draft, the pin and the notation stay in the browser's storage; nothing is sent anywhere. A tap on a cell or its word opens the word's panel, which lists each cell's explanation. A word the lexicon does not have is named beside the line's level as guessed, has a dashed border in the grid, and its panel says that its weights come from its letters (FR-TAQ-07, R-G2P-001); the line is *not sure* when it fits only on an unlikely guess, and *not checked* when no guess fits (R-RNK-040). Still to come, each with its owner: *not sure* for other lines (R-RNK-040, WP-ENG-09, #33); breaks in red, missing syllables, repairs and the form choice (WP-WEB-04, #50, after islah, #32); explanations in words and Urdu diagnostics (WP-ENG-11, #35); feet for Hindi and zamzama (#133); examples once the catalogue carries shippable ones (the view shows a metre's first example when it has one). The Urdu labels are provisional until WP-ENG-11 sets the wording.

