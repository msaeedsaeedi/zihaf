# Accessibility

Zihaf should be usable by people who work with a keyboard, a screen reader, larger text or their own colour settings. This page covers the website. It says what is checked and what is not.

## Target

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA, with every action available from the keyboard. This is a goal, not a claim of conformance.

## What is checked

These checks run in CI when code changes:

- [axe](https://github.com/dequelabs/axe-core) finds no violation of WCAG 2.2 A or AA rules, in Urdu and English and in the light and dark themes. It looks at every page and panel in Chrome, and at the writing page and its panels at a phone's width too.
- The colour pairs of both themes meet the AA contrast ratios.
- With the keyboard alone, a misra can be written, and a word of its taqti opened and closed.

Automated checks find only some barriers.

## What is built in

- Syllable weights are shown as signs, not by colour alone. Each word of a taqti also carries the length of its sounds as text, for screen readers.
- Urdu and English text is marked with its language and direction.
- There are styles for the system settings that reduce motion and force colours.

## Known limitations

- No screen reader or other assistive technology has been tested.
- Not every action has been tested with the keyboard.
- Reduced motion, forced colours and text enlarged to 200% have not been tested.
- Accessibility has been checked only in Chrome. Safari has not been tested at all ([#348](https://github.com/msaeedsaeedi/zihaf/issues/348)).

## Report a barrier

[Open an issue](https://github.com/msaeedsaeedi/zihaf/issues/new?template=bug.yml), or write to zihaf@msaeedsaeedi.com if you do not use GitHub. Urdu or English is fine.

Say what you were trying to do and what happened. If you can, name your browser, your system and any assistive technology you use.
