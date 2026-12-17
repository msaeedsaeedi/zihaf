---
id: ADR-031
title: "Match Hindi and zamzama metres in the improved profile by their catalogue patterns"
status: accepted
---

**Context.** The parity profile matches Hindi and zamzama metres with legacy's two state machines (R-MTR-020). The improved profile did not check them at all (WP-ENG-06, #30). The architecture document took its specification from the handbook's model of Mir's metre [@R1, §6.2]. That section gives two descriptions:

- **The general rule.** Only three things are fixed: the line ends in a long, shorts come in pairs, and the two shorts of a pair have at most one long between them (syncopation, `- = -`). Two shorts count as one long. The usual line has fifteen longs, with variants of fourteen, sixteen and fewer, and it may end in an extra short.
- **Russell's model**, which the handbook recommends as the best way to think of the metre: `= (=) / = (=) / = (=) / = = // = (=) / = (=) / = (=) / =`, where each long in parentheses may be replaced by two shorts. The catalogue writes legacy's Hindi metres the same way: `=(=)/…/=`.

Before building, both were measured on the improved profile's own lattices. A one-off script ran each rule over the lines the improved profile can check (every word in the lexicon), with zamzama read by its catalogue pattern throughout. The lines were Mir's 3,561 lines from the oracle fixture, Ghalib's development lines, the broken set, and 1,000 Urdu Wikipedia sentences fetched with `docs/evidence/tools/fetch_prose.py` (in git at commit `7f0c65a`; the sentences are private, not committed).

| Rule for Hindi metres | Mir (1,826) | Ghalib (1,276) | broken (302) | prose (342) |
|---|--:|--:|--:|--:|
| General rule, the catalogue's eight lengths | 71.5% | 86.1% | 69.2% | 39.5% |
| General rule, 14 to 16 longs only | 1.7% | 11.6% | 20.5% | 23.1% |
| Catalogue patterns, `(=)` a long or two shorts | 13.4% | 16.2% | 4.3% | 4.1% |
| Catalogue patterns and syncopation | 30.1% | 32.1% | 25.5% | 12.3% |
| Legacy's machine, for comparison | 10.8% | 13.3% | 2.0% | 2.9% |

Read literally, the general rule fits almost anything of the right length: more broken lines than Ghalib's own lines of other metres fit no metre at all. Added to the improved profile, it would raise the broken lines given *fits* from 8.8% to 35.9% of the set, past QR-16's bar of 27.5%. Limited to the usual lengths, it misses most of Mir and still accepts a fifth of the broken lines. Syncopation alone multiplies the broken lines accepted by six.

**Decision.** The improved profile matches Hindi and zamzama metres by their catalogue patterns (R-MTR-020):

- each `(=)` is a long that may be read as two shorts in its place, and every other syllable is as written, so shorts come in pairs and a long splits only where the catalogue marks it. Two entries end in `(=)` (Hindi 148 and zamzama 151), so their last long may split, though the handbook says a Hindi line ends in a long; the expert has the mismatch;
- the extra final short is allowed where the entry lists `final_short`, at `licence.final_short` (R-MTR-002);
- each long read as two shorts costs `licence.hindi_split`, a provisional 1 until WP-ENG-09, so a line that fits a regular metre as written ranks it first;
- there is no caesura check, as the catalogue gives these metres none.

The patterns run on the kernel's automaton track (§6.9). Its state sets now span as many machine words as a pattern needs, since the longest form has 17 tokens. The general rule and syncopation go to the expert as question B1, with these numbers, through the review sheets (#116).

**Consequences.**

- **Mir.** Of the 231 checked lines of Mir that legacy puts in a Hindi or zamzama metre, 185 fit one. Mir's T04 (پتا پتا بوٹا بوٹا) fits with one split long. T05 contains a word the lexicon lacks; with the words read as legacy reads them, it needs syncopation, so under this rule it would not fit.
- **Prose and broken lines.** Short sentences can fill the short metres of four to six feet. Three r4 lines now fit one: B10, P02 and P03 (the Urdu part, four syllables). 13 of the broken set's 302 checked lines fit only a Hindi or zamzama metre. The hedge for a line that fits only a Hindi metre ("one line proves little", §6) comes with the *not sure* level of WP-ENG-09 (#33). In all, the improved profile gives *fits* to 10.9% of the broken set (was 8.8%), within QR-16.
- **Work.** The behaviour diff's operation counter for the improved profile rises by about 120%, because the new patterns are stepped on every syllable. Wall time rises by about 6%, and the median time per line is unchanged.
- **Generated corpora.** The improved profile now tiles Hindi and zamzama metres too, each `(=)` drawn at random as a long or two shorts. The parity profile does not tile them: its machines use legacy's lengths, which the oracle tests check. For zamzama murabba (151), legacy's length (16 morae) and the catalogue's pattern (14) disagree. The improved profile follows the pattern, and the expert has the mismatch.

**Rejected.**

- **The general rule, as the architecture document first planned.** It fails QR-16, and it would make Hindi metre the answer for most lines that fit nothing else.
- **Catalogue patterns with syncopation.** It passes more of Mir but accepts a quarter of the broken lines. It waits for the expert (B1, through the review sheets, #116).
- **Legacy's machine in both profiles.** It checks only lengths and a state that it never tests at the end, and its lengths disagree with the catalogue for zamzama murabba. The improved profile should follow the catalogue, which a reviewer can read, rather than an undocumented machine.

**Amended 17 December 2026.** By ADR-036: what this record leaves to the expert, question B1 and the two mismatches with the handbook, waits for published sources instead (#183). The review sheets are not sent.

**Answered 17 December 2026** (B1, `docs/evidence/prosody-answers.md`). The handbook and Thiesen give the catalogue's pattern; the eighth long split and syncopation are rare. The two mismatches: every source ends the line in a long, so the two entries are corrected (#207): Hindi 148 is `=(=)/==`, and zamzama 151 has four full feet, which is the length legacy's own machine gives it. The maintainer decided to allow the freer forms only in a poem already in this metre (#208).
