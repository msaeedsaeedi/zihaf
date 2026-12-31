---
id: ADR-053
title: "npm releases are staged from a tag and approved by a person"
status: accepted
---

**Context.** WP-OPS-06 publishes three packages, and a published version can never be changed. The maintainer decided on 27 December 2026: the packages share one version and one tag, 0.1.0 comes before the launch to prove the release and 1.0.0 with it, and the packages have a changelog of their own, in Urdu and English, apart from the site's what's new page. npm can hold a version back until a maintainer approves it with two-factor authentication ([staged publishing](https://docs.npmjs.com/staged-publishing), read 31 December 2026).

**Decision.**

- A tag `v1.2.3` on `main` starts the workflow `release`. No other event can publish, and nothing is published from a developer's machine.
- The workflow has two jobs. The first builds, tests and packs, with no secret and no right to publish. The second takes those folders and stages them on npm with provenance; it runs no code of the repository or its dependencies.
- What is staged becomes public only when the maintainer approves it on npm.
- npm trusts the workflow itself (trusted publishing), so there is no lasting token. A package's trusted publisher is set on its own page on npm, so its first release uses a stage-only token, deleted afterwards.
- The version is set by `set-version`, in a pull request with the changelog entry. The release stops if the tag, the packages and the engine's own `ENGINE_VERSION` differ, or if the entry lacks a language. There are no pre-release versions.
- Before 1.0.0, a change that §7 calls major raises the minor number.

**Consequences.** A release takes two steps by hand: a tag, then an approval. The first time a package is staged, npm publishes an empty placeholder, `0.0.0-stage`, at once, so the names are public from the first tag. If staging stops halfway, the versions already staged are rejected on npm and the job is run again.

**Rejected.** Publishing straight from the tag: a mistake would be permanent before anyone saw the packed files. A version for each package: users would have to find which ones work together. Generating the changelog from commit titles: it would be in English only and written for developers of this repository.
