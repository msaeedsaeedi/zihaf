// SPDX-License-Identifier: GPL-2.0-only
// Commit messages and PR titles (CONTRIBUTING.md, "Commits"): Conventional
// Commits, lower case, no full stop, header at most 100 characters. Lefthook
// runs this on every local commit; CI runs it on the PR title, which becomes
// the commit on main. Keep the type list in sync with CONTRIBUTING.md.
import type { UserConfig } from "@commitlint/types";

const config: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      ["feat", "fix", "perf", "refactor", "docs", "data", "test", "build", "ci", "chore", "revert"],
    ],
    "scope-case": [2, "always", "lower-case"],
    "header-max-length": [2, "always", 100],
    // Bodies wrap prose and quote paths, URLs and tables; only the header is held to a length.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};

export default config;
