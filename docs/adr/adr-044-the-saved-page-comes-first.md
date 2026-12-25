---
id: ADR-044
title: "A returning visitor gets the saved page first"
status: accepted
---

**Context.** A repeat visit missed QR-05 (#145). Everything it needs is saved on the device, but it waited on the network twice before the engine could start: for the page, which was network-first, and then for the manifest (`version.json`), which the engine worker read before its files. On the measured connection each wait is at least 165 ms, against a target of 500 ms in all.

**Decision.** The maintainer decided, on 24 December 2026, that the saved copy comes first.

- The service worker answers a page of its own build from its cache, as it already does scripts, styles and fonts. Any other address is still asked for from the network first.
- The build writes the names, sizes and SHA-256 of its data files into the engine worker's script. The worker starts by them, without asking for the manifest, and loads the files together. If that fails, for example because a file is gone after a later deploy, it reads the manifest as before, with the same waits (#166).
- On a first visit the engine starts before the page is drawn, and the offline copy of the site is fetched only once the engine has its data, or has failed to get it, or after 30 seconds. The two shared the connection before.
- The data files are sent with a content type the host compresses. A `.bin` file's own type is not one of them, so the lexicon and the unknown-word model went out at 1.78 MB in place of 0.65 MB, which the speed harness did not show: it compressed them itself. It now compresses as the host does.
- The offline copy is the writing page with its scripts, styles and fonts, which the browser takes from its own cache where it can. The 155 metre pages are no longer in it: one is saved when it is opened (QR-08 is changed to say so).
- The manifest stays: for the update check, once for a page load and then hourly, for the check after a deploy, and for a first start of a new version offline.

**Consequences.** After a deploy a returning visitor opens the version they have, with the notice that a new one is ready. They get the new one when they press it, or once all the site's tabs have been closed. So a mistake that a deploy corrects can stay on a visitor's screen for that long. Pressing the notice waits until the new version is installed, since a reload before that would bring the old one back. Page, scripts and data of one visit now come from one build, but for the fallback above: a page whose data files are gone runs with the data the manifest names, if this script reads its format. A change of data alone changes the worker's script, and so the shell. The commit is not written into the script, or every deploy would change it.

**Rejected.** Asking the server first with a short limit, then the saved copy: every visit on a slow connection would wait the whole limit. Keeping the page network-first and saving only the manifest's wait: one of the two waits would stay.

**Measured.** 24 December 2026, medians in ms from navigation start, over Fast 4G with the page's main thread slowed four times, traced with a throwaway script. *Before* sends the data files as the live site did. The official numbers are in `docs/evidence/browser-performance.md`.

| | First visit, before | after | Repeat visit, before | after |
|---|--:|--:|--:|--:|
| The page arrives | 170 | 168 | 175 | 4 |
| The engine worker is started | 859 | 767 | 317 | 95 |
| The worker knows its files | 1,257 | 1,063 | 582 | 198 |
| The files are loaded and checked | 3,784 | 1,827 | 616 | 247 |
| The first result is on screen | 3,909 | 1,950 | 685 | 321 |

**Changed since.** The metre pages are gone: a metre's details are in the bahr dialog (ADR-045).
