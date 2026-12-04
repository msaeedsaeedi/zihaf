// SPDX-License-Identifier: GPL-2.0-only
// From a data pull request to clients (Chapter 7). Grey arrows are the checks
// every pull request runs; blue arrows are the release after a merge.
#import "../theme/diagrams.typ": *

#fig(spacing: (5mm, 9mm), node-width: 25.5mm,
  ext((0, 0), [Pull request], sub: [edits #raw("data/")], name: <pr>),
  comp((1, 0), [Lint], sub: [L-01..L-26], name: <lint>),
  comp((2, 0), [Build], sub: [artefacts], name: <build>),
  comp((3, 0), [Test], sub: [rules, golden], name: <test>),
  comp((4, 0), [Behaviour diff], sub: [\+ work counters], name: <diff>),
  person((4, 1), [Review], sub: [maintainer, expert], name: <rev>),
  system((3, 1), [Merge], sub: [main], name: <merge>),
  comp((2, 1), [Publish], sub: [npm], name: <pub>),
  comp((1, 1), [Deploy], sub: [Cloudflare], name: <dep>),
  ext((0, 1), [Clients update], sub: [via manifest], name: <cl>),

  flow(<pr>, <lint>), flow(<lint>, <build>), flow(<build>, <test>), flow(<test>, <diff>),
  flow(<diff>, <rev>), flow(<rev>, <merge>),
  main-flow(<merge>, <pub>), main-flow(<pub>, <dep>), main-flow(<dep>, <cl>),
)
