---
id: ADR-046
title: "A kept bahr takes all its forms, and the list shows them as one"
status: accepted
---

**Context.** The engine takes a poem's metre to be a family: its lines may be in any metre of it (ADR-034). A metre the user pinned was checked alone (R-RNK-060). So a poem in خفیف whose lines close with both فعلن and فِعْلن was right until its poet pressed the pin, and then some of its lines were called wrong. The bahr dialog had the same trouble: it listed the 154 metres one by one, forms of one bahr among them, and nothing said which form is the basic one.

**Decision.** The maintainer decided, on 25 December 2026:

- In the improved profile a pin takes the lines in any metre of the pinned metre's family, in the scan and in islah. The pinned metre is still the one named. The parity profile stays exact, as legacy knows no families.
- The dialog has a section for each bahr, the basic form first, and one row for a family.
- The details show the family's forms whole, one under another, and tint the feet that differ. They do not offer a choice under each foot: in several families the changes depend on each other, and a free choice would make metres that do not exist.
- They say that a poem may mix the forms only where a published source is recorded for it (C-08). One family has none, `rajaz-musamman-matvi`.
- Rukans are counted by the couplet, as the names مثمن and مسدس count them.
- A row opens the details, and the pin at its end keeps the bahr. The maintainer found an info icon beside a row that keeps the bahr at once hard to foresee.
- Back goes through the details that were opened, one by one, to the list.
- The details lead to the builder with the bahr's feet set out. The catalogue's bahr is not changed by it.
- The site does not use the middle dot (·). Facts have a label each, and names of feet are set apart by room.

**Consequences.** Nothing changes without a pin. With one, a mistake that moves a line to another form of the bahr is no longer seen, as was already so for a poem's own bahr. Measured on the same broken lines, islah with the true metre pinned names the broken word on 1353 of 1540 generated lines (1409 before) and on 1519 of 1706 of Ghalib's (1562 before). Ghalib's lines there were broken so as to fit no more under the old pin; `docs/evidence/generated-corpora.md` breaks them under the new one, so its lines and its figure differ. The API, the CLI and the MCP server take the same pin, so `metre` there means the family too. A poet who wants every line in one exact form cannot ask for that by the pin; feet of one's own (R-RNK-061) are exact, unless they are those of a catalogue metre, which the site pins by its name. Islah with a pin lists the nearest forms of the family, so the first may be another form than the pinned one.

**Rejected.** An exact pin with a list by family: a row would stand for several forms and accept one. A filter by the number of rukans: the maintainer found it of no use beside the search.
