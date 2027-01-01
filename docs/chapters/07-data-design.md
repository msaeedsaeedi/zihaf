# Data design {#sec-data}

## Sources of truth

Prosody data lives in git as reviewed text (ADR-004). Binary artefacts are derived from it in CI and never edited by hand. The database holds only operational data.

::: {.notebox title="What is built"}
This chapter describes the target layout. Built: the lexicon (WP-DAT-01, ADR-025), the metre catalogue (WP-DAT-03), the corpora (WP-DAT-05, WP-QA-06, WP-QA-08; the golden one as golden v0, 100 lines), the rule specification, and the lexicon, catalogue and G2P artefacts. Not built yet: `data/messages/` (WP-ENG-11), the vowelled forms (WP-ENG-16) and the weight-pattern index (WP-ENG-13).
:::

| Data | Location | Format | Changed by |
|----------------------------|--------------------------------------|------------------|------------------------------------------------------------------------|
| Lexicon | `data/lexicon/` | TSV | PR with lint and behaviour diff |
| Feet and metres | `data/catalogue/` | TSV | PR with lint and a cited source |
| Rule specification | `docs/prosody/rules.md` | Markdown | PR; a cited source for status changes (ADR-036) |
| Ranking costs | `packages/engine/src/api/learned-costs.ts` (licences, lookup sources, metre prior); reading priors in the lexicon, not built yet (#33) | TypeScript, TSV | Cost-learning job (`learn:costs`), reviewed PR |
| Messages | `data/messages/` | YAML | PR; each template cites its rule's source |
| Corpora | `data/corpus/` | TSV | PR; citation required |
| Artefacts | `packages/data/dist/` | binary, JSON | CI only |
| Reports, audit log | D1 | SQL | Worker script only |

Field-level formats for every file are in [Appendix @sec-formats].

## Lexicon {#sec-lexicon-tsv}

One row per reading, one file per initial letter, rows sorted by word and homograph number so diffs stay small. Each row keeps a stable ID that records its origin (`m:`, `p:`, `v:`, `e:` for the four legacy tables, `n:` for new entries), so provenance survives every later edit. Weights are not stored for ordinary rows; they are computed from the syllable split by the build, using the same rules the engine documents. Only exceptions store weights directly. Rows also carry the word's origin (imported from the legacy `language` column), a reading prior written by the cost-learning job, and an empty, reserved rime-key field for the later rhyme stage, so the format need not change then (ADR-006).

**Coverage pack.** The 1,133 spellings that Ghalib's diwan sends to the unknown-word heuristics, mostly inflected verbs (چاہیے، سمجھتے، رکھتا) and ں spellings (خوں، جاں), are generated as candidate rows and reviewed by a person before they are added ([§@sec-ev-ghalib]).

Lint rules L-01–L-13 ([App. @sec-formats]) block any malformed row: wrong column count, duplicate IDs, a key that changes under normalisation, a syllable split that does not spell the key, a dangling parent, a placeholder value, a syllable no weight rule can classify, or a line of `superseded.tsv` (ADR-049) that names no row, no source, or a replacement of another word. Disagreement with the legacy weight computation is a warning listed in the build report.

::: {.notebox title="Implementation note (WP-DAT-02)"}
`bun run lint:data` runs L-01–L-11 over the lexicon in about two seconds, in CI with the code checks. Two rules changed when they met the data. Legacy writes syllables as they are pronounced (آئس → آ+اِس; izafat adds ے; tashdid doubles a letter), so L-04 aligns syllables and key under a closed list of pronunciation conventions; letter-for-letter equality failed on 31,019 rows. Plurals, variations and exceptions share sense 0 with the base word, so L-05 numbers senses among base rows only. The lint found 1,212 legacy rows to review: 1,115 whose syllables do not spell the key (mostly wrong letters, missing syllables, or a language name in the column), 87 with a syllable no weight rule can classify, and the 10 children of held entries. They are listed in `data/lexicon/lint-baseline.tsv` until a reviewed fix; any new finding fails the build. One base row had a sense gap after its homograph was held; the migration now renumbers senses. L-12 came with the weight port (WP-ENG-03): it weighs every reading as the lexicon stands and compares with the weight the legacy oracle gave the same reading in the pinned dump, in each context it can be weighed in (97,758 contexts: each base, plural and variation row by its own word, and variations also through their parent; exceptions carry fixed codes and are not weighed). Some contexts are ones legacy itself never reaches, because a row earlier in its lookup order (an exception, a base row, a plural) has the same word; they are kept because the engine reads every row by its own word. On the migrated lexicon it warns twice, both for rows the migration changed on purpose: a language legacy could not read because of HTML markup, and a variation whose parent is held.

The MS-1 review tightened two things. The article ال first matched anywhere and could stand for any letter, which hid 14 rows such as گالف written گاف; it now stands only before a letter of its own word, and its ل is written as ل or as that letter, never dropped. A hand-run `regenerate` workflow downloads the two pinned legacy files, reruns the migration and the catalogue export, and fails if `data/` changes, so the committed data is shown to be exactly what the code produces.
:::

## Metre catalogue

Feet are named once; each metre lists its feet, family, zihafat, caesura positions, allowed variants, group (regular, rubai, Hindi, zamzama) and example lines from the golden corpus. Each metre also stores its full pattern, so a round-trip test proves equality with legacy `Meters.cs`. Catalogue lint (L-20–L-27) also lists anomalies found in the legacy arrays instead of silently fixing them; 14 metre IDs appear more than once in legacy. Each metre also carries its family, its frequency class (common, occasional, rare) and its other names ([§@sec-compile]).

::: {.notebox title="Implementation note (WP-DAT-03)"}
The export (`tools/oracle/scripts/export-catalogue.ts`) wrote 152 metres (129 regular, 12 rubai, 8 Hindi, 3 zamzama) and 37 feet (the 32 legacy feet and five Hindi and zamzama feet that legacy names only in `specialMetersAfail`) to `data/catalogue/`. The files are the source since the first reviewed edit (#207), and still rebuild every legacy array exactly; the test compares against a digest pinned from `Meters.cs`, which is not committed. The export itself changed only one trailing space in a name. Legacy's seven "varied" metres are not exported: `numVariedMeters` is 0, so legacy never searches them, and each repeats a regular pattern. Six legacy entries break a check (two end in a short, two pairs share a pattern) and stay for parity, each with a waiver and a note; the lint fails on any other finding and on a stale waiver. Families follow legacy's shared IDs, except that ID 103 joins two unrelated metres. `data/catalogue/anomalies.md` is the L-26 report.

The catalogue departs from legacy where a published source does, mostly the handbook (`docs/evidence/prosody-answers.md`, B1 to B4), and each such entry says so in its note. The frequency classes are the handbook's. Three of its metres that legacy lacks are added, with no `legacy_index`. Four patterns are corrected: a caesura, the last long of one Hindi and one zamzama metre, and the first foot of طویل مثمن سالم, which legacy leaves out (#262). One more entry takes a caesura from its duplicate. `legacy_pattern` keeps legacy's writing of these five, and the parity profile uses it. Two Hindi metres had the wrong size in their name; `legacy_name` keeps legacy's, for the round trip only (#262). The lint now compares the size in a metre's name with its feet (R-MTR-040). Where legacy has one metre under two names, `superseded_by` names the entry that stands; the parity profile keeps both, and the improved profile, the list of metres and the site have one. So the improved profile has 154 metres and parity legacy's 152. The metre list (`metres`, `metre`) shows the current entries, whatever the profile.
:::

## Corpora {#sec-corpora}

| Corpus | Content | Committed (once built) |
|----------------------|--------------------------------------------------------------------------------------------------------------|------------------------|
| Golden | Lines with metre, per-word weights and rules from a published worked scansion, with its page and who checked it (ADR-036, ADR-040). Golden v0 is at least 100 lines checked by the maintainer, the 20 lines of the pilot among them, mostly in metres and rules that the Ghalib labels do not cover: one couplet for each such metre a source has, the common metres first, and every rule the lines show counted; metres and rules no source covers are listed (C-08). 400 lines, 2–3 per metre and every rule exercised twice is the target after v1 (#274). The 20-line pilot is `data/corpus/golden-pilot.tsv`; the lines after it are in `data/corpus/golden.tsv`, 80 of them, so golden v0 has its 100 (#116). | yes |
| Labelled | Whole public-domain divans with one metre label per ghazal from a published source. Ghalib's labels are Pritchett's (ADR-033). | yes |
| Regression | For each confirmed bug, a public-domain line with the same fault, with its citation, added before the fix; never a reporter's text (ADR-050). `data/corpus/regression.tsv`, 15 lines so far (WP-QA-08, #199); the metre each must have is a published one. | yes |
| Differential | 10–20k unlabelled public-domain lines for oracle comparison and performance. | yes |
| Private | Legacy `inputdata` lines; local oracle runs only. | never |
| Generated | Synthetic in-metre lines and corrupted lines ([§@sec-generated]); rebuilt from fixed seeds. | no |
| Spot-check set | The 50 lines used to test other tools, in five groups including broken and non-verse lines (`docs/evidence/r4-testset.json`). Expected metres unverified until a cited source gives them. | yes |
| Trusted broken set | Lines every tested engine rejects, plus a sample checked by a person. For development; the research evaluation uses unfiltered corruptions of held-out lines instead (ADR-027). | yes |
| Pritchett's Ghalib metres | One metre per ghazal from *A Desertful of Roses*, fetched politely and matched to the development poems by first verse (`fetch-pritchett.ts`), with its page: the labels of the labelled corpus (ADR-033). Her translations and commentary, and the handbook's exercise key, are not used. | yes |

Ghalib's diwan for the labelled and self-training corpora comes from Urdu Wikisource [@R44], and the differential set from the pages of ten classical poets there [@R45]. Both are kept in `data/corpus/` as a separate CC BY-SA data set, with every page and its pinned revision listed in `sources.tsv`. Since 8 December 2026 the directory holds Ghalib's text (3,157 lines in 271 ghazals), the differential set (19,264 lines, at most 3,500 per poet), the spot-check set and a broken set of 622 lines: corruptions of development lines that the legacy oracle rejects although it accepts the line they came from; the oracle is the only engine run on it so far. Ghalib's metre labels are Pritchett's, for the 168 development poems matched to her ghazals (ADR-033); golden v0 comes through WP-QA-06 (#116). Typing errors that Pritchett's text shows in development lines are corrected in a reviewed table, `corrections.tsv`, that cites her page for each row (19 lines on 11 December 2026); a variant that scans is kept, and held-out lines stay as typed (ADR-030). `data/corpus/README.md` says how each file is made. Lines that fit their poem's metre in exactly one reading make a further test set, but they come from one engine's lexicon and rules, so they are correct only relative to that engine ([§@sec-ev-ghalib]).

**Development and test split.** The golden corpus and the labelled divans are split once, by poem, into a development part (about 70%) used for building, debugging and cost learning, and a held-out test part (about 30%) used only for the evaluations of [Ch. @sec-research]. The test part is committed with a hash list of its lines; a test fails if any code other than the fetch script and the data lint names its files, and the lint fails if a held-out line appears in any other corpus file (L-34). The guard looks for the file names: code that listed the directory would get past it, so review must catch that. A poem's part is fixed by a salted hash of its ID, so adding poems moves no other poem; a poem that holds a spot-check line stays in development, because tests read the spot-check set. A line fixed because of a test result moves to development and is replaced.

**Gold format.** Test data is annotated independently of the engine's internals, so it survives engine changes: per word (weights, allowed alternatives), per line (taqti, metre family, licences used), per poem (metre, irregular lines), and disagreements between sources where they exist.

Only poets in the public domain in both Pakistan and India are admitted (C-05).

## Artefacts {#sec-lexbin}

| Artefact | Content and design | Size (target) |
|--------------------------|----------------------------------------------------------------------------------------------------------|------------------------|
| Lexicon | A read-only trie over normalised words with fixed-size reading records (packed weights, language, kind, boundary features, entry ID). Read in place through typed-array views: no parsing, no per-entry objects. Includes the weight-pattern index for repair suggestions. | ≤1.2 MB brotli |
| Vowelled forms | Separate file, fetched only when the user types diacritics. | small |
| Catalogue | Pattern table and the position bitsets of [§@sec-compile]; automata for Hindi and zamzama metres. Names and feet ship as JSON for the UI. | \<50 KB |
| G2P model | Graphone inventory and n-gram counts (`packages/engine/src/g2p/format.ts`, WP-ENG-10). Built: 65 KB. | ≤300 KB |
| Messages | Explanation templates per rule ID, as JSON (WP-ENG-11). The costs are part of the engine's code, not an artefact. | small |

The lexicon artefact is built by `packages/data/scripts/build-lexicon.ts` (WP-ENG-02; format in `packages/engine/src/lexicon/format.ts`). Its keys are stored in a minimal automaton: a trie whose identical suffixes are merged (DAWG), with each key's index counted on the way down so that its readings can still be found. Each reading is a 12-byte record: the weight (2 bits per syllable), the row ID, the language set, the source (exception, base, plural, variation, R-LEX-060, or the ں variant of a ن entry, R-WGT-050), whether it was reached through a parent, whether legacy shadows it (R-LEX-001), the sense, whether it has a syllable split, whether only the parity profile reads it (a row a published source contradicts, `data/lexicon/superseded.tsv`, ADR-049; format 4), and 5 bits reserved for boundary features (WP-ENG-04). Weights are those of the port (WP-ENG-03), in the context in which legacy reaches each reading. Measured on the migrated lexicon (`docs/evidence/lexicon-artefact.md`): 43,386 keys and 52,355 readings take 1.5 MB, or 377 KB after brotli, within the 1.2 MB budget; 2,126 of the keys are ں variants (WP-DAT-07). Keys with a space (47,691 phrases, such as آب انبار) are left out, because a line is split into words on spaces and no lookup can reach them (#146); their rows stay in `data/lexicon/`. Format 3 (#140) adds the letters under each weight (R-WGT-090): a table of the distinct pieces, written against the key's own letters so that only cuts and vowel marks are stored, and one 16-bit piece number per weight. A plain trie of the same keys is larger (same report). A lookup takes about 0.3 µs. Every single-word key was also looked up by the oracle on its own: 40,872 of 41,180 keys get the same rows and weights. Of the 308 that differ, 300 read a row the migration dropped as a duplicate or held, 6 are rewritten by legacy line cleaning before lookup (R-NRM-900), one key was changed by normalisation and one is the L-12 warning for a language in HTML markup; the data tests fail on any other difference. The weight-pattern index for repair suggestions (WP-ENG-13) and the vowelled forms (WP-ENG-16) are not built yet.

**Coverage rows (WP-DAT-07).** Words that legacy weighs by its heuristics in the development Ghalib lines were looked up in Platts (DSAL) and the Rekhta Dictionary. 96 rows were added (`n:1`–`n:96`) where the engine's weight for the drafted syllables matches both the weight read off Platts' romanisation and Rekhta's. Each cites both entries in `note`. The maintainer checked them on 13 December 2026: 95 confirmed, and `n:95` removed as a duplicate of another word's row. Drafts on which the sources disagree remain in `data/lexicon/review/coverage.tsv`. New rows are read only by the improved profile (R-LEX-001).

## Versioning

Every artefact has a semantic version and a content hash. Results carry all of them plus the configuration hash (QR-07).

| Artefact | Major | Minor | Patch |
|--------------------|---------------------------------------------|----------------------------------------------|-----------------------------------------------|
| Engine | Public API or result schema break | Acknowledged behaviour change | No behaviour change |
| Lexicon | Binary format change | Entry added, removed or changed | Metadata only |
| Catalogue | Format change | Metre added, removed or changed | Names or examples only |

The three npm packages share one version and are released together (WP-OPS-06): the largest change to any artefact in the table sets the next number. Before 1.0.0, a major change raises the minor number (ADR-053).

A small manifest (`version.json`, never cached by the browser) names the current artefact files, and the site's engine worker has the names of its own build's files in its script (ADR-044); the files themselves have content-hashed names, so a copy never goes stale. The what's new page (`/changelog/`, WP-OPS-03), whose entries are the files in `apps/web/content/changelog`, links to it and, when it is opened, reads from it the commit the site was built from. No built page holds the commit: every page is part of the service worker's version, so each deploy would be announced as an update (the site check enforces this).

## Data pipeline {#sec-pipeline}

The pipeline is the CI workflow; there is no separate data infrastructure.

::: {#fig-pipeline-data}
![](../figures/pipeline-data.typ)

Data pipeline. Every step runs in GitHub Actions; merge-to-live target is 15 minutes.
:::

## Freshness

| Path | Mechanism | Target |
|----------------------------------|--------------------------------------------------------------------------------------------------|------------------------|
| Merge to live | CI deploys on merge to `main` | ≤15 min |
| Server to browser | Manifest checked on load and hourly; new artefacts downloaded in the background | next visit |
| Report to fix | Weekly triage; failing test first | median ≤7 days |

## Operational data

Two tables in D1: *reports* (versions, engine output, optional consented text, status) and an *audit log*. Unknown-word counts are deferred with FR-LEX-03 (ADR-023). None stores IP addresses, user agents or identifiers of people. Columns, retention and how the maintainer reads and closes a report are in [Appendix @sec-formats].

## Legacy migration {#sec-migration}

A one-off tool converts the MySQL dump into `data/` and is kept for reproducibility.

1. Parse the dump; skip excluded tables ([§@sec-legacy-data]).
2. Map rows to lexicon columns; assign origin IDs; turn digit suffixes into homograph numbers.
3. Normalise keys with the engine's normaliser; record every changed key.
4. Write a cleaning report (`data/lexicon/migration/report.md`). Dropped: 571 exact duplicates (399 of them in `mastertable`; children of a dropped twin are compared under the kept twin) and 7 rows that only become identical after cleaning. Held for review: 126 `NF` placeholders, 30 words with a character lost in the dump (`?`), 12 rows legacy could never find because the stored word has surrounding space or diacritics, 1 word with a digit inside, and 2 exceptions with invalid weight codes. Ten children of held entries stay, without a parent, and a note names the entry. Also: 4,099 homograph rows re-keyed from digit suffixes to `sense`; 23,886 missing languages set to *unknown*; spaces removed from 252 exception codes, as legacy does; white space trimmed in 88,433 rows. The flags `isVaried` and `isPlural` are dropped, because they are true exactly when an entry has variation or plural rows; the tool checks this.
5. Reconcile counts per source table (79,943 / 12,361 / 3,206 / 838 read; 95,599 rows written): rows read = rows written + rows dropped + rows held. The read counts must also equal the dump's pinned row counts, and an INSERT form the reader does not parse is an error, so no rows go missing silently.
6. Record what may change parity: 12 language values legacy could not match (markup, lists, a trailing space), 128 held rows legacy did use (`NF` placeholders, invalid codes) and 2 keys changed by normalisation. The behaviour diff (WP-QA-01) classifies their effects.
