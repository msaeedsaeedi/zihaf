# Research phase 1: prior work, novelty, material

Status: first pass, 2026-12-04. **Partly superseded by [03-deep-research-results.md](03-deep-research-results.md)**: the novelty ranking and paper plan there replace §3 and §5 here. Built from web searches, not from reading every paper in full. Items marked **[verify]** need a check before we cite them.

## 1. What exists: Urdu

| Work | Kind | Method | Notes for us |
|---|---|---|---|
| **Aruuz** (Asghar, 2014–15) | Software, open (GPL-2.0) | Rule-based, lexicon + per-metre reading trees | Our base. No paper found; it seems the method was never published. |
| **UPMVM** (Zaman et al., IJIMAI, 2025/26) | Paper | 16-step rule pipeline, one DFA per metre, ~94% avg accuracy on 3 datasets | The only peer-reviewed Urdu metre paper found. Meter only: no diagnosis, no repair, no learned weights. Datasets on IEEE DataPort, paywalled. Main baseline to beat and cite. |
| **Rekhta Taqti** (Rekhta Labs) | Product, closed | Not published; ~300 bahr subcategories, Urdu and Devanagari input | Best-known tool. A black box we can compare against in an evaluation, but can't build on. |
| **Compact Transformer Models for Classical Urdu Poetry** (Corporum, 2025) | Paper | Small transformers; meter F1 0.78 | 250-verse labelled corpus, said to be permissively licensed **[verify]**. |
| **UPON** (ACM TALLIP, 2025) | Paper | LSTM/GRU generation | ~20k couplets from Rekhta, all in one metre (khafif). Could serve as positive examples of one metre. |
| `vishaalkk/urdu-bahr`, `Behr`, Turiyanahat taqti | Hobby tools | Rule-based, mostly Roman Urdu | Shows demand. Turiyanahat checks that every sher in a ghazal shares one bahr: a feature worth copying. |
| Punjabi Arud meter detector (c. 2020) | Paper | Syllabify, then regex/FSA over 37 metres | Neighbouring language, same family of methods. |
| Pritchett & Khaliq, *Urdu Meter: A Practical Handbook* | Reference | — | The rule source most tools cite. Our domain primer should cite it too. |

**Gap:** no published Urdu system does any of the following:
1. Rank readings with costs learned from data.
2. Diagnose and repair a broken line (islah).
3. Report accuracy per word or per syllable instead of per verse.
4. Release an open, meter-labelled benchmark of real size.

## 2. What exists: neighbouring traditions

- **Arabic.** Most of the ML work is here: RNNs (Yousef 2019), BiLSTM/GRU comparisons (Mutawa & Alrumaih 2025), and the Al-Shaibani/Alyafeai benchmark and **Ashaar** (meter, theme, era; on HF as `arbml/Ashaar_dataset`). Also meter classification from recitation audio (arXiv 2504.12172) and **Shaer**, meter-subform-controlled generation (arXiv 2610.09756). On repair, there is only a 2025 rhythm-aware phrase-insertion paper (ByT5) and an old USPTO patent (8219386) that suggests replacement words. **No open repair system.**
- **Ottoman Turkish.** *A Lattice-Based HMM Approach to Aruz Scansion of Ottoman Poetry* (arXiv 2611.12691, Nov 2026) is **the closest work to ours.** It runs profile-HMM metre templates over a lattice of word readings, uses forward scoring and Viterbi scansion, and trains only from each poem's printed metre, with separate rates for Turkish and Arabic/Persian words. That is our ADR-007 + ADR-008 idea in probabilistic form. We must read it in full, cite it, and state how we differ. Also Kurt & Kara (2012), rule-based Divan meter detection.
- **Persian.** Thin. Hamidi et al. 2009 (from audio), two Iranian theses, stylometry work that uses aruz as a feature. Ganjoor is the obvious corpus.
- **Kurdish (Sorani).** Rule-based, ~97% precision (arXiv 2102.12109).
- **Sanskrit.** *Chandojñānam* (IIT Kanpur) does fuzzy matching when a line fits no metre: the nearest thing to islah outside Arabic. `sanskrit-coders/chandas`, MIT (Melnad/Goyal/Scharf). Constrained-decoding generation with 99.86% metrical accuracy (arXiv 2506.00815).
- **Greek.** Finite-state scansion of hexameter (arXiv 2101.11437).
- **English.** PROSODIC (Heuser, Falk, Anttila): OT-style weighted constraints, plus *metrical tension* and *metrical uncertainty* metrics. These metrics carry straight over to "how strained is this line" in islah.
- **LLMs and meter.** Benchmarks exist for English poetic form (EMNLP-F 2024), Russian stress and meter (2502.20931), Portuguese scansion with 24 models (ICCC 2026), and Telugu (2025). **None for Urdu.**

## 3. Where Zihaf could be novel

Ranked by how strong and how cheap the contribution would be:

1. **Islah: explainable diagnosis and repair of metre errors.** No open system does this for any aruz language. Nearest metre, the word that breaks it, why, and what would fit, measured against expert corrections. *Strongest claim.*
2. **An open Urdu scansion benchmark.** Meter-labelled lines, plus gold syllable weights for a subset, reviewed by an expert. The current state is 250 verses or paywalled data. Benchmarks get cited for years.
3. **LLMs vs. a rule engine on Urdu taqti.** Frontier models scored on the benchmark: metre ID, weights, islah. Precedents exist (Portuguese, Telugu), Urdu has none, and the result is easy to communicate. A good first paper.
4. **Bit-parallel multi-metre matching over a reading lattice** (ADR-007). We test all ~300 metres in one pass. This needs a careful comparison with the Ottoman lattice-HMM and with DFA-per-metre (UPMVM). The novelty is the algorithm and its complexity bound, and it runs in the browser.
5. **Licence costs learned from verse labelled only by metre** (ADR-008). This is weak supervision, close to the Ottoman paper. Our angle: integer, interpretable costs per licence (zihaf, ikhfa, etc.) that an expert can review, plus a zero-cost parity profile.
6. **Differential testing against a 2015 legacy engine** (ADR-010). This would be a software-engineering or digital-humanities paper rather than an NLP one.

