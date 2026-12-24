---
id: ADR-044
title: "A returning visitor gets the saved page first"
status: accepted
---

**Context.** A repeat visit missed QR-05 (#145). Everything it needs is saved on the device, but it waited on the network twice before the engine could start: for the page, which was network-first, and then for the manifest (`version.json`), which the engine worker read before its files. On the measured connection each wait is at least 165 ms, against a target of 500 ms in all.

**Decision.** The maintainer decided, on 24 December 2026, that the saved copy comes first.

- The service worker answers a page of its own build from its cache, as it already does scripts, styles and fonts. Any other address is still asked for from the network first.
- The build writes the names, sizes and SHA-256 of its data files into the engine worker's script. The worker starts by them, without asking for the manifest, and loads the files together. If that fails, for example because a file is gone after a later deploy, it reads the manifest as before, with the same waits (#166).
- The manifest stays: for the update check on load, when the engine is ready and hourly, for the check after a deploy, and for a first start of a new version offline.

**Consequences.** After a deploy a returning visitor opens the version they have, with the notice that a new one is ready. They get the new one when they press it, or once all the site's tabs have been closed. So a mistake that a deploy corrects can stay on a visitor's screen for that long. Pressing the notice waits until the new version is installed, since a reload before that would bring the old one back. Page, scripts and data of one visit now come from one build, but for the fallback above: a page whose data files are gone runs with the data the manifest names, if this script reads its format. A change of data alone changes the worker's script, and so the shell. The commit is not written into the script, or every deploy would change it.

**Rejected.** Asking the server first with a short limit, then the saved copy: every visit on a slow connection would wait the whole limit. Keeping the page network-first and saving only the manifest's wait: one of the two waits would stay.

**Measured.** 24 December 2026, medians in ms from navigation start, over Fast 4G with the page's main thread slowed four times; 3 first visits and 18 repeat visits for each build, traced with a throwaway script. The official numbers are in `docs/evidence/browser-performance.md`.

| | First visit, before | after | Repeat visit, before | after |
|---|--:|--:|--:|--:|
| The page arrives | 174 | 169 | 176 | 4 |
| The engine worker is started | 801 | 833 | 309 | 135 |
| The worker knows its files | 1,182 | 1,071 | 562 | 214 |
| The files are loaded and checked | 2,275 | 2,046 | 608 | 249 |
| The first result is on screen | 2,383 | 2,163 | 688 | 334 |
