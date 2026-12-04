# Research phase 4: hands-on with an existing engine (R4) and ambiguity in real text (R5)

Status: 2026-12-04. First measurements. Scripts and raw outputs are in the session scratchpad, not in the repo: they contain GPL-3.0 code output and lexicon-derived data. The method is described here so it can be rerun.

## Setup

- **Engine under test:** Aruuz-Nigar at commit `HEAD` of 2026-12-04 (`tariquesani/aruuz-nigar`). Run locally as a black box through its Python API (`Scansion.match_line_to_meters`, and `scan_line_fuzzy` for lines with no exact match). We read and copied **none** of its code into Zihaf, because of the GPL-3.0 licence.
- **Lexicon:** the legacy Aruuz lexicon, as shipped in Aruuz-Nigar's SQLite copy: `mastertable` 79,943 rows, `plurals` 12,361, `variations` 3,206, `exceptions` 838.
- **Corpus (R5):** Ghalib's Urdu diwan (ghazals) from Urdu Wikisource. 273 poems, 3,331 lines before cleaning. The text is public domain. Wikisource's typing errors were kept on purpose, because they are realistic input.
- **Test set (R4):** 50 lines in 7 groups:
  - 15 clean lines by Ghalib and Iqbal;
  - 10 tricky lines (izafat, ataf, Hindi metre, shortening);
  - 5 noisy lines (a missing space, a misplaced mark, Arabic ي/ه, ZWNJ);
  - 15 deliberately broken lines;
  - 5 non-verse inputs.

  Expected metres are from my own knowledge, at the level of the metre family. **[verify]** them against Pritchett before reuse.
- **Web tools (Rekhta Taqti, arooz.org):** not tested. Both are JavaScript apps with no public API, and Rekhta's terms may forbid automated use. Options: you paste a sample by hand, or I drive a browser for a handful of lines. Pending.

## R4 results: Aruuz-Nigar on the 50 lines

Scored at metre-family level: "خفیف مسدس مخبون محذوف مقطوع" counts as correct for "خفیف مسدس مخبون محذوف". That sub-name is actually *more* precise than my label.

| Group | Result |
|---|---|
| Clean (15) | 14 exact and correct. 1 missed, but the correct metre was nearest. |
| Tricky (10) | 7 correct. 1 wrong metre accepted, 1 missed with the correct metre nearest, 1 missed outright. |
| Noisy (5) | 3 correct. 1 nearest-correct, 1 missed. |
| Broken (15) | 7 were accepted as fitting a metre: 4 a *different* metre, 3 the same metre. 6 got the correct nearest metre, but always in a **tie** with 2–8 other metres. 2 got the wrong nearest metre. |
| Non-verse (5) | Both prose lines were rejected. A line mixing Urdu and English, and a line with digits, were **accepted as verse**. |

Speed: median ≈ 300 ms per line, 0.9 s at worst, in CPython. Our target is a few hundred µs.

### What failed, and what it teaches Zihaf

1. **A famous clean line fails because of one common word.** آہ کو چاہیے اک عمر اثر ہونے تک has no exact match. چاہیے and ہونے are not in the lexicon, and the letter-count heuristics get چاہیے wrong. → Unknown-word handling is **not a rare fallback**: very common words go through it (see R5).
2. **Unmarked izafat breaks scansion.** دلِ ناداں scans. دل ناداں (the same line, without the zer, which is how most typed text looks) fails. → Izafat must be a costed lattice option even when the zer is not typed. Today our R-CRW-010 fires only when the word "carries izafat". New rule candidate: *implied izafat* between two nouns/adjectives, at a cost.
3. **No text normalisation.** Arabic ه/ي in place of ہ/ی makes a clean line fail. A missing space (ہےکس) makes a clean line fail. → This confirms our Stage 1–2 plan (UAX-style folding, Appendix C). Add *word-splitting repair* for joined words: if a token isn't in the lexicon but splits into two words that are, offer the split as a lattice option.
4. **Accepting broken lines** is the most serious problem for islah. 4 of the 15 broken lines matched *some other* metre exactly (a rubai metre, طویل, Hindi/zamzama, منسرح). With ~300 metres, a random line often fits a rare one. → Single-line verdicts must not trust rare metres. Use the **poem-level metre** (Stage 8) and a **metre prior** (how common the metre is in real poetry), so that "fits a rare metre" is ranked below "nearly fits the common one". This argues for adding a metre prior to the cost model (ADR-008).
5. **Ties in islah.** The nearest metre was correct in 6 cases but tied with up to 8 others at the same distance. Unit-cost edit distance can't separate them. → Our Stage 7 weighted alignment (prosodic costs) and the metre prior are needed. The output should also say "tied with N metres" rather than pick one at random.
6. **Non-verse accepted.** English words and digits got guessed weights and fit metres. → A rejection rule: tokens that are not Urdu script yield a diagnostic, never weights (our design already lists "non-Urdu text" and "number skipped" as diagnostic codes; this confirms they are needed).
7. **Hindi metre is fragile.** One of two Mir lines in Mir's metre was missed. → The Hindi/zamzama track needs its own test set.
8. **The broken test set had errors of its own.** Three of my "broken" lines are probably *valid*:
   - جہان اور (the ن joins the next word);
   - two reorderings whose words have the same weights.

   → Synthetic breaks (04 §4.1) are only breaks if *no* reading fits. Generate them, then keep only those that every engine rejects, *and* have a sample checked by a person.

9. **Memory blow-up on long input crashed the machine, twice.** Aruuz-Nigar builds reading combinations separately for each metre. On a 55-word line (an editorial footnote in the Wikisource text), it passed 800 MB within 7.5 s and kept growing until WSL (3.8 GB) ran out of memory and died. A 16-word line takes 0.8 s, a 26-word line 1.4 s. → This is the combinatorial blow-up ADR-007 is designed to avoid, seen in practice. Zihaf also needs a **hard input limit** (words per line, lines per request) and a work budget that turns into a diagnostic, never an out-of-memory error. The harness now caps memory at 1.5 GB, time at 30 s per line and lines at 20 words, and drops footnotes from the corpus.

**Things it gets right that we must match:** fine-grained metre sub-names (مقطوع, مسکن); multiple readings kept per line; flexible syllables (`x`).

