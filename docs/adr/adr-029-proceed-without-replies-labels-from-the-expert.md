---
id: ADR-029
title: "Proceed without the two replies; labels come from the expert, cross-checked against Pritchett's"
status: accepted
---

**Context.** Two outside replies were awaited. S. Z. Asghar, the original author, was contacted on 2 December 2026 about collaboration, dictionary terms and credit (OQ-01). F. W. Pritchett was asked on 8 December 2026 for permission to use her Ghalib metre labels and the handbook's exercise key as test truth (OQ-08). Neither has replied by 11 December 2026, and the contacts may no longer reach them. Under ADR-026, golden v0 and the labelled Ghalib corpus were to be seeded from Pritchett's labels. Three things wait on those labels: WP-DAT-05, the cost learning of WP-ENG-09, and hypothesis H1 of the evaluation protocol. The expert review that ch. 11 describes (review sheets per batch, decisions imported by script) has no work package.

**Decision.** The project goes ahead without either reply.

- **OQ-01:** closed. Zihaf stays an independent rebuild under ADR-025, credited as NOTICE and AUTHORS already do. A later reply reopens it.
- **OQ-08:** closed. Permission was asked as a courtesy. A metre name per ghazal is a published scholarly fact, so it is cited rather than licensed. Pritchett's metre for each Ghalib ghazal is used as a cited cross-check, not as the truth (below). Her translations and commentary are not copied, and the exercise key is not used. Her handbook stays a cited reference for rules and provisional defaults [@R1].
- **OQ-13:** stays open. The withheld security details are still not published (the maintainer decides).
- **Where labels come from:** the metre labels for golden v0 and the labelled corpora come from the expert, through review sheets (WP-QA-06). A sheet explains the project, and shows each item with the engine's candidate answer. The expert confirms or corrects each item, and the decisions are imported into the data by script. A candidate is never a label until the expert confirms it (C-08).
- **Cross-check:** the maintainer copies Pritchett's metre for each Ghalib ghazal from *A Desertful of Roses* [@R2], into `data/corpus/pritchett-ghalib.tsv`: her metre code, the catalogue metre whose pattern equals her chart's, and the development poem containing her first verse, one row per ghazal citing its page. `tools/corpus/scripts/fetch-pritchett.ts` fetches her pages politely (one request every 3 s, named client, cached outside the repository); her pages are not committed. Held-out poems are not matched until the evaluation run (WP-RES-03). The expert labels the Ghalib batch without seeing these rows, so the two stay independent. Afterwards, agreement between the expert and Pritchett is reported, and each disagreement goes back to the expert, who decides.
- **First batches:**
  - the question sheet (`docs/evidence/expert-questions.md`);
  - the 96 cited coverage rows (WP-DAT-07);
  - a sample of the broken set;
  - the metre of each Ghalib ghazal;
  - golden candidates.
- **MS-1:** WP-DAT-05 and WP-DAT-07 keep only what needs no expert. The review parts move to WP-QA-06, so MS-1 can close.

**Consequences.** Nothing outside the project blocks it. Labels now cost expert time, which the review sheets exist to make small, one confirmation per ghazal or row. Cost learning (WP-ENG-09) and H1 wait for the labelled Ghalib batch instead of OQ-08. If the expert never labels the held-out poems, H1 is not tested, as the protocol already says. The cross-check gives a second, published source for every Ghalib label, and an agreement figure for the paper.

**Rejected.** Pritchett's labels as the truth: one source, unreviewed, and the expert would be checking rather than labelling. Showing them to the expert while labelling: that would make the agreement figure meaningless. Labelling from engine output, ours or another tool's (C-08). Leaving MS-1 open until someone replies.

**Revised.** 11 December 2026, the same day: the cross-check was first to be copied by hand, because her old address at Columbia refused scripts (HTTP 403). The site has moved to franpritchett.com, which serves them and has no robots.txt, so the table is fetched and matched by script; a contributor's hand-made table of all 234 codes agreed with it.

**Revised.** 14 December 2026: the review sheets are PDF files, one per batch, not a web page (`tools/review`, #116). The expert receives them by email or WhatsApp and answers in whichever way suits them: in the PDF's form fields, on a printed copy, or in a message quoting the question number. A web page depends on a device and a connection the expert may not have; a PDF can be printed, and every answer box works on paper too. Each sheet is Urdu in Nastaliq and gives only what an answer needs: no rule IDs, corpus names or lexicon details. Every question has a code that names its form fields and its row in the batch's committed list (`tools/review/batches/`), so an answer maps back to its data row however it came back. Answers on paper or in a message are typed into the same TSV by hand.

**Amends.** ADR-026: golden v0 and the labelled corpora are no longer seeded from Pritchett's labels; her labels are a cross-check.

**Amended 16 December 2026.** By ADR-033: Pritchett's metres are the Ghalib labels, not a cross-check, and the Ghalib review batches are withdrawn.

**Amended 16 December 2026: coverage rows.** The maintainer checked the 96 coverage rows instead of the expert, and decided that no expert is needed for them: each already cites two dictionaries that agree on the weight, so checking them is comparison with a published source, not a prosody ruling. The lexicon notes name the maintainer.

**Amended 17 December 2026.** By ADR-036: labels and golden lines come from published, cited sources. The review sheets are not sent.
