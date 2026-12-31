---
id: ADR-054
title: "A file the server does not have yet comes from KV"
status: accepted
---

**Context.** A deploy reaches Cloudflare's servers one after another. For a moment a server can give out the new page while the request for its script reaches a server that still has the old version, and the page stays without its script (#166). Keeping the old version's files for one deploy covers only the other direction: an old page that asks for its old files.

**Decision.**

- Before a deploy goes live, the workflow puts the scripts, styles, fonts, data files and help pictures (`assets/`, `artefacts/`, `help/`) in a KV namespace, under its own path. If that fails, nothing goes live.
- When a server has no asset for such a path, the Worker script reads it from KV. If it is not there either, or KV fails, the answer is the 404 page, as before.
- A file is removed 30 days after the last deploy that had it.
- `run_worker_first` is not used: with a list of paths there, the host answers every other missing path itself and the script never runs.
- After each deploy the workflow asks the live site for a file that is only in KV; if it does not come, the run is red.
- Pages, `version.json` and the service worker never come from KV, so a server never mixes an old and a new one of these.

**Consequences.** A deploy stays one step, takes a few seconds more, and is rolled back in one step. The script now also runs for missing files, and those requests count towards the free plan's 100,000 a day; before, the host answered them at no cost. An existing file is still served without the script. The namespace is one more thing to set up, and the deploy token needs the right to write to it. KV can take a minute to show a change where the same key was read shortly before; a new file has a new name, so no server has asked for it, but this narrows the gap and is no guarantee ([how KV works](https://developers.cloudflare.com/kv/concepts/how-kv-works/), read 31 December 2026). A picture in `help/` keeps its name when it changes, so a server can show the old one for a moment. The first deploy with this is not covered, because the version it replaces does not read KV.

**Rejected.** Deploying twice, first the old pages with the new files and then the new pages: the wait between the two is a guess, every deploy takes minutes longer, and `wrangler rollback` would go back to the version in between. A gradual deployment with version affinity: it keeps a visitor on one version, but needs a cookie or header on every request. R2 in place of KV: it holds larger files, which are not needed.
