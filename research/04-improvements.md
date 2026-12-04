# Research phase 3: what to improve in the engine

Status: brainstorm, 2026-12-04. Refined by [06](06-r4-r5-hands-on.md) (measurements) [07](07-qafiya-and-deterministic-methods.md) (rhyme, typo detection, repair, cost learning), [08](08-licences.md) (licences) and [09](09-primary-sources.md) (primary sources). Goal: turn what we learned from prior work into changes to Zihaf's design. No paper planning yet. Each idea names the part of the architecture document (chapter 6) it touches, and the evidence behind it. Nothing here is decided. Ideas go to the architecture review as candidates.

## 0. Where we stand

**Urdu vs. other languages.** Mostly true that Urdu lags, with one correction: Urdu is not *empty*. It has working rule-based tools (Aruuz, Rekhta Taqti, Aruuz-Nigar, arooz.org) and one rule-based paper (UPMVM). Three things are missing for Urdu but exist elsewhere:

| | Urdu | Best elsewhere |
|---|---|---|
| Reading ranking learned from data | none | Ottoman: lattice HMM trained with EM (Tiryaki 2026) |
| Open, labelled data | none (250 verses) | Arabic MetRec 55k verses; Persian Ganjoor 693k verses; Kurdish VejinBooks |
| Published measurement of accuracy | one number (UPMVM 94%, closed data) | Ottoman: full-line, syllable F1, flaw F1, ablations, noise robustness |

**Our design already has much of this.** Chapter 6 already plans:
- a lattice;
- one bit-parallel pass over all metres;
- licence costs learned by EM (Stage 6);
- islah with Wu–Manber error layers (Stage 7);
- poem-level metre choice (Stage 8);
- repairs from a weight index.

So the research mostly *confirms* the design. The ideas below are where it showed gaps.

## 1. Ranking: the biggest lever

**1.1 Learn reading priors, not only licence costs.** Stage 3 lists every homograph of a word with no preference; only licences carry costs. In Tiryaki's ablation, flat candidate probabilities drop full-line accuracy from 77.6 to 28.4. That is the largest single loss in his table, bigger than removing EM (59.4). Proposal: the same EM loop also learns a cost for each homograph reading and each guessed reading (Stage 3, Unknown words, Stage 6). The lexicon then stores a prior per reading.

**1.2 Condition licence costs on context.** One cost per licence is too coarse. Tiryaki gives each flaw a separate rate per word class (native vs. Arabic/Persian), and the class split mattered. Candidate conditions for Urdu:
- the word's origin (Hindi/Prakrit vs. Arabic/Persian), since our primer already says shortening a final vowel depends on origin;
- the position (line end, caesura, mid-line);
- the word type (function word like ہے, کی, میرے vs. content word).

Keep the number of conditions small so the costs stay reviewable.

**1.3 Get origin labels from Platts.** Platts (1884, public domain) tags nearly every headword with its origin (A., P., S., H.). That gives us 1.2 without hand labelling. Licence of the DDSA digitisation **[verify]**.

**1.4 Train without labelled data (self-training).** Stage 6 starts EM from Ghalib labelled via Pritchett, which is copyrighted and small. Alternative: scan raw ghazals. Where the poem-level metre wins by a wide margin (Stage 8 already computes this margin), take it as a pseudo-label for every line of the poem. Then run EM on those lines. That needs only text, not metre labels, so any public-domain diwan works. The risk is confirmation bias (the engine teaching itself its own mistakes). Mitigations: a high margin threshold, and checking learned costs against a small hand-checked set.

## 2. Islah

**2.1 Tell a typo from a metre error.** Pasted and OCR text is noisy. A line can fail because a word is misspelled, not because the poet broke the metre. Tiryaki adds a "corrupted input" warning. Ours could be more specific: if an unknown word is one edit away from a lexicon word that makes the line fit, report "probably a typo of X" instead of a metre diagnosis. This touches Stage 7 and the explanations.

**2.2 Make localisation honest about ambiguity.** Often a line can be fixed at either of two words. Instead of one "broken word", report the set of minimal fixes and their loci. The edit DP in Stage 7 already finds alternatives. This only changes what we output and how we rank it.

**2.3 Repairs beyond one-word swaps.** Today a repair is a one-word weight-index lookup, ranked by frequency. Ustads commonly fix lines in ways that index can't produce:
- *reorder words* (same words, new order);
- *swap a word for a synonym* with the right weight;
- *change a function word* (کا/کی/کے, ہے/تھا);
- *add or drop a short word*.

All of these can be searched deterministically over the lattice and lexicon: reorder the words and rescan, swap in function words from a closed list, add or drop a short word. The weight index covers synonym swaps only if we can tell what a synonym is, so it needs an Urdu synonym list or WordNet (CLE has one **[verify]**). No LLM proposer (decision D1).

