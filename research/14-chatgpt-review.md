# Research phase 12: review of a ChatGPT design discussion

Status: 2026-12-05. You held a long discussion with ChatGPT (export of 2026-12-05, about 3,800 lines, not committed). It had five parts:
1. a plain-language explanation of our R7 summary;
2. an Urdu primer on aruz;
3. the engine algorithm explained in Urdu;
4. a "redesign" discussion;
5. what kinds of paper could come out of the project.

This note keeps what's useful and says why the rest isn't adopted. Under D1 the discussion is input to think with, not evidence. Every claim below was checked against our own notes or docs.

## 1. The main finding: the "redesign" is mostly our current design

ChatGPT only saw the short R7 summary, not chapter 6. It took "lattice + DFA" to mean "list every reading, then test each against each metre's DFA", and then proposed fixes for that. Chapter 6 already has most of those fixes:

| ChatGPT proposes | Already in the docs |
|---|---|
| Packed weighted DAG instead of listing complete readings (the 3^15 example) | The lattice *is* a DAG: vertices are word boundaries with a carry state, edges are readings (ch. 6 Model). No combination is ever listed |
| Product-state decoder: pronunciation graph × metre recogniser, drop dead paths early | The bit-parallel matcher (ADR-007): each lattice state holds the set of patterns still alive; empty sets are skipped; OR-merge is exact. Glushkov automata for Hindi metre |
| Exact search as reference, no beam for correctness | Exact matcher. The only beam is G2P for unknown words (top 5 readings), which is a separate thing |
| Provenance on every edge; explanations from structured evidence | Rule IDs on every edge (QR-02); explanations from rule-ID templates (FR-ISL-03) |
| Licence as an explicit rule with preconditions, not buried in the automaton | Rule families R-CRW, R-WGT… in `docs/prosody/rules.md`; licences are lattice edges, metres stay plain patterns |
| Poem-level shared metre hypothesis | Stage 8: dominant metre, margin, diagnosis against it |
| Instrument the decoder (states, edges, rejections) | Work counters, gated in CI |
| Incremental re-analysis on edit | Per-line cache |
| Hybrid: symbolic core, statistics only for ranking | ADR-008: costs learned by EM, compiled to integer tables (D1) |
| Show alternatives, honest ties | E15, U2 (12) |

**Your four choices in that chat line up with what we have.** *Balanced, hybrid, alternatives, research-grade v1* map to: work budgets and speed targets; ADR-008; E15/U2; and the evaluation harness (§2). No architecture change follows from them.

**Not adopted:**
- **Prototyping a WFST library alongside a custom DAG.** ADR-007 already chose a bit-parallel matcher with reasons: no runtime dependencies, browser size, one pass over ~300 patterns. WFST toolkits are heavy and not built for the browser. No new evidence reopens it.
- **"Lattice + DFA can't be the novelty" as a design problem.** Right for papers (§4), irrelevant for the engine. We aren't trying to be new, we're trying to be right.

## 2. What we take

| # | Idea | Why | Where it goes |
|---|---|---|---|
| G1 | **No reading exists just because it makes the metre fit.** A reading enters the lattice only from the lexicon, G2P or a licensed rule. Costs rank readings; a low metre cost never makes an unlicensed reading valid. | Already true by construction, but worth stating as a principle and a test: no rule may be conditioned on the target metre | ch. 6 Model (one sentence); a property test |
| G2 | **An error taxonomy with a metric per layer:** syllable-weight accuracy, full-line taqti match, metre precision and recall by family, **false acceptance**, top-k recall (is the right reading among those shown), and explanation correctness. | Our metrics (R-e…R-g) cover metre and over-acceptance only. A tool can name the metre right while showing a wrong taqti, which is worse for a learner | QR list, R-e…R-g (12 §6) |
| G3 | **A gold annotation format independent of the engine:** per word (weights, alternatives), per line (taqti, metre, licences), per poem (metre, irregular lines), and disagreements. | If the engine changes, the gold data must not. Our `data/r4-testset.json` is line-level only | data design (ch. 7), DA6 |
| G4 | **Build the evaluation harness before the clever parts.** Baseline engine first, then each improvement as an ablation: priors on/off, poem context on/off, learned vs. flat costs. | This is how we'll know E3–E12 help. It matches "smallest engine first, then measure" | work breakdown (ch. 15), first milestone |
| G5 | **Don't show a ranking score or the Stage 8 margin as a probability** until it's calibrated on held-out expert data. Show "clear", "close" or "not sure" instead. | A margin of 0.9 is not "90% sure". Fits the honest-confidence principle (10 §4) | result schema, U2 |
| G6 | **Split by poem or poet when learning and testing.** | Already R-g for ranking data, and G2P splits by lemma. Extend it to licence costs: learn on Ghalib, test on another poet | E11, R-g |
| G7 | **Letters per syllable.** Each syllable of a reading keeps the span of letters it came from. | The taqti grid shows each syllable's letters (U3; arooz.org and urdubahr both do). Check that the reading format can carry spans, or derive them at scan time | ch. 7 reading format **[verify]** |

