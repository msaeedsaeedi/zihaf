# Traceability matrix {#sec-trace}

Each functional requirement maps to the work packages that implement it and the checks that verify it. The tracker links issues to these IDs: each work package is one GitHub issue with its milestone and dependencies. CI can later generate this table from them.

| Requirement | Summary | Work packages | Verification |
|--------------------|------------------------------------------------------------|------------------------------------|----------------------------------------|
| FR-TAQ-01 | Scan a line, ranked, with result level | ENG-01..05, ENG-09, ENG-14, WEB-03 | BM-ACC-01, BM-ACC-07, BM-ACC-09, golden |
| FR-TAQ-02 | Scan a poem | ENG-07 | BM-ACC-02 |
| FR-TAQ-03 | Feet alignment | ENG-05, WEB-03 | golden checks |
| FR-TAQ-04 | Live rescanning | WEB-02 | BM-INT-01 |
| FR-TAQ-05 | Diacritic constraints | ENG-01, ENG-02, ENG-16 | R-LEX tests, property test |
| FR-TAQ-06 | Pick another reading | WEB-03 | UI test |
| FR-TAQ-07 | Unknown words | ENG-10, ENG-15, ENG-16, DAT-07, WEB-03 | BM-ACC-04, UI test |
| FR-TAQ-08 | Rubai | ENG-07, QA-06 | golden rubai set |
| FR-TAQ-09 | Hindi/Zamzama (Must) | ENG-06 | golden set incl. Mir, negative tests (prose, broken), oracle diff |
| FR-TAQ-10 | Free verse | ENG-07 | free-verse tests and report |
| FR-TAQ-11 | Devanagari input | ENG-18 (MS-5) | Devanagari golden subset |
| FR-ISL-01 | Nearest metres | ENG-08 | BM-ACC-05 |
| FR-ISL-02 | Syllable alignment | ENG-08, WEB-04 | unit tests |
| FR-ISL-03 | Deviation attribution | ENG-08, ENG-11 | schema check |
| FR-ISL-04 | Poem-context or pinned-metre diagnosis | ENG-07, ENG-08, WEB-04 | BM-ACC-05 (ghazal mode) |
| FR-ISL-05 | Repair suggestions | ENG-13, WEB-04 | rescan check per suggestion |
| FR-ISL-06 | Qafiya/radif | ENG-17 (MS-5) | R-QAF spec + golden |
| FR-ISL-07 | Typo or metre error | ENG-08, ENG-11 | BM-ACC-11 |
| FR-LEX-02 | Data via reviewed PRs | DAT-01, DAT-02, QA-01 | CI gates |
| FR-LEX-03 | Unknown-word pipeline | DAT-08 (after v1) | job test |
| FR-MTR-01 | Metre details in the bahr dialog | DAT-03, WEB-05 | build check |
| FR-MTR-02 | Rhythm playback | WEB-09 (after v1) | unit test |
| FR-REP-01 | Report flow | API-01, WEB-08 | integration test |
| FR-REP-02 | Report payload | API-01, WEB-08 | contract test |
| FR-AGT-01 | Static agent surfaces | AGT-01, API-02 | schema validation |
| FR-AGT-02 | Remote MCP | AGT-02 | MCP contract tests |
| FR-AGT-03 | WebMCP | AGT-03 | feature-detection test |
| FR-DEV-01 | npm + CLI | ENG-12, OPS-06 | cross-runtime golden run (#112) |
| FR-DEV-02 | HTTP API | API-02 | OpenAPI contract tests |
| FR-UI-01 | RTL bilingual UI | WEB-01 | site check in the build (direction, both languages) |
| FR-UI-02 | Phonetic keyboard | WEB-06 | key-map parity test |
| FR-UI-03 | Offline | WEB-07 | service worker tests; offline run checked by hand, automatic one #112 |

Quality requirements are verified as listed in their own table ([§@sec-qr]); their benchmarks are defined in [Chapter @sec-verification].
