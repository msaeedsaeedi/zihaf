# 4 Data

<!-- Draft. Every number: README.md, "Sources of numbers". Metre labels wait for OQ-08; golden lines for the expert (ADR-026). -->

All data is in the repository under stated licences. Poems are public domain: every poet died before 1915. Lexicon and catalogue derive from the 2015 engine and stay under its GPL version 2.

## 4.1 Corpora

The verse comes from Urdu Wikisource [@R44; @R45]. Every page is pinned to a revision (885 pages), so the text can be fetched again byte for byte. Wikisource's transcriptions are licensed CC BY-SA 4.0, and the corpora are kept as a separate data set under that licence. Typing errors are kept: they are realistic input.

| Corpus | Content | Size |
|---|---|--:|
| Ghalib | Ghalib's Urdu ghazals | 3,159 lines in 271 ghazals |
| – development part | | 2,372 lines |
| – held-out part | 71 of 271 poems (26%) | 787 lines |
| Differential | Unlabelled lines by ten classical poets, at most 3,500 per poet, whole poems | 19,264 lines |
| Spot-check | The lines used to test other tools by hand (App. F); expected metres not yet checked by an expert | 50 lines |
| Trusted broken | Corruptions of development lines that the 2015 engine rejects although it accepts the original | 622 lines |

**Cleaning.** Markup is removed and spaces collapsed. Headings, separators, dates and editors' notes are dropped. A Wikisource page in which one ghazal had been pasted into another loses the damaged ghazal. Footnote marks inside a line become spaces.

**Split.** Ghalib's poems are split once, by poem, into development and held-out parts. A poem is held out if a salted hash of its ID falls below 30% of the hash range, so adding poems never moves another. Poems that contain a spot-check line stay in development, because tests read the spot-check set; this leaves 26% of the poems held out. The held-out lines are listed by hash. A test fails if code other than the fetch script and the data lint refers to them, and the lint fails if a held-out line appears in any other corpus. The protocol (WP-RES-01) fixes how the held-out part is used.

**Labels.** The metre of each ghazal will come from Pritchett's *A Desertful of Roses* [@R2], used as test truth only with her permission, which has been asked for (OQ-08). Golden lines, with metre and per-word weights, will be labelled by the maintainer from published sources and reviewed by a prosody expert before any held-out line is scored (ADR-026); none is labelled yet. [PENDING: label counts, golden size, expert review, agreement sample]

**Broken lines.** The trusted broken set corrupts development lines of 6–14 words by dropping one word, adding one (a short word or a word from the corpus), or replacing one with a word at least two letters longer or shorter, from a fixed seed. It keeps the corruptions that the 2015 engine rejects although it accepts the line they came from. It is built with one engine, so it is a development set. [PENDING: how the held-out broken and prose sets are built, from the protocol]

## 4.2 Lexicon

The lexicon is migrated from the 2015 engine's MySQL dump at upstream commit `058fcd6`. Only the four lexicon tables are read; site data with personal information is never parsed.

| Table | Read | Written | Dropped | Held for review |
|---|--:|--:|--:|--:|
| Main entries | 79,943 | 79,386 | 399 | 158 |
| Plurals | 12,361 | 12,210 | 151 | 0 |
| Spelling variations | 3,206 | 3,191 | 15 | 0 |
| Exceptions | 838 | 812 | 13 | 13 |
| **Total** | **96,348** | **95,599** | **578** | **171** |

Dropped rows are exact duplicates or duplicates after cleaning. Homograph digit suffixes become sense numbers. The lexicon is stored as text tables, one per initial letter, and linted in continuous integration.

For the engine, the lexicon is compiled into one binary file: a minimal automaton over the lookup keys and a fixed-size record per reading, with weights computed at build time. From the 95,599 rows it holds 88,871 keys and 98,836 readings in 777,697 bytes after brotli compression. Looked up on their own, 40,872 of 41,180 single-word keys return the same rows and weights as the 2015 engine; each of the other 308 has a recorded cause, mostly a row dropped as a duplicate or held for review.

## 4.3 Metre catalogue

The catalogue is exported from the 2015 engine's metre arrays: 152 metres and 37 feet as tables. The export rebuilds the original arrays exactly, checked against a digest of the legacy file. Oddities in the arrays are listed, not fixed; eight metres break a catalogue check and carry a recorded waiver.

## 4.4 The oracle

The 2015 engine itself is the reference for "the same behaviour" [@R24]. Its scansion classes are compiled unchanged under Mono and run against MySQL 5.6 loaded from the original dump with the original collation, because lookup depends on it. Lines go in, JSON comes out.

**Validation.** The dump stores four Ghalib ghazals with their metre names. The oracle reproduces the stored metre on 35 of their 37 lines; both misses are words missing from the lexicon.

**Weights.** The port of the engine's weight assignment agrees with the oracle on all 97,758 lexicon readings in each context in which the engine weighs them, and on 13,000 random readings and 2,407 random unknown words from a fixed seed, including the inputs on which the original code throws an exception.

The oracle defines the parity profile, against which the rebuilt engine must agree, or classify each difference, before any improvement is measured (MS-2). [PENDING: parity on the differential set]
