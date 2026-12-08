# Second-opinion review

A read-only [opencode](https://opencode.ai) agent reviews a branch before its pull request is merged. It is a filter, not a gate: its findings are checked against the code before anyone acts on them, and the `ci` check stays the only required check.

You need `opencode` (logged in), `jq` and, for `--pr`, `gh`.

```bash
tools/review/run.sh
```

```bash
tools/review/run.sh --pr 78
```

The first form reviews `HEAD` against `origin/main`; the second reviews a pull request against its own base branch (check out its head first: the diff is of `HEAD`, and the script warns if `HEAD` is not the PR's head). `--base REF` reviews `HEAD` against any ref.

The script prints the path of a JSON report in `.git/zihaf-review/` (never committed), next to the diff, the raw answer and opencode's log.

| File | What it is |
|---|---|
| [`opencode.json`](opencode.json) | The `zihaf-review` agent: model, low temperature, at most 5 steps, no tools at all (no reading other files, no edits, no shell, no web); `small_model` names a free model for opencode's session titles |
| [`prompt.md`](prompt.md) | What to look for, what to skip, and the JSON answer format |
| [`run.sh`](run.sh) | Builds the diff, runs the agent, extracts and checks the JSON |

The default model is `opencode/deepseek-v4.1-flash-free`; set `ZIHAF_REVIEW_MODEL` to try another. The agent reviews only what it is sent: the diff with ten lines of context, and the changed code files (`.ts`, `.sh`, `.py`, `.cs`, `.sql`, `.yml`, `.json` and the like) up to `ZIHAF_REVIEW_MAX_FILE_KB` (default 30) in full. Docs and data are reviewed from the diff. Every model step sends all attachments again, so their size sets the speed: #84 attached 290 KB (docs and large files whole), the free model took up to four minutes a step, explored other files for 15 steps and hit the timeout. A review takes a few minutes; `ZIHAF_REVIEW_TIMEOUT` (seconds, default 600) caps it. When the provider refuses a request, for example "Free usage limit reached" once the free allowance is used up, opencode logs the error but does not exit; the script watches its log, stops at once and prints the reason. The allowance is per account, so other projects using the same opencode login use it up too. Files that changed by more than `ZIHAF_REVIEW_MAX_LINES` lines (default 2,000), or are binary, are left out of the diff and named in an attached note: generated data and fixtures made the 420 KB diff of #80 stall the free model.

## Report

```json
{
  "summary": "…",
  "verdict": "approve | comment | request_changes",
  "findings": [
    { "severity": "blocker | major | minor | nit", "category": "correctness | tests | data | security | docs",
      "file": "…", "line": 0, "claim": "…", "failure_scenario": "…", "confidence": 0.0 }
  ],
  "meta": { "model": "…", "head": "…", "base": "…", "pr": "…" }
}
```

## Triage

Each finding is read against the code and marked *confirmed*, *plausible* or *rejected*. Confirmed blockers and majors are fixed on the branch before merge. Anything that needs a design or prosody decision goes to the maintainer; the rest is fixed or dropped with a one-line reason in the PR.