**2.4 Rank repairs by fluency, not only frequency.** A word n-gram model over a public-domain corpus scores whether the repaired line reads like Urdu. It can be small, and it could also serve 1.1.

**2.5 Graded verdicts.** Kurt & Kara separate *anomalies* (accepted variants, not reported) from *flaws* (reported); see 09 §4. Today our output is close to fits/doesn't fit. Classical critics also accept lines with a tolerated flaw (e.g. a disliked shortening). Proposal: three outcomes per line, driven by the learned costs: a high-cost licence is a "flaw", not an error. This touches Stages 6 and 7 and the result schema.

## 3. Confidence and ambiguity

- **3.1 Report the margin and the number of viable readings** per line. This is PROSODIC's "metrical uncertainty", and Stage 8 already has a margin at poem level. It helps users and is free from the matcher.
- **3.2 Separate "fits no metre" from "fits a metre we don't know".** Tiryaki cannot say a poem fits none of his metres. We must say it, and log it, because it shows gaps in the catalogue (e.g. missing rubai metres, OQ-04).

## 4. Measuring, so we can improve

This section is about tooling for our own development, not about claims.

- **4.1 Synthetic islah tests.** Take lines that scan, and break one thing on purpose: swap a word for one of a different weight, drop or add a word, insert a typo. We then know the true locus and the original. That gives thousands of islah test cases with no annotator. Its limit: real mistakes by learners differ from synthetic ones, so we still need a small set of real broken lines.
- **4.2 Split by poet.** Tiryaki splits train/dev/test by poet, so the test measures generalisation to unseen styles. Use this for ranking evaluation. The G2P split by lemma stays.
- **4.3 Noise test set.** Copies of the test lines with realistic web and OCR noise (wrong ي/ی, joiners, missing marks). Measures how robust normalisation is (Stages 1–2).
- **4.4 Three-way differential testing.** Zihaf vs. Aruuz 2015 (oracle) vs. Aruuz-Nigar, used only as a black box because of its GPL-3.0 licence. When all three disagree, the line goes to triage. That finds bugs in all three, including in legacy rules we port.
- **4.5 Gold data without LLMs.** Tiryaki labelled his gold scansions with three LLMs, then audited a sample by hand. We don't (D1). Gold comes from three sources:
  - lines where every reading is forced (only one path fits the poem's metre), which are gold by construction;
  - the synthetic cases in 4.1;
  - an expert, for the cases that are actually ambiguous.

## 5. Data to look at

| Resource | For | Status |
|---|---|---|
| Platts dictionary (DDSA) | origin labels (1.3), vowelled forms for unknown words | public-domain text; site terms **[verify]** |
| Public-domain diwans (Mir, Ghalib, Dagh, Iqbal…) as plain text | self-training (1.4), n-gram model (2.4) | source and licence per text **[verify]** |
| `nafisehNik/ganjoor-ipa-scansion` | Persian metres and words shared with Urdu; check our catalogue covers shared metres | CC-BY-4.0, checked |
| `humair025/urdu-g2p-dictionary` (478k) | coverage and test data for unknown words | licence "other", **read it** |
| CLE / CRULP lexicons, Urdu WordNet | vowelled forms, synonyms (2.3) | access terms **[verify]** |
| Tiryaki's code (MIT) | reference for EM over lattice, two-stage training, restorer | can read and borrow ideas freely |

## 6. On "islah evaluated against expert corrections"

You're right that it's a weak claim. The argument:

1. **Islah has many right answers.** A broken line can usually be fixed in several valid ways: different words, a different order, a different locus. An ustad's correction is *one* sample from that set, chosen for meaning and taste.
2. **So agreement with the ustad is a noisy target.** If the engine suggests a different but valid fix, the "match the expert" score counts it as wrong. A low score would not mean bad islah, and a high score would mostly reward imitating one ustad's taste.
3. **"Evaluated" describes the study, not the system.** Anyone can evaluate something. A claim should say what the system *can do* that others can't.
4. **The parts that *are* well defined can be measured without matching an ustad:**
   - Is the line broken? (detection)
   - Which metre was intended? (with poem context, nearly unique)
   - Where is the break? (localisation; may have several valid answers, see 2.2)
   - Does each suggestion scan? (checked automatically; true by construction, since we rescan)
   - Does it keep the meaning and grammar? (rated by people, not compared to one reference)

Where expert input still matters: deciding whether a localisation or a suggestion is *acceptable*. That is rating, not matching. We need it to tune islah, not as a selling point.

## 7. Decisions

Decisions are logged in [README.md](README.md#decisions) (D1: no LLMs in the engine; D2: radif and qafiya are in project scope).

## 8. Open questions

1. Origin-conditioned costs (1.2/1.3): does an ustad agree that licence acceptability really depends on word origin in Urdu? The primer implies it, and Pritchett & Khaliq [2.2] support it (09 §2).
2. Graded verdicts (2.5): is "tolerated flaw" a category Urdu users would expect, or does it confuse them?
