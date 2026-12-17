# Legacy system and landscape {#sec-legacy}

All statements about the legacy code in this chapter were checked against `sayedzeeshan/Aruuz` at commit `058fcd6` (see [Basis of facts](#sec-basis)).

## Origin {#sec-legacy-origin}

Aruuz was written in 2014–15 by Sayed Zeeshan Asghar, with contributions from Sawood Alam, and published under GPL version 2 (licence text without an "or later" grant). Zihaf takes its rules, metre catalogue and lexicon from that repository, not its code ([Ch. @sec-intro]).

::: {.warnbox title="The public code is not the live product"}
aruuz.com is still online and has an Android app [Unverified]{.badge}, so the live engine has probably moved on from the 2015 code. The oracle ([§@sec-oracle]) therefore reproduces the *2015* engine; a difference from the live site may be a later fix, not an oracle error.
:::

## Components

| Part | Lines | Role |
|--------------------------------------------|-------------:|--------------------------------------------------------------------------------------------------|
| ASP.NET MVC 5 web app | – | Controllers for taqti, examples, poetry, data entry, accounts; MySQL 5.6 |
| `Models/Scansion.cs` | 5,835 | Word lookup, weight assignment, line rules, metre matching, fuzzy matching |
| `Models/codeTree.cs` | 1,184 | Tree of reading combinations; free-verse traversal; fuzzy threshold |
| `Models/patternTree.cs` | 454 | Tree of metre patterns |
| `Models/Meters.cs` | 810 | Metre catalogue as parallel arrays |
| `Models/HelperClasses.cs` | 577 | Normalisation and diacritic tables |
| `Models/StateMachine.cs` | 55 | Transition tables for Hindi and zamzama metres |
| `DB/AruuzDB.sql` | – | MySQL dump (8.9 MB): lexicon tables plus site data |

## Processing pipeline {#sec-legacy-pipeline}

::: {#fig-legacy-pipeline}
![](../figures/legacy-pipeline.typ)

Legacy pipeline. Weights are computed at request time from syllable splits fetched from MySQL.
:::

1. **Word lookup**, first hit wins: `exceptions` (weight codes stored directly); `mastertable` (syllable split in `Taqti`, one query with 13 `LIKE` alternatives); `plurals`; `variations`; then suffix derivation from a known stem (13 suffix groups), letter-count heuristics (`lengthOneScan` … `lengthFiveScan`), compound splitting, and finally `---`{.wt}.
2. **Weight codes** are computed at request time (`assignCode`). A final long vowel becomes flexible (`x`{.wt}) unless the word is marked Arabic, or Persian and ending in alif, in which case it stays long.
3. **Line rules** for the Arabic article, izafat and ataf overwrite the previous word's codes (LD-17); alif-wasl adds alternative readings (`taqtiWordGraft`).
4. **Exact matching** walks a tree of every reading combination against each metre in four forms: as written, extra final short, short at the caesura, both. Hindi and zamzama metres are checked separately by small state machines and a total length in morae. The caesura check is partial (LD-18).
5. **Fuzzy matching** (islah) compares reading strings to metre patterns by Levenshtein distance. The threshold `errorParam` is set per call site: 2 in most controllers, 4, 6 or 0 in others, 7 in one path in `Scansion.cs`. There is no qafiya or radif logic.
6. **Poem level**: fixed-metre mode lists every metre that some line matches. Free verse keeps the foot pattern with the best score; islah keeps the metre with the lowest mean distance and scans again against it with threshold 7.

## Data inventory {#sec-legacy-data}

| Table | Rows | Content | Treatment |
|------------------------|-------------:|----------------------------------------------------------------------------------------|------------------------------|
| `mastertable` | 79,943 | Word, vowelled form (`Muarrab`), syllable split (`Taqti`), language | Migrate |
| `plurals` | 12,361 | Plural forms with splits | Migrate |
| `variations` | 3,206 | Spelling variants with splits | Migrate |
| `exceptions` | 838 | Words with fixed weight codes | Migrate as overrides |
| `poetry` | 4 | Four Ghalib ghazals with metre names | Oracle validation |
| `inputdata` | 200 | Lines typed by site users | Local oracle runs only; never committed |
| `report`, `mypoetry`, `iplog`, `blacklist` | 11 | Names, e-mail and IP addresses | Excluded (personal data) |
| `resources` | 1 | Article on metres by a third party | Excluded (copyright) |

**Data quality.** Figures for `mastertable`, computed from the dump:

- 4,134 rows carry a digit suffix in the word to separate homographs; they cover 2,742 distinct spellings.
- 399 rows duplicate another row exactly (apart from the ID); 126 rows contain the placeholder `NF`.
- 24,145 rows (30%) have no language: 24,019 empty and 126 with the text `NULL`. Because only "Arabic" and "Persian" change weights, such rows fall back to the flexible final vowel.
- The language field holds at least eleven values (Arabic, Persian, Sanskrit, English, Hindi, local, Prakrit, Urdu, Turkish, Greek, …).
- 79,815 rows (all but 128) have trailing whitespace in `Muarrab`.

**Provenance.** The source of the dictionary is not stated anywhere in the repository. It is redistributed under the upstream GPL-2.0 (ADR-025); the remaining risk is RSK-02.

**Collation.** The dump was written by MySQL 5.6.12 and declares character set `utf8` without an explicit collation, so the server default (`utf8_general_ci`) applied. Because lookups use `LIKE`, that collation's case and mark folding is part of legacy behaviour and the oracle must reproduce it.

## Defects

[Appendix @sec-defects] lists all known defects. In summary:

Engine
: Duplicate branches from the de-duplication loop in `Scansion.cs:340--358`; a likely index typo `stripped[2]` for `[1]` at `Scansion.cs:753`; the diacritic table in `HelperClasses.cs` lacks U+0657 and U+064C; no Arabic-to-Urdu letter normalisation; the public API scans only the first line. These become regression tests and rule decisions.

Performance
: One MySQL connection and a 13-way `LIKE` query per word; a reading tree enumerated per metre. Both are removed by design (ADR-006, ADR-007).

Web layer
: A broken like counter, a blacklist check that never fires, dead report code, and five security issues whose details are withheld until the original author confirms they are fixed. The rebuild has none of these components; the security issues are to be reported to him privately.

## Keep, replace, discard

| Decision | Items |
|--------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| Keep | Lexicon content (cleaned); metre catalogue; the rule knowledge in `Scansion.cs`; weight notation; keyboard layout; the legacy engine as a test oracle. |
| Replace | Request-time weight computation (now build time); SQL lookups (binary trie); reading-tree enumeration (bit-parallel matcher); Levenshtein islah (weighted alignment); per-metre state machines (one automaton model); server-side scanning (browser). |
| Discard | Accounts and admin roles; poetry browsing and publishing; site data with personal information; the third-party article. |

## Landscape {#sec-landscape}

From public pages as of 2 December 2026, except the two rows marked 16 December 2026, which were read on that date after the first survey missed them. Four tools were spot-checked by hand on 4 December 2026 on 50 lines or fewer ([§@sec-ev-tools]); the samples are small, so the notes below describe kinds of behaviour, not rankings [Unverified]{.badge}. Statements a tool makes about itself are marked *its own claim*: we have not checked them. For taqti.org and aryaman.io the survey only read public pages; it ran neither.

| System | Offers | Relevance |
|------------------------------|--------------------------------------------------------------------------------------|----------------------------------------|
| Rekhta Taqti | Proprietary; about 300 metre variants; Urdu and Devanagari input; large ghazal library. | Strongest catalogue. Compared by hand only (C-07). |
| aruuz.com | Live successor of the 2015 code; taqti, islah, Android app. | Origin; possible collaborator (OQ-01). |
| Aruuz Nigar | GPL-3.0 Python port of Aruuz with qafiya checks and an MCP server. Run locally on Ghalib's diwan and the spot-check set. | Peer and second reference engine, black box only; its code cannot be copied into a GPL-2.0-only project. Invite to the benchmark. |
| arooz.org | Poetry site with a metre checker (server side, sign-in after three checks), rhyme dictionary, lessons. Says "not sure" when only a rare metre fits. | Its result levels and taqti grid informed [§@sec-web-views]. |
| urdubahr.com | Teaching site built on Pritchett and Khaliq's handbook; Hindi metre; per-syllable explanations. Author not named. | Passed Mir's Hindi metre in the spot check; informed the Hindi hedge and the explanation grid. Its in-page engine, run locally on thousands of lines, is sound but lenient at the site's cutoff; at a stricter one it sets the QR-16 bar ([§@sec-ev-scale]). |
| Taqti (taqti.org) [@R51] | By STZ Developer. Apps for iPhone/iPad, Android, Windows and macOS, and a website. Metre checking is free; a paid Pro adds further features. Read 16 December 2026: its privacy page (updated 22 October 2026) lists "repair suggestions" among the metre checks that run on the device, and says the tool works offline, and its terms (updated 14 September 2026) call it rule-based with no AI in the checking. Pro offers AI explanations and rewrites by Claude, sent to a server on request. *Its own claims* (Google Play listing, updated 14 December 2026, read 16 December 2026): 48 classical metres and their variants, a scansion with every syllable marked 1 or 2, suggested repairs for lines that do not fit, offline metre checking, and an engine "audited against more than 14,000 lines by 13 classical poets". The audit's method and data were not found. | The closest peer in kind: on-device, offline, with repair suggestions. Not open source; no licence stated; its terms do not permit reverse engineering and forbid hammering it with automated requests, so it can be compared only by hand (C-07), and only after the maintainer agrees ([§@sec-ev-tools]; the check is prepared and not run, #168). |
| aryaman.io/urdu-metre [@R52] | A small page by Aryaman Arora, "vanilla JavaScript", based on Pritchett and Khaliq's handbook. Takes text pasted from Rekhta or an IAST-style transliteration and shows a canonicalised form and a metrical analysis. Read 16 December 2026: the page says variant readings are "not fully supported yet" and checks word-boundary grafting. It states no metre count, no evaluation, no licence and no source link. | A handbook-based scanner in the browser. Not run, so its output is not described here. |

::: {.keybox title="Positioning"}
Zihaf competes on the engine, not on content: measured correctness, explanations tied to written rules, live speed and open access. On-device scanning, offline use and repair suggestions are not unique: taqti.org says it offers all three (its own claim, 16 December 2026). For taqti.org's audit claim we found no published method or data. The gaps users will notice first (metre count, Devanagari, qafiya) are planned for v1.x.
:::

### Search record {#sec-landscape-search}

How the survey was extended, so that anyone can repeat it. Run on 16 December 2026 with a general web search (US results) and no scripting of any tool. Terms, as typed:

- `Urdu taqti scansion tool online bahr checker`
- `Urdu poetry meter scansion arud github`
- `اردو تقطیع آن لائن بحر معلوم کریں`
- `उर्दू तक़्तीअ बह्र जाँच ऑनलाइन टूल`
- `taqti app Urdu ghazal metre checker Android iOS`
- `Urdu ghazal taqti Google Play app bahr scansion`
- `github urdu taqti OR "urdu meter" OR "urdu arooz" scansion python javascript`
- `Urdu prosody metre identification software paper 2026`

Results beyond tools already in the table:

- **Arabic-script *arud* libraries** pyarud and aruudy target Arabic, not Urdu. Noted, not studied.
- **urdubiometer**, a PyPI package described in search results as an Urdu–Hindi metrical scanner, and a digital-humanities abstract on visualising poetic metre in South Asian languages. Neither page could be read on 16 December 2026 (a bot challenge and a 403), so nothing is claimed about them. Reading them is issue #169.
- **Press coverage** of Aruuz Nigar (newsbits.in, 2 April 2026) repeats its developer's statements; it adds nothing we use.
- The search did not return taqti.org's Google Play listing (`org.stiz.taqti`); it was found by name and read on 16 December 2026. Store listings are not indexed well, so a search of the stores by hand is worth repeating.

The search is not exhaustive. It covers English, Urdu and Hindi queries, GitHub and the app stores only through a web search engine.
