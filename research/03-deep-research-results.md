# Research phase 2: deep-research results, checked

Status: 2026-12-04. Input: Gemini deep research ([sources/gemini-deep-research-2026-12-04.md](sources/gemini-deep-research-2026-12-04.md), kept verbatim). I checked the claims that change our plans at their source. Everything else is Gemini's word and marked **[unchecked]**.

## 1. What changed since phase 1

| Finding | Checked how | Why it matters |
|---|---|---|
| **Aruuz-Nigar** (Tarique Sani): a Python port of Aruuz with `islah.py`, `explanation_builder.py`, `meter_distance.py`, `radeefkafiya.py`, Flask UI and a **FastMCP server** | GitHub API: created 2025-12-12, last push 2026-10-28, **GPL-3.0**, 2 stars | A second rebuild of the same engine exists, with islah, explanations and MCP. "First explainable islah tool" is no longer ours to claim. "First *evaluated* islah" still is. |
| Licence clash with Aruuz-Nigar | Upstream Aruuz shows GPL-2.0 on GitHub; Zihaf is GPL-2.0-only (NOTICE) | **We cannot copy code from a GPL-3.0 project into a GPL-2.0-only one.** Running it as a black-box oracle is fine. Whether its relicensing was allowed depends on whether Aruuz is "2.0 or later": their problem, but worth a note in ADR-014. |
| **Tiryaki 2026** (arXiv 2611.12691, JHU): full details read | Fetched abstract and HTML; code at `MehmetETiryaki/aruz-paper` (MIT) | Closer to our design than phase 1 thought. Details in §2. |
| `humair025/urdu-g2p-dictionary` (478k word→IPA) | HF API: licence **"other"**, created 2026-01 | Licence must be read before any use. |
| `nafisehNik/ganjoor-ipa-scansion` (Persian, IPA + aruz) | HF API: **CC-BY-4.0**, 100k–1M rows | Clean, open data for Persian aruz: good for transfer and comparison. |
| arooz.org: web taqti with ghazal mode, red-highlighted words, qafiya/radif check | **[unchecked]** | Another islah-like UI to compare against. |
| Kurt & Kara 2012 (Ottoman): flaw tagging, `flawReduction` minimises flaws globally | Tiryaki uses it as his rule baseline | Prior art for "anomaly vs. flaw" in diagnosis. Cite it. |
| Chandojñānam emits insertion/deletion/replacement fixes from Levenshtein over L/G strings; 98.2% recovery on OCR-corrupted verse | Paper seen in phase 1 | Closest published repair method. It is evaluated on OCR noise, **not** on poets' mistakes. |
| CRULP 80k vowelled lexicon; Ali & Hussain letter-trigram diacritizer, 95.37%; PronouncUR (LSTM G2P, LREC 2018); CRULP letter-to-sound rules (W04-1613) | **[unchecked]** | Candidate sources and baselines for ADR-009. |
| Abbas & Asif 2020 (Sādhanā): Punjabi ghazal, 37 metres, FSA over a "Cartesian product" of line variants | **[unchecked]** for details | Documents the combinatorial blow-up that ADR-007 avoids. A good citation for motivation. |
| METRICALARGS (arXiv 2510.08188): taxonomy for studying metrical poetry with LLMs | **[unchecked]** | Frame for the LLM-evaluation paper. |

**Gemini errors / noise:** one cited source is an unrelated shayari blog; the "818 citations" for joint-sequence models is not a meaningful claim; venues and authors of some Arabic items are guesses. Treat its tables as leads, not citations.

## 2. Tiryaki 2026 in detail (our closest prior work)

