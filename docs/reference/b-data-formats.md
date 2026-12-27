# Reference: data formats {#sec-formats}

## Lexicon rows

UTF-8 TSV with a header row; one file per initial letter, named by its code point (`u0627.tsv`); rows sorted by key, then sense, then origin table (`m`, `p`, `v`, `e`) and number.

| Column | Type | Rule |
|--------------------|------------------------|----------------------------------------------------------------------------------------------------------------|
| `id` | text | Origin prefix `m:` `p:` `v:` `e:` (legacy table) or `n:` (new), then a number. Never reused. `m:` and `e:` keep the legacy ID; `p:` and `v:` number the rows in dump order, because the legacy tables have no row ID of their own. |
| `key` | text | Normalised word without diacritics. |
| `sense` | integer ≥0 | Homograph number; replaces legacy digit suffixes. |
| `muarrab` | text | Vowelled form; may be empty. |
| `syllables` | text | Syllable split with diacritics, joined by `+` (legacy separated by `+` and spaces). Empty for exceptions. |
| `language` | enumeration | Word origin. Legacy values kept (Arabic, Persian, Sanskrit, …); about 70% of legacy rows have one. Others are `unknown`, never guessed. Several origins are comma-separated (`arabic,persian`). Empty for plurals, variations and exceptions: legacy gives plurals and variations the language of the base rows found with them, and exceptions have none. |
| `kind` | enumeration | base, plural, variation, exception. |
| `parent` | id | Base entry for plurals and variations; empty otherwise. |
| `codes` | weights | Only for exceptions: one to three fixed weight strings, separated by `\|`, in legacy order. |
| `freq` | integer | Corpus frequency, generated. |
| `prior` | integer ≥0 | Reading prior cost, written by the cost-learning job; 0 until learned. |
| `rime` | text | Reserved for the rime key of the rhyme stage; empty in v1. |
| `note` | text | For reviewers; never shipped. |

| id | key | sense | syllables | language | kind | codes |
|-----------------|------------------|:-------:|--------------------------|-----------------|------------------|---------------------------------------------------|
| `m:10422` | دریا | 0 | دَر·یا | persian | base |  |
| `m:31877` | کتاب | 0 | کِ·تا·ب | arabic | base |  |
| `p:2210` | کتابیں | 0 | کِ·تا·بیں | arabic | plural |  |
| `e:71` | ہے | 0 | ہے | urdu | exception | `x`{.wt} |

: Example rows (abbreviated; IDs illustrative).

**Superseded rows.** `data/lexicon/superseded.tsv` (UTF-8 TSV, header `id`, `by`, `source`) lists the 2015 rows that a published source contradicts (ADR-049). `id` is the row; `by` the `n:` row that gives the source's reading, or empty where the row has no right form; `source` the page. The parity profile reads such a row as legacy does; the improved profile leaves it out. The artefact marks its readings in bit 26 of the info word (format 4).

## Lint rules

