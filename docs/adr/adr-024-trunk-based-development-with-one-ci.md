---
id: ADR-024
title: "Trunk-based development with one CI gate"
status: accepted
---

**Context.** One maintainer and occasional contributors; free CI minutes; a preview deployment per pull request already gives a staging environment.

**Decision.** `main` is the only long-lived branch and deploys to production. Short-lived branches merge by squashed pull request after the required `ci` check passes on a branch that is up to date with `main`. Epics are tracker issues with sub-issues, not branches. CI jobs are filtered by changed paths behind one always-reported gate job.

**Consequences.** Each change is tested once before merge, and only affected jobs run again after it; no back-merges or hotfix branches. Long-running work must be split or flagged.

**Rejected.** A `dev` integration branch with promotion to `main` (every change tested twice, branches drift, hotfixes need back-merges); long-lived epic branches (late, large merges).