- **Pipeline.** A *restorer* proposes up to 5 scholarly spellings per word: training lexicon (weight 0.5) mixed with a joint letter 5-gram model, Witten-Bell smoothing, beam 20. It finds the gold spelling for 93.5% of 113k dev words. Then a *syllable lattice* with 10 arc labels (open/closed/medd/overlong/unlinked consonant × Turkish vs. Arabic-Persian word class). Then a *profile HMM per metre* (long/short/free/insert/skip states).
- **Flaws are rare emissions**: imâle, zihaf, medd, missing medd, unlinked consonant, each with a rate per word class. **This is the same idea as our learned licence costs (ADR-008)**, in probabilistic form.
- **Training.** EM, supervised only by the printed metre of each poem, in two stages because joint training collapsed. Ablation: no EM drops 77.6 → 59.4. A flat fewest-flaw rule over the lattice gets 33.4.
- **Data.** 14 metres (17 templates), about 52k lines from 13 editions, split by poet. Gold scansion covers only **500 test lines, annotated by an LLM ensemble** (Claude Opus 5.5, ChatGPT 6, Gemini 3.1 Pro). The author audited 200 and accepted 95.5%.
- **Results, full-line accuracy:** HMM 77.6, Claude Opus 5.5 few-shot 63.6, BiLSTM 55.0, DeepSeek V4.1 Flash 40.0, rules (Kurt & Kara) 26.8. Metre per poem: 99.9 for both the HMM and Opus. *(Table rows come from a summary of the paper's second half; only the abstract numbers were read verbatim.)*
- **Weak points we can beat:**
  1. 14 metres vs. our ~300.
  2. Gold labels made by LLMs, one of which is also a baseline. That is circular.
  3. No answer when a poem fits no metre, and **no repair**.
  4. Python, not built for the browser.
  5. Poem-level only, with a single line ambiguous.

**What we should borrow:**
- The restorer design validates ADR-009 (joint n-gram + lexicon). Their numbers give us a target.
- EM over the lattice as the way to learn ADR-008 costs. Integer costs = rounded −log rates.
- Their ablation table as a template for ours.
- Their robustness benchmark (web copy, OCR noise) and the warning detector for corrupted input.
- Release the code with annotations but without copyrighted text, re-joined at build time. This solves our Rekhta/Pritchett licensing problem.

## 3. Novelty, revised

| Claim | Phase 1 | Now | Notes |
|---|---|---|---|
| (a) Islah with explanation | strongest | **strong, narrower** | Tools exist (Aruuz, Aruuz-Nigar, arooz.org, Rekhta). Nobody has *formalised* it or *evaluated* it against expert corrections, in any aruz language. Also new: repair suggestions ranked by the learned costs. |
| (b) Bit-parallel all-metres matching over a lattice | medium | **novel, but an engineering contribution** | No prior bit-parallel metre matcher found. The scaling argument matters: 300 metres vs. Tiryaki's 14. Belongs in a systems section, not the headline. |
| (c) Licence costs learned from metre-only labels | medium | **weak** | Tiryaki does this with EM. What stays ours: Urdu, interpretable integer costs reviewed by an expert, a zero-cost parity profile. Must cite him prominently. |
| (d) Open Urdu benchmark with syllable gold | strong | **strong** | Still nothing open. Expert-annotated gold (not LLM-made) answers Tiryaki's main weakness. |
| (e) LLM evaluation on Urdu taqti | strong | **strong** | Nothing for Urdu. Tiryaki gives the Ottoman prior: Opus 5.5 is near-perfect on metre ID but 63.6% full-line. |
| (f) Differential testing against a legacy engine | — | **novel, but minor** | Now possible against two oracles: Aruuz 2015 and Aruuz-Nigar. |

## 4. Paper ideas (parked)

*Parked 2026-12-04: the research phase is for improving the system, not for planning papers. See [04-improvements.md](04-improvements.md). Kept only as a record.*

**Paper 1 (no engine code needed): "How well can machines scan Urdu?"**
- An open, expert-annotated Urdu taqti benchmark:
  - metre label per line;
  - syllable weights and licences for a gold subset;
  - real broken lines with ustad corrections, for islah.
- Evaluate: Aruuz (2015 oracle), Aruuz-Nigar, Rekhta Taqti (black box), UPMVM (ask the authors), frontier LLMs.
- Metrics: metre ID, full-line, syllable F1, and Tiryaki's metrics so the two papers can be compared directly.
- Venue: LREC-COLING or ACL/EMNLP Findings. LaTeCH-CLfL as fallback.

**Paper 2 (after the engine): "Explainable islah for Urdu".**
- Lattice + bit-parallel matcher over ~300 metres.
- Licence costs learned by EM, reported as integers.
- Nearest-metre diagnosis and ranked repairs, evaluated against the ustad corrections from paper 1.
- Ablations in Tiryaki's style.

## 5. What this means for the architecture review

- **ADR-008:** name EM over the reading lattice as the training method and cite Tiryaki. Consider separate rates for Hindi-origin vs. Arabic-Persian words (his word-class split helped).
- **ADR-009:** the restorer design validates ours. Add the 93.5% figure as a reference point and evaluate on held-out *poets*, not random words.
- **ADR-013:** Aruuz-Nigar already ships an MCP server. That is no reason to drop ours, but don't call it a differentiator.
- **ADR-014:** record that GPL-3.0 code (Aruuz-Nigar) cannot be imported, and check whether upstream Aruuz says "or later".
- **ADR-010:** add Aruuz-Nigar as a second oracle (black box only).
- **New requirement candidates:**
  - poem-level metre decision (ghazal mode), because a single line is often ambiguous;
  - a corrupted-input warning;
  - "fits no metre" as an explicit result.

## 6. Open items

1. Read the licence of `humair025/urdu-g2p-dictionary`. Find out where CRULP/CLE lexicons can be obtained.
2. Read the second half of Tiryaki verbatim (results table, error analysis), and his released prompt.
3. Run Aruuz-Nigar locally against a sample, to see how good its islah is.
4. Find an expert (ustad) and settle the annotation guide for the benchmark. This is the bottleneck for both papers.
5. Check 2027 deadlines: LREC-COLING, ACL, EMNLP, LaTeCH-CLfL, WILDRE.

## Sources (checked in this phase)

- Aruuz-Nigar: <https://github.com/tariquesani/aruuz-nigar>
- Aruuz upstream: <https://github.com/sayedzeeshan/Aruuz>
- Tiryaki 2026: <https://arxiv.org/abs/2611.12691>, <https://arxiv.org/html/2611.12691v1>, code <https://github.com/MehmetETiryaki/aruz-paper>
- Urdu G2P dictionary: <https://huggingface.co/datasets/humair025/urdu-g2p-dictionary>
- Ganjoor IPA scansion: <https://huggingface.co/datasets/nafisehNik/ganjoor-ipa-scansion>
- Everything else: see the Gemini report's source list, and `01-landscape.md`.