## 3. What we don't take

| Idea | Why not |
|---|---|
| A **cost vector with Pareto ranking** instead of one total cost | Pareto gives a partial order: several "best" readings with no rule to pick one, which breaks deterministic output and the tie-break chain. Keep one learned total cost (ADR-008). The explanation can still show the parts (lexicon, licence, metre prior) |
| **Learning-to-rank** (boosted trees, neural rankers) from expert comparisons | No expert comparisons exist, and ADR-008's log-linear costs already are a ranker. Revisit only if a rated set (C5) grows large |
| An **LLM** for explanations, islah suggestions or annotation help | D1 and C-08. Explanations come from rule templates. ChatGPT itself labelled this optional and outside the core |
| **Phonemes as a stored layer** in v1 | Taqti needs weights; the rime key for qafiya (07 §3) needs vowel quality later (D2). Leave room in the format; don't fill it in v1 |
| **Two independent annotators with adjudication** as a v1 requirement | Right for a published benchmark (§4), out of reach now: we have no ustad yet (OQ-03). It's a paper requirement, not an engine one |
| **"Intentional metre change"** inside a ghazal | A ghazal keeps one metre by definition. For a nazm whose sections differ, the form selector (10 §4 point 1) can allow sections later |
| The **880 forced Ghalib lines as a paper benchmark** | Only half right. Note 06 calls them "gold by construction": under the poem's metre, only one reading fits. But the metre and the readings both come from **Aruuz-Nigar's** lexicon and rules (R5). So they're gold *relative to that tool*. Good for learning costs and as a regression check for us. As a benchmark that compares tools, it's circular: Aruuz-Nigar scores 100% on it by construction. A paper needs an independent gold set (P2) |

**Other points to correct:**
- *UPMVM "290 metres, 94% accuracy":* 290 is its catalogue. The 94% is measured on **9 common metres** over 500 verses, and it is level with Aruuz (09 §6). It says little about rare metres or broken lines.
- *New citation:* "Compact Transformer Models for Classical Urdu Poetry" (2025): metre classification on 250 verses, F1 0.78 **[verify]**. Neural, small, below the rule-based tools. Nothing for us under D1. It can go in the related work of a paper.

## 4. Papers

You now want to write papers. That replaces D3 ("paper planning is parked"). Papers come out of the build. They never set the engine's scope: D1–D7 hold.

ChatGPT's main advice holds. Two of its claims are what reviewers will look for:
- combining known parts is engineering;
- measurements are what make a paper.

UPMVM (2025) already publishes "rule-based DFAs for Urdu metre". A paper can't claim that.

Candidate papers, in the order they become possible:

| # | Paper | Needs | Can start |
|---|---|---|---|
| P1 | **Over-acceptance in Urdu scansion.** How often prose, broken lines and random word strings "fit some metre", for catalogues of 37, 152 and ~300 metres, with a simple chance-fit model. Plus how the four tools behave (R4: arooz.org 3/15 broken lines accepted, Rekhta 10/15). | The catalogue, a baseline matcher, a prose corpus we may use. **No expert needed**, since prose is plainly not verse | as soon as the baseline engine runs |
| P2 | **A benchmark for Urdu scansion:** an annotated set (word, line and poem levels, G3), the error taxonomy (G2), baselines including the web tools. | An expert to annotate, ideally two; Pritchett's permission for her exercise key (OQ-08); public-domain texts | after an ustad joins |
| P3 | **Poem-context islah:** diagnosing a broken line against the poem's metre vs. a single line; prosodic vs. unit edit costs; with and without the metre prior. | A working islah, synthetic errors, real learner lines rated by an expert (C5) | after islah works |
| P4 | **System demo:** the browser engine, alternatives, explanations, offline. | A working v1 | after v1 |

**My recommendation:** P1 first. It is small, new as far as we found, needs no ustad, and its result feeds straight into E9 (metre prior). P2 is the most valuable, but it waits on an expert. P1 and P2 can be one paper if the ustad arrives in time.

**A white paper** is basically the docs book written for poets and teachers. Not a separate effort now. A short project page can come from chapter 1 later.

**Venues** (CL resource and low-resource workshops such as LREC, WILDRE, LaTeCH-CLfL, or ACL's resource and demo tracks): check calls and deadlines when a draft exists **[verify]**.

**What papers require from the build (cheap, so do it from day 1):** version every test set and catalogue, keep the evaluation scripts in the repo, log each ablation's numbers with the commit that made them. G3 and G4 already cover most of this.

## 5. The order of work

You said: finish the docs, then start building. That matches ChatGPT's advice and ours (12 §1):
1. close the research branch (this note is its last input, unless the ustad or Pritchett answer first);
2. apply 12 and this note's G1–G7 to `docs/` on a new branch, then freeze the docs;
3. build the baseline engine and the evaluation harness together (G4);
4. measure on the R4 test set and the Ghalib lines, then add improvements one ablation at a time;
5. write P1 from step 4's numbers.
