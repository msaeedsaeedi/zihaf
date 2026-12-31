# Golden pilot: copying 20 lines from a published scansion

WP-QA-06, #116, ADR-040. Written 21 December 2026, after the maintainer's check. The engine's scan of the same lines is in `golden-pilot-scan.md`.

## What was done

**Source.** Najm-ul-Ghani, *Bahr-ul-Fasahat* (Lucknow, 1927), archive.org item `bahrulfasaahat`, marked public domain there. Each example is a couplet, then its split: a phonetic piece of the line and the name of its foot, again and again. The scan number is the printed page plus one.

**Choice of lines.** One couplet for each of ten metre families: the first under its family's headings from p. 182 on that is in Urdu, not by Ghalib, split in full on both lines, legible, and by a poet whose death date is published and out of copyright (C-05). Death dates: Zafar 1862, Nazir 1830, Momin 1852, Insha 1817, Munir Shikohabadi 1880 (Rekhta), Niaz Barelvi 1834 (Sufinama), Sauda 1781, Rind 1857 (Rekhta, Sufinama), Shefta 1869 and the book's author 1941 (Rekhta; Dawn gives 1932). The families are hazaj, ramal, rajaz, mutaqarib, mutadarik, munsareh, muzare, mujtass, sari and khafif. Kamil, wafir and muqtazab gave none: their examples are by Ghalib or by poets whose dates were not found. Choosing the first couplet of ten metre headings instead would have given nine hazaj metres. The book's text was used for 19 lines; only Sauda's first line is in our corpora as the book has it (`sauda:1033:1`), and his second differs there (رہ گئی in the book, بچ رہی in `differential.tsv`), so it is the book's.

**Copying.** An agent (Claude Opus 5.5) read each couplet and its split from the page images and worked out each word's weight from the foot it stands in. A second agent, given only the images and the format, did the same without seeing the first copy. The first time, the second agent ran on Claude Haiku 5.5 by default; that copy is reported below and was repeated on Opus. Nobody ran the engine on the lines until the maintainer had checked them. The maintainer checked all 20 against the page pictures and found every line of the first copy right: text, split and weights.

## Copying accuracy

| Copy | Lines whose text is the checked text | Lines whose weights are the checked weights | Words with the checked weight |
|---|--:|--:|--:|
| First (Opus), as checked | 20 of 20 | 20 of 20 | 165 of 165 |
| Second (Opus), blind | 17 of 20 | 19 of 20 | 156 of 165 |
| Second (Haiku), blind | 2 of 20 | 0 of 20 | 8 of 165 (144 left open) |

The Opus second copy differs on three lines. It wrote جبکہ as one word (07a), which shifts the weights of the rest of that line; it read آئی for آتی (10b), the same weights; and it spelt گھنگرووں for گھنگروؤں (04b). It also differs in five printed pieces by a letter or a mark (for example دل مم ہمپ, where the book has one letter too many). The Haiku copy misread most lines, swapped two couplets and left 144 of 165 words open.

No error was common to both Opus copies, so on this sample a second blind copy would have caught every difference without the maintainer. Twenty lines cannot show how often both copies make the same mistake.

## Cost

- **Pages read.** About 95 scan pages (pp. 171–266) at low resolution to find the headings and the usable couplets; the ten passages again at higher resolution. The archive's page photos (`page/n<scan − 1>_w2400.jpg`) are much clearer than its PDF, and are what the maintainer checked against.
- **Usable share.** Every family had a usable couplet within its first few examples, but about half of the examples are by Ghalib or by poets whose dates were not found.
- **Agent work.** Each blind copy of the 20 lines took 2–3 minutes and about 83,000 tokens (Opus) or 87,000 (Haiku).
- **The maintainer's check** of 20 lines against the pictures, in one sitting. The time was not recorded.

## What the engine does with them

Scanned once, after the check (`golden-pilot-scan.md`, with the scoring fix of #223). The improved profile gives 15 of the 20 lines every word's weight in the book's metre, the parity profile 14. Of the five lines the improved profile does not fit, four have an izafat written without a zer (فکرِ جور, دامنِ یار, قابلِ تعزیر, دلِ مضطر), which is #97; typed with the zer, three of them fit with the book's weights. The fifth reads the plural گھنگروؤں with a syllable more than the book (#224). The lines stay as the book has them: the engine is measured against them, never the other way round.

## For golden v0

What the pilot suggested. Golden v0's target was set afterwards (Chapter 7, "Corpora"; #116).

- Copy with Opus, never with Haiku.
- Two blind copies, and the maintainer checks every line where they differ. Whether the other lines also need a full check is the maintainer's decision; the pilot found no line wrong in both copies.
- Use the page photos, not the PDF.
- Most of the book's examples are by Ghalib (not taken, ADR-040) or by little-known poets; the dates of those poets limit the yield more than the copying does.
- Pages for other issues, noted while reading: pp. 171–179 explain which letters drop in taqti, with examples (#164); pp. 172, 193 and 222–228 split Mir's Hindi metre and its relatives foot by foot (#133).