| Rule | Check | Level |
|------------|----------------------------------------------------------------------------------------------------------------------------------|--------------|
| **Lexicon** |  |  |
| L-01 | UTF-8 without BOM, LF endings, header row, exactly 13 columns. | error |
| L-02 | `id` well-formed and unique across all files; its prefix matches the row's kind (`m:` and `n:` base, `p:` plural, `v:` variation, `e:` exception; an `n:` row may also be a plural with a parent, ADR-049), because the build keeps only `n:` base and plural rows from the parity profile. | error |
| L-03 | `key` is unchanged by normalisation. | error |
| L-04 | `syllables` spell `key` as pronounced: letters align one to one, or under the closed list of pronunciation conventions in `packages/data/src/lexicon/pronunciation.ts` (izafat ے, a doubled letter for tashdid, ئ written ا, silent و, ن as ں or م, the Arabic article ال before a letter of its own word, its ل written as ل or as that letter but never dropped, Arabic consonants by their Urdu sound). A base, plural or variation has syllables; an exception has none. | error |
| L-05 | Among base rows, (`key`, `sense`) unique and senses numbered from 0 without gaps; plurals, variations and exceptions have sense 0. | error |
| L-06 | `kind` within its enumeration; `language` a list of distinct enumeration values (or `unknown` alone) on base rows, empty on the others, where the build gives a plural or a variant its base's; `sense`, `freq` and `prior` are integers, `prior` set, `rime` empty. | error |
| L-07 | `codes` present exactly for exceptions, over `-`{.wt} `=`{.wt} `x`{.wt}. | error |
| L-08 | `parent` exists and is a base entry exactly for plurals and variations. | error |
| L-09 | Every syllable has a shape the weight rules classify: 1–5 letters once diacritics, ھ and ں are removed (legacy `assignCode` silently drops any other syllable, R-WGT-010). Words of one or two letters are weighed whole (R-LEX-050) and skip this check. | error |
| L-10 | No placeholder values (`NF`, `?`, `TODO`) in shipped columns. | error |
| L-11 | Row in the file of its initial letter; rows sorted. | error |
| L-12 | A reading's weight, computed by the port of legacy `assignCode` from the row as it is now, differs from the weight the legacy oracle gave it in the pinned dump (`data/lexicon/migration/legacy-weights.tsv`, one line per reading and lookup context). | warning |
| L-13 | `superseded.tsv` has its header and three cells a line; each `id` is a row and not an `n:` row, listed once; `by` is empty or an `n:` row of the same key; `source` is set (ADR-049). | error |
| **Catalogue** |  |  |
| L-20 | Patterns use only `-`{.wt} `=`{.wt} `/`{.wt} `+`{.wt}; `(=)` only in Hindi and zamzama metres and feet. | error |
| L-21 | Feet exist, belong to the metre's group, and joined with the caesuras equal the pattern. | error |
| L-22 | Metre IDs unique. | error |
| L-23 | No two metres with the same weights in one group, unless both waive it. | error |
| L-24 | Every example ID exists in the golden corpus. | error |
| L-25 | Every metre has ≥2 examples before launch. | error at launch |
| L-26 | Anomalies in the legacy arrays are listed (`anomalies.md`), not silently fixed; every waiver has a note and is still needed. | report; error for waivers |
| L-27 | IDs kebab-case and unique; enumerations, `family`, `usage`, `legacy_index`, `legacy_pattern` and `superseded_by` well-formed. | error |
| **Corpora** |  |  |
| L-30 | Every corpus table parses. | error |
| L-31 | Line IDs unique; a poem's lines numbered 1 to n. | error |
| L-32 | Every line cites a pinned Wikisource page in `sources.tsv`, and every page is cited. | error |
| L-33 | Each Ghalib poem is in the part its hash gives, and in one part only; a poem with a spot-check line stays in development. | error |
| L-34 | The held-out hash list is exact, and no held-out line appears in another corpus. | error |
| L-35 | Every broken line comes from a development line, differs from it and names a known change. | error |
| L-36 | Every correction is of a known kind and names a development line, which has its corrected text (ADR-030). | error |
| L-37 | Every golden line: its printed feet are the metre's (with its extra shorts), its weights add up to them, one per word; its text is the corpus line it names; it is not held out and not by Ghalib (ADR-040). | error |

**Running the lint.** `bun run lint:data` checks the lexicon, the catalogue and the corpora; it is part of `bun run check`, which CI runs on every pull request that touches `packages/` or `data/`.

**Lexicon baseline.** Legacy rows that break L-04, L-08 or L-09 are listed in `data/lexicon/lint-baseline.tsv` (`id`, `rule`) until a reviewed fix: a listed finding is reported, not an error. Any other finding is an error, and so is a baseline entry that no longer fires, so the list only shrinks. No other rule can be baselined.

## Metre catalogue

UTF-8 TSV with a header row, in `data/catalogue/`: `feet.tsv` and `metres.tsv`, rows in legacy order. Lists inside a cell are separated by `|`. Patterns use the legacy notation: `=`{.wt} long, `-`{.wt} short, `/` between feet, `+` at a caesura, and in Hindi and zamzama metres `(=)` for a long that may be two shorts (R-MTR-020).

| Column (`feet.tsv`) | Content |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| `id` | Stable kebab-case ID, the romanised name (`mafaaiilun`; ā → aa, ī → ii, ū → uu) |
| `legacy_index` | Position in the legacy `feet` array; empty for the five Hindi and zamzama feet, which legacy names only through `specialMetersAfail` |
| `group` | regular (used by regular and rubai metres), hindi, zamzama |
| `pattern`, `name_ur`, `name_en` | Weights and names |
| `note` | For reviewers |

