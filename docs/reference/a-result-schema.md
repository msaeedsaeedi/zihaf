# Reference: result schema {#sec-schema}

The result schema (INT-02) is the contract shared by every interface. It is published as JSON Schema generated from the engine's types; this appendix is the human-readable form. Field names are given as they appear in JSON.

## Common values

| Value | Form | Meaning |
|--------------------------|------------------------------|----------------------------------------------------------------------------------------------------|
| Weights | text over `-`{.wt} `=`{.wt} `x`{.wt} | Weight string, e.g. `=-==`{.wt} |
| Rule ID | text `R-...`{.wt} | Rule in the specification |
| Span | start, end | UTF-16 offsets into the original input |
| Message | `ur`, `en` | The same text in Urdu and English |
| Versions | engine, lexicon, catalogue, g2p, config hash | Present on every result (QR-07) |

## Line result

| Field | Type | Content |
|------------------------|--------------------------|----------------------------------------------------------------------------------------------------------|
| `input` | text | The line as given |
| `level` | fits \| notSure \| noFit \| notChecked | Result level ([§@sec-ranking]) |
| `margin` | clear \| close | Gap between the best match and the next, in words; never a probability |
| `words` | list of word analyses | One per token, in order |
| `matches` | list of metre matches | Sorted by cost, then catalogue order; empty if none |
| `diagnostics` | list | Problems found, with stable codes |
| `versions` | Versions |  |
| `work` | counters | States, edges and bitset operations used |
| **Word analysis** |  |  |
| `span`, `surface` | Span, text | Position and text in the input |
| `key` | text | Normalised lookup key |
| `readings` | list of readings | Sorted by cost, then lexicon order |
| `confidence` | lexicon \| derived \| model | How the readings were obtained |
| **Reading** |  |  |
| `weights` | Weights |  |
| `syllables` | list of text | Syllable split, when known |
| `cost` | integer | 0 in the parity profile |
| `rules` | list of Rule IDs | Rules that produced this reading |
| `source` | exception \| lexicon \| plural \| variation \| compound \| g2p | Where it came from |
| `entryIds` | list of text | Lexicon rows used (provenance) |
| **Metre match** |  |  |
| `metreId` | text | Stable catalogue ID |
| `family`, `frequency` | text, common \| occasional \| rare | Metre family and frequency class |
| `variant` | base \| finalShort \| caesuraShort \| both | Which expanded pattern matched |
| `path` | list of integers | Chosen reading index per word |
| `weights` | Weights | Weights along the chosen path |
| `feet` | list | Foot ID, names, first and last syllable index |
| `cost` | integer | Total path cost |
| **Diagnostic** |  |  |
| `code` | text | Stable code, e.g. unknown word, no match |
| `severity` | error \| warning \| info |  |
| `message`, `span` | Message, Span | Explanation and location |

## Poem result and islah result

| Field | Type | Content |
|------------------------|--------------------------|----------------------------------------------------------------------------------------------------------|
| **Poem result** |  |  |
| `lines` | list of line results |  |
| `dominant` | metre ID, margin | Present when one metre dominates; margin as clear or close |
| `outliers` | list of line indices | Lines that do not match the dominant metre |
| **Islah result** |  |  |
| `line` | line result | The line being diagnosed |
| `poemMetre` | metre ID | The dominant metre or the pinned metre used as context, if any |
| `hedged` | boolean | True when no poem or pinned metre was available |
| `candidates` | list of candidates | Sorted by cost |
| **Candidate** |  |  |
| `metreId`, `cost`, `edits` | text, integer, integer | Metre, weighted cost, number of edits |
| `alignment` | list of match \| sub \| ins \| del | One entry per aligned syllable |
| `deviations` | list | Word index, syllable index, operation, expected weight, rule IDs, message |
| `ties` | list of places | Other minimal fixes with the same cost, when the choice is a tie |
| `typo` | word index, proposed spelling | Present when a close spelling would scan (FR-ISL-07) |
| `suggestions` | list | Word swaps, closed-class swaps or reorderings that fit on rescan, with their kind ([§@sec-repair]) |

**Compatibility.** Adding an optional field is a minor engine version; removing or changing a field is a major version.