Possible venues: ACL/EMNLP Findings, LREC-COLING (benchmark), the LaTeCH-CLfL workshop (literature/DH), the ArabicNLP or WILDRE workshops (South Asian languages), Digital Scholarship in the Humanities.

**Risk:** the Ottoman paper takes away "first lattice model for aruz". Our story has to rest on islah, Urdu, the benchmark and per-word evaluation, not on the lattice alone.

## 4. Material that could improve the system

| Resource | Use | Licence / caution |
|---|---|---|
| Platts, *Dictionary of Urdu, Classical Hindi and English* (1884), Digital Dictionaries of South Asia | Vowelled pronunciations for the lexicon and for unknown words (ADR-009) | Public domain text; check DDSA terms for the digitised copy **[verify]** |
| Pritchett, *A Desertful of Roses* (Ghalib site, Columbia) | Gold metre for every Ghalib ghazal; good for evaluation | Copyright, ask permission **[verify]** |
| Rekhta (≈49k ghazals, 4.7k poets, scraped in arXiv 2112.02145) | Raw text for training licence costs, and for unknown-word coverage | Rekhta's terms forbid redistribution. Use for private evaluation only, never ship it. |
| Ashaar, Al-Shaibani dataset | Method transfer; Arabic metres overlap with Urdu bahrs | Open |
| Ganjoor (Persian) | Persian extension later; metres are shared with Urdu | Check licence |
| Interscript `urd-vocalized-2.x` (ByT5-small) | Restores diacritics on bare Urdu, to help unknown words | Self-reported scores, too large for the browser. Excluded as a data source by D1 (see README). |
| Sequitur G2P (Bisani & Ney), the reference joint-sequence model | Baseline and implementation reference for ADR-009 | Open |
| CLE Lahore (Urdu diacritization, lexicons) | Urdu corpora and tools | Check terms |
| UPMVM datasets (IEEE DataPort) | Direct baseline comparison | Paywalled; ask the authors |
| PROSODIC metrics (tension, uncertainty) | Strain score for islah | Ideas only |

## 5. Next steps

1. Done: prompt in [02-deep-research-prompt.md](02-deep-research-prompt.md), results in [03-deep-research-results.md](03-deep-research-results.md).
2. Read in full: the Ottoman lattice-HMM paper, UPMVM, Chandojñānam's fuzzy matching, Pritchett & Khaliq.
3. Decide the first paper. My suggestion is benchmark + LLM evaluation (items 2+3): it needs no engine code, and it gives us the evaluation set the engine needs anyway.
4. Check data licences before collecting anything.

## Sources

- UPMVM: <https://revistas.unir.net/index.php/ijimai/article/view/855>, PDF <https://ijimai.org/journal/sites/default/files/2025-09/ip2025_09_001.pdf>, data <https://ieee-dataport.org/documents/upmvm-datasets>
- Rekhta Taqti: <https://www.rekhta.org/taqti>
- Compact transformers for Urdu poetry: <https://journals.au.edu.pk/ojscrc/index.php/crc/article/view/371>
- UPON: <https://e-space.mmu.ac.uk/637732>
- Urdu poetry EDA: <https://arxiv.org/pdf/2112.02145>
- urdu-bahr: <https://github.com/vishaalkk/urdu-bahr>; Behr: <https://github.com/RomaisaMustabshirah/Behr>; Turiyanahat: <https://turiyanahat.in/writings/taqti>; Rekhta scraper: <https://github.com/amir9ume/urdu_ghazals_rekhta>
- Punjabi Arud: <https://www.researchgate.net/publication/345486089_Computing_prosody_to_detect_the_Arud_meter_in_Punjabi_Ghazal>
- Urdu meter essay: <https://udaykamath.substack.com/p/scanning-as-code-breaking-the-mathematics>
- Ottoman lattice HMM: <https://arxiv.org/pdf/2611.12691>
- Arabic: <https://www.frontiersin.org/articles/10.3389/frai.2025.1523336/full>, <https://arxiv.org/pdf/1905.05700>, <https://arxiv.org/pdf/2307.06218>, <https://arxiv.org/abs/2504.12172>, <https://arxiv.org/pdf/2610.09756>, <https://cspages.ucalgary.ca/~richard.zhao1/publications/2025arabicnlp-rhythm-aware_phrase.pdf>, <https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8219386>
- Kurdish: <https://arxiv.org/pdf/2102.12109>; Greek: <https://arxiv.org/pdf/2101.11437>
- Sanskrit: <https://arxiv.org/pdf/2209.14924>, <https://github.com/sanskrit-coders/chandas>, <https://arxiv.org/html/2506.00815v1>
- PROSODIC: <https://pypi.org/project/prosodic/1.1.17/>, <https://web.stanford.edu/~anttila/research/metrical_uncertainty.pdf>
- LLM meter benchmarks: <https://arxiv.org/abs/2406.18906v2>, <https://arxiv.org/html/2502.20931v1>, <https://computationalcreativity.net/iccc26/papers/ICCC26_paper_57.pdf>, <https://www.arxiv.org/pdf/2510.08188>
- Urdu diacritization: <https://huggingface.co/Interscript/urd-vocalized-2.1>, <https://www.cle.org.pk/clt10/papers/Automatic%20Diacritization%20for%20Urdu.pdf>