| Column (`metres.tsv`) | Content |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| `id` | Stable kebab-case ID from the romanised name, e.g. `ramal-musamman-makhbun-mahzuf`; rubai IDs start `rubai-`; a repeated name is numbered (`-2`, `-3`) in legacy order |
| `legacy_index` | Position in legacy's search order: 129 regular, then 12 rubai, then 11 Hindi and zamzama metres (0–151); empty for a metre legacy lacks |
| `legacy_id` | The ID legacy reports: `Meters.id` for regular metres, −2 for rubai, −2 − k for the k-th special metre; empty with `legacy_index`. Parity groups results by it. |
| `group` | regular, rubai, hindi, zamzama |
| `name_ur`, `name_en`, `aliases` | Legacy name, its romanisation, other names for the same pattern in other traditions or tools |
| `family` | ID of the family's first metre; variants within a family are never an error between each other. Derived from `legacy_id`, except where legacy gives one ID to unrelated metres. A superseded entry has the family of the one that stands. |
| `zihafat` | Romanised alterations from the name (سالم omitted) |
| `frequency` | common, occasional or rare; enters the metre prior. The handbook's metres but its #6, rubai and Hindi are common, the rest rare (OQ-14, B4). |
| `feet` | Foot IDs |
| `caesura` | Foot counts after which a caesura falls |
| `pattern` | Full pattern; must equal the feet joined with `/` and `+` |
| `variants` | `final_short` (R-MTR-002) and `caesura_short` (R-MTR-003) where the improved profile allows them; parity allows both everywhere |
| `usage` | Legacy usage flag (0 or 1); empty outside legacy's regular metres. Only the parity profile uses it. |
| `legacy_pattern` | Legacy's own pattern, where `pattern` corrects it; the parity profile uses it. Empty otherwise. |
| `superseded_by` | ID of the entry the improved profile uses in this one's place, for a metre legacy has under two names; that entry lists this one's name in `aliases`. Empty otherwise. |
| `examples` | Golden-corpus line IDs |
| `waive` | Lint findings accepted for a legacy entry: `L-23` or `R-MTR-040:<check>` |
| `note` | For reviewers; required with `waive` or `legacy_pattern` |

## Rule specification entry

Every rule uses the same fields so tooling can parse the specification and CI can check that each rule has tests.

| Field | Content |
|----------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| ID and title | e.g. R-CRW-030 Alif-wasl |
| Status | proposed, legacy-only, confirmed, disputed or decided |
| Profiles | parity, improved, or both |
| Source | Legacy file and line; published source and section |
| Statement | The rule in one or two sentences |
| Applies | Condition, in terms of reading features |
| Effect | Change to weights |
| Cost | Parity cost and the key of the learned cost |
| Examples | Positive and negative examples with expected weights |
| Tests | Test file; test names include the rule ID |

## Golden corpus entry

Line ID; text; metre ID; expected weights per word; rules involved; source (poet, work, ghazal, couplet, line); reviewer, date and status.

