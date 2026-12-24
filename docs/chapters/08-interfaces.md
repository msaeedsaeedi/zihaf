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

- **What is being scanned.** The user may hold the poem to a metre; otherwise the site finds it. The form (ghazal, nazm, free verse) and whether the verse is classical or the user's own ([§@sec-islah]) are not asked yet (#50).
- **Result levels.** *Fits*, *not sure*, *does not fit*, *not checked* with its reason; close alternatives are listed. Urdu wording is set by the maintainer, with the terms of published prosody books.
- **Taqti grid.** Words over syllable cells (each showing its letters, from the lexicon's syllable split or, marked, by rule), the metre's feet and weights in a row over them, breaks in red, missing syllables as empty cells. A tap on a word shows what is known of its weight and lets the user choose another reading (FR-TAQ-06). On a broken word: the rules behind its weight and the repairs that fit.
- **Poems** say how many misras are in the metre, with a way to the first that is not. A setting shows `= -` or `2 1`.
- **A diacritics bar** by the input (zer, izafat, tashdid, khari zabar…), and a hint on ambiguous words: adding a mark chooses the reading. Vowelled input added 13 points of full-line accuracy in Tiryaki's study [@R37].
- **Examples in the same metre** on results and metre pages, only from corpora Zihaf may ship.
- **Not in scope:** Roman input, an originality check against published lines, share links, social features (ADR-023, ADR-011).

**Built (WP-WEB-06).** The site has a phonetic Urdu keyboard (FR-UI-02), in both modes, on by default as on legacy and remembered: on a Latin keyboard each key types its Urdu letter, and the keyboard button in the tools opens the keys along the foot of the screen, with the diacritics, *Enter* and *Delete*; they type when pressed, the misra being written stays in sight above them, a phone's own keyboard stays away, and a switch turns the mapping on and off. The map is legacy's: `bun run --cwd tools/oracle parity:keyboard` runs the 2015 site's own `keyboard.js` (pinned, SHA-checked) for every printable ASCII key and writes a fixture the site's map is tested against key by key. It keeps legacy's quirks (`/` types ÷; `(`, `.`, quotes, `!`, `%`, `&` and `2` type themselves) but two: a key legacy has no entry for (`@`, `#`, `_`…) inserts a NUL there and types itself here; and legacy exempts only keys with Ctrl, while here keys with Alt or Meta are exempt too, so other layouts' AltGr characters and Mac shortcuts reach the browser. Keys during an input method's composition and keys from a system Urdu keyboard are left to the browser.

**Built (WP-WEB-05).** `/metres/` lists every catalogue entry by group, and each has a page at `/metres/<id>/` (`apps/web/src/pages/metres.tsx`): its names, pattern (in `= -` and `2 1`), feet with their names and patterns, zihafat (or *salim*), allowed variants, group, use, family and the other metres of the family, in both languages on the same page. A link opens the writing page with the metre pinned (`/?metre=<id>`). The build fails if a required field is missing or if any entry lacks its page (FR-MTR-01); only a salim metre may have no zihafat. Zihafat are shown by their catalogue IDs, in Latin letters, in both languages. Examples come only from lines whose metre a published source names, cited (#148, ADR-036), never from the engine (C-08); until then a page says so. The pages are in the offline shell.

**Built (WP-WEB-03, WP-WEB-04 in part, #142).** The home page is the writing page, one column (`apps/web/src/taqti/`), with two modes over one verse.

- **The way in.** The page asks what the user came for, with a large button for each mode. Under them is a row of earlier verses, the newest twenty, each to be opened again or removed, or a poem to try. The last verse goes there when the page is opened anew, the site's name is pressed, or a new one is begun; so does a text not yet checked, and a verse another tab has written over. A page loaded again in the same tab, or a link that names a mode or a metre, goes straight to the verse.
- **Write.** Each misra is its own field (Enter splits, Backspace joins, a multi-line paste becomes misras). While it is typed, its finished words fill the bahr's cells from the start, each at its first reading, and no fault is marked: reading an unfinished misra against a bahr is the engine's work and is not built (#142, step 4a). The verdict comes once, on Enter, on leaving the field or after a pause of 1 s, and the rows keep their place through it (#189).
- **Taqti.** The whole text in one box, typed, pasted or brought along from *Write*. *Do the taqti*, or going back to *Write*, shows it as misras with their taqti, each edited where it stands. So each tab has one look, and a change made in the box counts once it is left. A blank line in the text is the space between two shers, not an empty misra.
- **The bahr** stands at the top with where it comes from: the user, the poem (R-POEM-010), or, for one or two misras, the first that fits. Free verse (R-POEM-030) has its foot there. A search finds a bahr by name, foot or weights, those near the poem first, and holds the poem to it (R-RNK-060); it opens from the bahr's name. A pin beside the name keeps the bahr the engine found, or gives it back to the engine.
- **Under each misra** is its taqti: the feet, the weights the bahr needs, and the misra's own sounds in the same columns (R-MTR-060, R-MTR-070), with their letters (R-WGT-090, R-WGT-091). Each different foot has its own tint, the same wherever it comes again. A word whose letters are not known sound by sound (#164) stands whole over its cells. A long bahr is split between two feet and never scrolls sideways. Hindi and zamzama metres show the words' own weights only (#133). One type size serves the verse, the largest at which the longest misra is one line, from 16 px. A bahr that the user chose stands under an empty misra too, ready to be filled.
- **One verdict for each misra.** A tick says it fits. Otherwise the word where it breaks and its foot are red, and one sentence on it says what is wrong there, with *perhaps* when the bahr is itself a guess (R-ISL-020). A misra two sounds or more shorter than the bahr is *not finished yet*, not broken. A misra in no bahr, with none settled, is said to be in none, and nothing in it is called wrong. One the engine did not scan is *not checked*, with the reason (R-RNK-040).
- **The sign of a misra**, at the start of its row, opens the verdict and what else there is to say: that the cause may be another word (#188), ties (R-ISL-030), a guessed word (FR-TAQ-07, R-G2P-001), an izafat with no mark (R-CRW-012) or a close word that fits, each with a button that writes it, and the short spelling the bahr reads (#219); *this misra is right*; and the report, a dialog in the middle of the page. A dot on the sign says there are notes. The name of the bahr row opens the bahrs that fit or are near. A misra's number is in the margin, on hover where there is a pointer.
- **A word** opens on a tap: what is wrong with it, its readings, one of which can be chosen (FR-TAQ-06), its rule IDs, and whether its weight was guessed, settled by the bahr, changed by the next word, or shared out by rule.
- **The user can overrule the engine**: hold the poem to a bahr, choose a reading, or accept a misra. An accepted misra has no fault marks and is counted apart, never as one that fits. Setting a word's own weights and building a bahr from feet need the engine first (#142, step 4b).
- **One word alone** is weighed, not judged: every reading, with its letters and each sound named.
- **The rail** has a dash for each misra, at the right edge or, on a phone, along the foot of the bar: green, or red and longer for one that is not in the bahr, and thicker for the one the page is at. The dash under the pointer grows, and the list of misras beside it, headed by how many fit, scrolls to that misra and brings it forward. A press goes to the misra, which comes forward for a moment. On a phone a finger drawn along the dashes does the same; from the keyboard, Enter opens the list and the arrow keys move in it.
- **The bar** has the bahr, the keyboard, *Undo* (Ctrl+Z; it covers every change to the verse, the bahr, readings and accepted misras) and *Clear*, which keeps a chosen bahr and offers to undo it, and a menu with *Redo* (Ctrl+Y) and a key to the signs, where `2 1` or `= -` is chosen. It says something only when something is in the way. The tools are one tab stop, moved through with the arrow keys. *New misra*, under the verse, adds a line.

The verse, the earlier ones, the bahr, the accepted misras and the settings stay in the browser's storage; chosen readings last until the page is closed. Nothing is sent anywhere but by the report form. Still to come, each with its owner: *not sure* for other lines (R-RNK-040, WP-ENG-09, #33); repairs (WP-ENG-13, #37); the form choice (#50); explanations in words and Urdu diagnostics (WP-ENG-11, #35); examples (#148). The Urdu labels are provisional until the maintainer settles the wording (#190).

