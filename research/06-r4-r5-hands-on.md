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
- **Web tools:** Rekhta Taqti was run on all 50 lines in the browser (*R4b* below). arooz.org has not been run yet: it allows 3 free checks and then needs sign-in, and each of its modes forces every line of the input into one dominant metre, so the lines must go in one per check.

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

## R4b: Rekhta Taqti on the same 50 lines

Run on 2026-12-04 through the browser at `rekhta.org/taqti/tool` (language: Urdu), one line per check. You checked the site's terms first and found that automated use in the browser is allowed. Compact outputs are in `.work/r4/rekhta_compact.txt` (git-ignored). Scored by hand at the same metre-family level as above.

Rekhta shows one answer per line: either "in Bahr" with a single metre name, the feet and the weights, or "no common bahr found" with the weights and no suggestion. It never shows alternatives, nearest metres or a fix.

| Group | Rekhta Taqti | Aruuz-Nigar (above) |
|---|---|---|
| Clean (15) | **15** correct | 14 |
| Tricky (10) | 7 correct (2 of them under another name, see 4). Both Mir lines in Hindi metre missed, and T03 (جذبۂ بے اختیارِ شوق) missed | 7 |
| Noisy (5) | 3 correct. Joined ہےکس fails. Arabic ي/ه: **no response at all**, the page doesn't change | 3 |
| Broken (15) | **10 accepted** as "in Bahr": 4 in the same metre, 6 in another or an unnamed one. 5 rejected, with no hint | 7 accepted, 6 nearest-correct (tied) |
| Non-verse (5) | **4 accepted** as verse: both prose lines, the mixed Urdu/English line and the digits line. Only the punctuation-only input is rejected | 2 accepted |

### What it teaches Zihaf

1. **A good lexicon wins on clean text.** All 15 clean lines pass, including چاہیے (which Aruuz-Nigar misses). This again puts the lexicon and the reading of each word at the centre of accuracy.
2. **It assembles metres from feet, so it accepts almost anything.** Three broken lines (B10, B11, B15) and the digits line pass "in Bahr" with *unnamed* patterns such as فاعلاتن ×3 + فِع or فِعْلن ×6 + فِع. Rekhta seems to parse any sequence of standard feet, not only a closed list of metres. A truncated line of a common metre is then always "in a bahr". → Zihaf's **closed, named catalogue** is the right default. Free sequences of feet belong only in a separate, explicit mode (azad nazm), never in a "fits" verdict.
3. **Runs of long syllables become a sink.** Both prose lines scan as all-long strings and are accepted as بحرِ ہندی / متقارب مضاعف. → A metre that accepts runs of longs (the Hindi and fa'lun families) is weak evidence on its own. Accepting it should require stronger signals: a poem context, a margin over prose-like readings, and the Hindi pair rule (09 §2).
4. **The same weights get different names.** T02 and T07 come back as مقتضب مثمن مطوی مقطوع, not ہزج مثمن اشتر. Both are `21212222121222`. Two catalogues, one pattern, two names. → This is the UPMVM point (09 §6) seen in practice. A family is identified by its weight pattern, and **all its catalogue names** should be shown, with the more common one first.
5. **Rare metres absorb broken lines again.** B03 is accepted as طویل مثمن سالم (an Arabic metre hardly used in Urdu) after a strange split of امید. B09, a reordering, is accepted as رمل مثمن سالم. → The same lesson as Aruuz-Nigar (lesson 4): a metre prior is essential.
6. **Guessing for unknown words shows.** Tokens it doesn't know are transliterated and weighed by guess: `ks` for the joined ہےکس, `zyir` for زیِر, `uu.n` for اونچا (B10, weighed wrongly). Latin words and digits are dropped silently. → Unknown and non-Urdu tokens must produce a diagnostic, as in Aruuz-Nigar lesson 6, never a silent guess or a silent drop.
7. **Spelling variants are read freely.** ایک is read as اک (B04) and جہان as جہاں (B06), so both lines pass. That matches Pritchett [2.4], so my "broken" labels on these two were wrong (Aruuz-Nigar lesson 8). It also reads ایسی with word-grafting in C02. → Variant readings and grafting are right to allow, but each needs a **cost** so they don't win for free (09 §2: grafting happens "less than half the time").
8. **Hindi metre isn't supported in practice.** Both Mir lines fail, yet prose passes as Hindi metre (point 3). That is the worst combination. → Our Hindi automaton needs its own positive *and* negative tests.
9. **A binary, upbeat verdict misleads.** "Great! Your poetry is in Bahr" is shown for 10 of 15 broken lines and 4 of 5 non-verse inputs. → Graded verdicts (04 §2.5) and a confidence statement (04 §3.1) are needed, not only nicer wording.

### Both tools together

- Broken lines accepted: Rekhta 10 of 15, Aruuz-Nigar 7 of 15. **Neither tool is a usable islah baseline.** What they accept is a measure of over-acceptance, and Zihaf must beat it with the metre prior and poem context.
- Lines both tools reject: B01, B08, B12, B14. These are the only "broken" lines we can trust as broken without a person checking. That supports Aruuz-Nigar lesson 8: keep a synthetic break only if every engine rejects it, and have a person check a sample.
- Lines both accept in another metre: B03 (both) and B11 (Rekhta unnamed, Aruuz-Nigar another metre). These are good regression tests for the metre prior.
