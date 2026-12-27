---
id: ADR-051
title: "Reports stay in our database; no triage repository"
status: accepted
---

**Context.** Each report was mirrored as an issue in a private GitHub repository (ADR-012) by an hourly job (ADR-022). Since ADR-050 was amended, what a reporter typed is not in the issue, so the maintainer has to read it from D1 anyway. What the issue still gave was a notification and a place to close the report. It cost a token on the Worker with a yearly rotation, a job that opens issues and asks about each open one, and a second place that holds reports, which the privacy policy has to name.

**Decision.** The maintainer decided, on 27 December 2026: no report data goes to GitHub. Reports are in D1 only. One script lists the open reports, reads one and closes one (`bun run --cwd apps/worker reports`, App. B). It uses the maintainer's own Cloudflare login; the Worker has no route that reads or closes a report. Closing a report deletes what the reporter typed at once. The hourly job stays, only to delete what is no longer kept.

**Consequences.** Nothing announces a new report: the maintainer lists them once a week (§7). What a reporter typed goes after 90 days even if nobody read it. Handling a report needs a terminal. The script writes to production, so it takes only a well-formed report ID and one of three statuses, and builds no SQL from anything else. The columns `issue`, `checked` and `resolution` and the status *triaged* are no longer written; they stay, since migrations only go forward and removing them gains nothing. The secret `TRIAGE_TOKEN`, the token itself and the repository are deleted by hand once this is live (§9, launch checklist, #62).

**Rejected.** Keeping the repository for its notifications: too few reports are expected to justify a token and a second copy. An admin page on the site: it would need accounts.

**Amended.** On 27 December 2026: the script has a fourth command, which deletes one report whole for a reporter who asks (`/privacy/`, App. B). The reporter gives the misra and roughly when it was sent. The form does not show the report's ID: it would ask people to keep a number for data that is deleted by itself. The audit entries stay, with the ID and the time only.

**Supersedes.** ADR-012 and ADR-022. The hourly Cron Trigger stays.
