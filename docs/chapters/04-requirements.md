# Requirements {#sec-requirements}

Each requirement has an acceptance criterion that a test, a benchmark (BM-\*) or a review can check. [Appendix @sec-trace] maps requirements to work packages and verification.

## Functional requirements

| ID | Requirement | Priority | Acceptance |
|-----------------|-------------------------------------------------------------------------|----------------|--------------------------------------------------|
| **Taqti (scansion)** |  |  |  |
| FR-TAQ-01 | Scan one line and return the matching metres ranked by cost (the metre prior included), with per-word syllables and weights and a result level: *fits*, *not sure*, *does not fit* or *not checked* ([§@sec-ranking]). | [Must]{.badge} | Golden-corpus accuracy meets QR-01; a line fitting only a rare metre is *not sure*. |
| FR-TAQ-02 | Scan a poem (2–1,000 lines), choose one metre for it and list lines that do not fit. Of a longer poem the site judges the first 1,000 lines and says so. | [Must]{.badge} | Ghazal-level accuracy on labelled divans meets QR-01. |
| FR-TAQ-03 | Show the feet of the chosen metre aligned to the syllables. | [Must]{.badge} | Every golden match has an alignment covering all syllables. |
| FR-TAQ-04 | Rescan as the user writes: a word when it is finished, a misra on Enter or a pause (ADR-042), recomputing only edited lines. | [Must]{.badge} | Latency meets QR-03. |
| FR-TAQ-05 | Treat diacritics typed by the user as constraints that remove incompatible readings. | [Must]{.badge} | Adding a diacritic never adds a reading (property test). |
| FR-TAQ-06 | Let the user choose another reading for a word, or set its weights themself, in one misra or the whole poem, and rescan with it. | [Should]{.badge} | UI test: the choice changes the result. |
| FR-TAQ-07 | Mark words not in the lexicon and show guessed readings with confidence. | [Must]{.badge} | Guessed readings are flagged and visibly marked. |
| FR-TAQ-08 | Recognise rubai metres, allowing different rubai metres across the four lines. | [Should]{.badge} | Golden rubai set passes. |
| FR-TAQ-09 | Recognise Hindi and zamzama metres, using the handbook's model [@R1] as the specification. | [Must]{.badge} | Golden set passes, including Mir; prose and broken lines are rejected (negative tests); a single line gets a hedge. |
| FR-TAQ-10 | Recognise free verse whose lines share a foot but not a length. | [Could]{.badge} | No development poem in a metre is read as free verse; verse laid out again in lines of different lengths is read in its own foot. The share of real nazms read as free verse is reported (`docs/evidence/free-verse.md`). Legacy has no examples. |
| FR-TAQ-11 | Accept Devanagari input via transliteration (WP-ENG-18). | [Later]{.badge} | Devanagari subset reaches 95% of Urdu-script accuracy. |
| **Islah (diagnosis and repair)** |  |  |  |
| FR-ISL-01 | For a line that fits no metre, rank the nearest metres within an edit budget (default 3). | [Must]{.badge} | True metre in top 3 for ≥95% of corrupted lines, each in its poem (BM-ACC-05). In a sher and alone: reported. |
| FR-ISL-02 | Align the line with a chosen metre syllable by syllable: match, substitute, insert, delete. | [Must]{.badge} | Alignment covers all syllables; operation costs sum to the reported cost. |
| FR-ISL-03 | Attribute every deviation to a word and to the rules behind its weight. | [Must]{.badge} | Every deviation has a word index and ≥1 rule ID. |
| FR-ISL-04 | Diagnose a broken line against the poem's dominant metre when the other lines agree, or against a metre the user pinned; a single line without context gets a hedged diagnosis. | [Must]{.badge} | Corrupted word among the words named in ≥90% of cases when the metre is given; with the metre from the poem: reported. In both, with the mean number of words named reported (BM-ACC-05). |
| FR-ISL-05 | Suggest repairs: words with the weight pattern needed at a broken position, closed-class swaps (اک/ایک, پہ/پر, نہ/نہیں) and reordering within a small window (WP-ENG-13, ADR-048). | [Later]{.badge} | Every suggestion fits on rescan; nothing is applied without the user. |
| FR-ISL-06 | Check qafiya and radif across a ghazal (WP-ENG-17). | [Later]{.badge} | Every rhyme rule cites its source (ADR-036); golden ghazals pass. |
| FR-ISL-07 | Help tell a typo from a metre error: for a word the lexicon lacks, give the close words with which the line fits. The word is not called a typo, and nothing is corrected. | [Should]{.badge} | Planted slips and lines as written measured (BM-ACC-11); no automatic replacement. |
| **Data and curation** |  |  |  |
| FR-LEX-01 | *Withdrawn in 0.2.0*: word lookup as a user-facing feature (not planned for v1, [§@sec-intro]). | [Superseded]{.badge} | – |
| FR-LEX-02 | Keep all prosody data as reviewed text files in git; every change goes through a pull request with lint and behaviour diff. | [Must]{.badge} | CI blocks merges with lint errors or unacknowledged behaviour changes. |
| FR-LEX-03 | With user opt-in, collect unknown words and open a weekly pull request of candidate entries. Deferred after v1 (ADR-023, WP-DAT-08). | [Later]{.badge} | Job opens a PR; nothing auto-merged; no line context stored. |
| **Metre reference** |  |  |  |
| FR-MTR-01 | Show each metre's details in the bahr dialog: names, feet with their weights and what each was in the basic form, rukans in a couplet, use, allowed variants, the forms of its family; examples once published sources give them. The page says how many forms the poem's bahr has and lists them (ADR-045, ADR-046, ADR-047, #148). | [Must]{.badge} | Every catalogue entry has its details; a missing field fails the build; they work offline. |
| FR-MTR-02 | Play the rhythm of a metre. Deferred after v1 (ADR-023, WP-WEB-09). | [Later]{.badge} | Generated schedule matches the pattern. |
| **Reporting** |  |  |  |
| FR-REP-01 | Report a wrong result without an account, protected against bots. | [Must]{.badge} | Report stored in D1, where the maintainer lists, reads and closes it (ADR-051). |
| FR-REP-02 | Attach versions and engine output to every report; include the input text only with explicit consent, which covers sending only: the text stays in D1 and is deleted when the report is closed, or after 90 days (ADR-050). | [Must]{.badge} | Contract test on the payload; consent required. |
| **Agents and developers** |  |  |  |
| FR-AGT-01 | Publish `llms.txt`, `llms-full.txt` (all metres in one Markdown file), the catalogue as JSON and the OpenAPI document. | [Should]{.badge} | Generated on every build; schema-validated; no per-metre copies. |
| FR-AGT-02 | Provide a remote MCP server with scan, islah and metre tools. | [Should]{.badge} | Contract tests; responses carry versions and rule IDs. |
| FR-AGT-03 | Register in-page tools (WebMCP) where the browser supports them. | [Later]{.badge} | Feature-detected; no errors elsewhere. |
| FR-DEV-01 | Publish the engine and data as npm packages with a CLI. | [Must]{.badge} | CLI output identical to the web engine (QR-07). |
| FR-DEV-02 | Provide a public HTTP API for scan, islah and metres. | [Should]{.badge} | OpenAPI contract tests pass. |
| **User interface** |  |  |  |
| FR-UI-01 | Right-to-left Urdu interface with an English option that switches text in place; all Urdu text in Nastaliq, digits in Naskh (ADR-042). | [Must]{.badge} | RTL checks; both languages complete; no per-language page copies. |
| FR-UI-02 | Phonetic Urdu keyboard. | [Should]{.badge} | Key map matches legacy. |
| FR-UI-03 | Work fully offline after the first visit. | [Must]{.badge} | QR-08 passes. |

## Quality requirements {#sec-qr}

All numeric targets are [Target]{.badge} until fixed by an ADR after the first baseline (WP-QA-02). ADR-038 makes QR-06 and QR-15 binding; the others are still targets. The reference device is Chromium with 4× CPU throttling on a "Fast 4G" profile. How QR-07 to QR-11 are checked is in [§@sec-promises].

| ID | Scenario | Measure | Verified by |
|------------|----------------------------------------|--------------------------------------------------------------------------------|------------------------|
| QR-01 | Metre identification | Line top-1 ≥99%; ghazal ≥99.5%; no unclassified oracle disagreement at launch | BM-ACC-01/02/06 |
| QR-02 | Traceability | Every rule has tests; every lattice edge carries ≥1 rule ID | CI check |
| QR-03 | Edit one line of a 12-couplet ghazal | Keystroke to result, p95 ≤50 ms | BM-INT-01 |
| QR-04 | Engine throughput | Exact scan of one line, median ≤200 µs in Bun | BM-SPD-02 |
| QR-05 | First and repeat visit | First scan ≤2.5 s (first visit), ≤0.5 s (repeat) | BM-INT-02/03 |
| QR-06 | Download size (brotli) | Engine ≤60 KB; lexicon ≤1.2 MB; Urdu fonts ≤350 KB | BM-SIZ-01..03 |
| QR-07 | Same input and versions, any runtime | Byte-identical result in Chrome, Firefox, Safari, Bun, Node, Workers | Cross-runtime run; Firefox by hand before launch; Safari not tested yet (#348) |
| QR-08 | Network lost after first visit | Taqti and islah work, and each metre's details | Offline test |
| QR-09 | Operating cost | \$0 per month; ≤\$5 until a scaling trigger fires ([§@sec-scaling]) | Bill review, recorded in `docs/evidence/cost.md` |
| QR-10 | Privacy of poems | No poem text leaves the device except in a consented report; no IP addresses stored | Review, network test |
| QR-11 | Accessibility | WCAG 2.2 AA; full keyboard operation | axe, manual audit |
| QR-12 | Correct explanations | Every template cites the source of its rule; ≥90% of 50 sampled explanations agree with it (ADR-036) | Maintainer's check against the cited sources, before the release that brings explanations (ADR-048) |
| QR-13 | Partial outage | Scanning works when the API or database is down | Fault injection |
| QR-14 | Contributor experience | Clone to green tests in ≤3 commands; CI ≤10 min | CI timing |
| QR-15 | Static output | ≤400 deployed files; fixed pages only: no page per metre, word, example, poet or language | BM-SIZ-04, CI |
| QR-16 | Refusing what is broken | On the scale benchmark's inputs ([§@sec-ev-scale]), all at once: more than 88% of Ghalib's lines given *fits*, under 27.5% of broken lines and under 10.7% of prose (urdubahr.com's engine at cost ≤ 2) | BM-ACC-07 |

## Constraints

| ID | Constraint | Source |
|----------|--------------------------------------------------------------------------------------------------------------------------|------------------------|
| C-01 | Code and documentation are GPL-2.0-only unless the original author grants "or later". | Upstream; ADR-014 |
| C-02 | Production runs on the Cloudflare free plan until a scaling trigger fires: 10 ms CPU per request, 100,000 Worker requests per day, 20,000 static files per version. | ADR-003 |
| C-03 | One maintainer plus volunteers: every quality check is automated; no scheduled manual operations. | Team |
| C-04 | One language for engine, web, API and tools: TypeScript 7; one development toolchain: Bun. | ADR-002, ADR-017 |
| C-05 | Corpora contain only public-domain poetry with a citation per line; legacy user input is never committed. | Copyright, privacy |
| C-06 | No personal data, no accounts, no share links. | ADR-011 |
| C-07 | No automated querying of proprietary services. | Terms of use |
| C-08 | No LLMs or other generative models in the engine or its data path. Learned statistics are allowed when compiled to fixed integer tables. No model output becomes shipped data, gold labels or a suggestion without a deterministic check and review. | Determinism; [App. @sec-evidence] |
| C-09 | Input is Urdu script. Latin tokens and digits produce diagnostics, never weights. Roman-script input is not planned. | ADR-023 |

## Assumptions

| ID | Assumption | If false |
|----------|----------------------------------------------------------------------------------------------------------------|----------------------------------|
| A-01 | Published work by recognised authorities answers most open prosody questions (ADR-036, #183). | RSK-01 mitigation |
| A-02 | The legacy engine classes can run headless against the MySQL dump. | Windows runner (WP-ORC-01) |
| A-03 | Browsers support Web Workers, ES2022 and Cache Storage. | Static notice |
| A-04 | *Changed 16 Dec 2026*: Pritchett's published metre per Ghalib ghazal is correct, and is its label (ADR-033). Golden lines with per-word weights still need a source (#116). | One published source |
| A-05 | The 10,000 most frequent entries cover most tokens in classical verse. | Affects lexicon splitting only |
