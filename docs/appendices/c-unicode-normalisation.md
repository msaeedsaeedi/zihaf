# Unicode normalisation tables {#sec-unicode}

Normative content lives in rules R-NRM-\*; this appendix is the reference table they cite. Entries marked [source needed]{.badge} need a cited published source (#183) before the rule leaves *proposed*.

## Letter-form mapping (applied after NFC) {.unnumbered}

| In | Code point | Out | Code point | Rule | Note |
|--------------|----------------------|---------|--------------------|-------------------|------------------------------------------------------------------------|
| ي | U+064A | ی | U+06CC | R-NRM-010 | Arabic yeh to Farsi yeh |
| ى | U+0649 | ی | U+06CC | R-NRM-011 | alef maksura |
| ك | U+0643 | ک | U+06A9 | R-NRM-012 | Arabic kaf to keheh |
| ه | U+0647 | ہ | U+06C1 | R-NRM-013 | default; aspirate contexts may need ھ U+06BE [source needed]{.badge} |
| ۀ | U+06C0 | ۂ | U+06C2 | R-NRM-014 | heh with yeh above to heh goal with hamza |
| ة | U+0629 | ۃ | U+06C3 | R-NRM-015 | teh marbuta [source needed]{.badge} |
| ی + hamza | U+06CC U+0654 | ئ | U+0626 | R-NRM-016 | unify hamza on yeh |
| ہ + hamza | U+06C1 U+0654 | ۂ | U+06C2 | NFC | canonical composition |
| ے + hamza | U+06D2 U+0654 | ۓ | U+06D3 | NFC | canonical composition |
| و + hamza | U+0648 U+0654 | ؤ | U+0624 | NFC | canonical composition |
| digits | U+0660–0669 | digits | U+06F0–06F9 | R-NRM-020 | Arabic-Indic to Urdu digits |

## Removed characters {.unnumbered}

| Code points | Characters | Rule |
|----------------------------------|------------------------------------------------------------------------------------------------------|--------------------|
| U+0640 | tatweel (kashida) | R-NRM-030 |
| U+200B, U+200D, U+FEFF | zero-width space, zero-width joiner, byte-order mark | R-NRM-031 |
| U+200E, U+200F, U+061C | left-to-right, right-to-left and Arabic letter marks | R-NRM-032 |
| U+0610–U+0614 | honorific signs (sallallahou, alayhe, rahmatullah, radi, takhallus) | R-NRM-033 |
| U+FDFA, U+FDFD | honorific ligatures; a token consisting only of these is skipped | R-NRM-034 |

## Kept with special meaning {.unnumbered}

| Code points | Treatment | Rule |
|----------------------------------|------------------------------------------------------------------------------------------------------|--------------------|
| U+200C (ZWNJ) | In-word boundary marker; does not split a token; removed from the lookup key | R-TOK-010 |
| U+064B–U+065F, U+0670 | Diacritics: separated from the base letter and kept as constraints at that letter position. Includes U+064C (dammatan), U+0656 (subscript alef), U+0657 (inverted damma) and U+0658 (noon ghunna mark), some of which legacy missed (LD-03) | R-NRM-040 |
| U+060C, U+061B, U+061F, U+06D4 | Urdu comma, semicolon, question mark, full stop: separators | R-TOK-020 |
| ASCII punctuation, quotes, dashes | separators | R-TOK-021 |