**Golden tables** (`data/corpus/golden-pilot.tsv` and `data/corpus/golden.tsv`; #116, ADR-040): `id`; `poet`; `text`; `text_source` (the corpus line, `poem:n`, whose text it is, or `book`); `metre` (catalogue ID); `split`, the book's split as printed, `piece=foot` joined by ` | `; `weights`, one per word of the text, `?` where the split does not settle it (with a `note`); `rules`, the rule IDs the printed split shows, joined by `;` (may be empty; empty for the pilot's lines); `book`; `page` (printed); `note`; `checked` (who, and when). The data lint (L-37) checks both tables together, so an ID is used once.

**Golden review sheets** (`data/corpus/review/golden-v0*.tsv`, one per batch, removed once imported): the golden columns but `checked`, then `image` (the page photo the line was copied from), `copies` (where the two blind copies differed and how the page settled it) and `verdict` (`ok` or `drop`, the maintainer's). `bun run --cwd packages/data import:golden <sheet> --checked "maintainer, <date>"` (a relative path is read from the repository root) adds the `ok` rows to `golden.tsv` and refuses the whole sheet while a row has no verdict or the golden checks find anything.

## Explanation template

Keyed by rule ID, one template per language, with parameters for the word and the weights before and after the rule.

## Binary lexicon

Little-endian; every section aligned to 4 bytes; read through typed-array views.

| Part | Layout |
|--------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| Header (40 bytes) | Magic `ZLEX`, format version (3), then eight counts: alphabet, nodes, edges, keys, records, metadata bytes, piece units, syllables. The section offsets follow from the counts |
| Alphabet | Code points of the letters used in keys, ascending; edges refer to them by index (\<256) |
| Nodes | Per node: first edge; whether a key ends there |
| Edges | Per edge: letter index, ascending within a node; target node; number of keys that sort before it, from which a key's index is counted on the way down |
| Keys | Offsets into the records, one range per key |
| Records | 12 bytes each: weights (4-bit length, 2 bits per syllable, up to 14); row ID (3-bit origin, number); language set, source, whether read through a parent, whether shadowed, sense, whether it has a syllable split |
| Metadata | The language sets, as JSON |
| Pieces, syllables | The distinct letter pieces, and one piece number per weight (R-WGT-090) |
| Pattern index | Sorted (weights, entry) pairs for repair suggestions; not built yet (WP-ENG-13) |

Lookup walks the automaton one letter at a time, binary-searching each node's edges: time proportional to the word length, no allocation. The format is defined in `packages/engine/src/lexicon/format.ts`.

## Operational tables

| Table | Columns | Retention |
|------------------------|----------------------------------------------------------------------------------------------|--------------------------------------|
| `reports` | ID (ULID), time, kind (word, line, metre, islah, other), input text, word and user note (only with consent; the database refuses them otherwise), consent, expected result (a metre ID or weights), engine/lexicon/catalogue/G2P versions, config hash, engine output (text-free: level, metre IDs, variants, weights), status (new, triaged, fixed, won't fix, duplicate), resolution, issue number, updated time, when the triage job last checked its issue, and whether that issue still has to lose its text (`uncleared`) | 24 months after resolution; text, word and note always cleared at resolution, and 90 days after the report was sent if it is still open (below, ADR-050) |
| `unknown_words` | *Deferred with FR-LEX-03 (ADR-023).* word, count, first seen, last seen, lexicon version | Deleted after ingestion; others after 90 days |
| `audit_log` | ID, time, actor, action, target, detail | 24 months |

No table stores IP addresses, user agents or identifiers of people.

**Text after 90 days (ADR-050).** Each hourly run first clears the text, word and note of every report sent 90 days ago or earlier, whatever its status, in D1 alone, so neither GitHub nor a missing token can delay it. The report stays as it was, `updated` included. If it has an issue, `uncleared` is set until the job has rewritten the issue's body without them, up to 10 issues a run, those GitHub refused last; each edit writes an audit entry `issue.cleared`. A report whose issue was never opened gets one without the text. A closed issue still owed its edit is not resolved until the edit is made. One gap is known: if D1 fails just after GitHub opened an issue, the next run opens another, and the first, which no report points to, keeps its text until a maintainer deletes it (#310).

**Resolution (#151).** A report is resolved by closing its issue in the triage repository. Each hourly run (ADR-022) asks GitHub about open reports' own issues by number, 100 to a GraphQL query, up to 500 a run, least recently checked first: an issue still open is marked checked and goes to the back, so with more open reports than a run reaches every one is still reached in turn, and other issues in the repository do not get in the way. GitHub's close reason sets the status: *completed* → fixed, *not planned* → won't fix, *duplicate* → duplicate, any other → fixed; `resolution` records the reason. An issue GitHub reports as not found (deleted) resolves its report as won't fix, `resolution` *deleted*, and clears the text; a null answer for any other reason leaves the report open. The job first rewrites the issue's body whole (a maintainer's edits to the body are lost), without the text, word and note and with a line saying they were removed, then clears them in D1. No label keeps them: a reporter's text is never kept or published (ADR-050), and the job does not read labels. It sets `updated`, from which retention counts, and writes an audit entry `report.resolved`. A run makes at most 50 calls to GitHub and D1 together, the most a Worker invocation may make on the Free plan (a D1 batch counts as one); the following hourly run carries on with what did not fit. One kind of report does not resolve on its own: one whose issue GitHub refuses to let the job edit. It stays open, its text in D1 until the 90 days are over and in the issue until GitHub takes the edit, each run's log line says `"failed":true`, and a maintainer resolves it by hand. GitHub keeps an issue's earlier bodies in its edit history, visible to the private repository's collaborators; a maintainer deletes those revisions by hand. Reopening an issue does not reopen its report.
