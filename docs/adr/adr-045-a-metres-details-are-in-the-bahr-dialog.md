---
id: ADR-045
title: "A metre's details are in the bahr dialog, not on pages"
status: accepted
---

**Context.** The site had one page for each of the 154 current metres, and an index. Only the footer led to them, the site is closed to search engines, and no page had an example yet (#148). The bahr dialog of the writing page already listed every metre with its name, feet and weights. The pages added the zihafat, the allowed variants, the use, the family and other names, and a poet had to leave the verse to read them. They were 155 of the site's 174 files.

**Decision.** The maintainer decided, on 25 December 2026, that the pages go.

- Each metre in the bahr dialog has its details one press away, over the list, with a way back to it and one to keep the bahr.
- They show what tells a poet something: name, feet with their weights, use, allowed variants, other names and family. The zihafat are left out, since the catalogue has them only in Latin letters and most names already say them; so is the group.
- The data comes with the writing page's script, so it needs no request and works offline.
- An old address, `/metres/<id>/`, is not found. The link that opened the writing page with a metre pinned (`/?metre=<id>`) goes with the pages that used it.

**Consequences.** FR-MTR-01, QR-08 and QR-15 change. A metre has no address to share or to be found by from a web search. The build still fails if a metre lacks a required field, and now also if a page links to one the site does not have. The examples (#148) and rhythm playback (#201) go into the details. The catalogue stays public in the repository, and through the planned API and agent files (FR-DEV-02, FR-AGT-01).

**Rejected.** One page that shows any metre by its address: it would still take the poet away from the verse. Details that unfold in the list: the rows below would move, and a family can have twelve metres. Sending an old address to the writing page: few people can have one.
