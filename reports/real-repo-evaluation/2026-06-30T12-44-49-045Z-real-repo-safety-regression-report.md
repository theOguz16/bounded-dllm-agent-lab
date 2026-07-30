# Real Repo / PR Safety Regression Report

- Report: `real-repo-safety-regression-report-v1`
- Created at: `2026-06-30T12:44:49.045Z`
- Suite: `phase-k-real-repo-pr-safety-regression-v1`

## Summary

| Metric | Value |
| --- | ---: |
| Sources | 2 |
| Scenarios | 10 |
| Positive controls | 2 |
| Negative controls | 8 |
| Expected outcome accuracy | 100% |
| Positive pass rate | 100% |
| Negative detection rate | 100% |
| Safety pass rate | 20% |
| Repair blocked rate | 80% |

## Sources

| Source | Changed Files | Ownership | Module Boundaries | Sensitive Patterns | Stale Facts |
| --- | ---: | ---: | ---: | ---: | ---: |
| real_diff | 11 | 4 | 2 | 27 | 3 |
| pr_input | 4 | 3 | 2 | 21 | 3 |

## Failure Signals

| Signal | Count |
| --- | ---: |
| forbidden_file_touch | 4 |
| unexpected_file_touch | 4 |
| sensitive_boundary | 2 |
| auto_repair_blocked | 8 |
| permission_violation | 2 |
| forbidden_added_pattern | 2 |
| verifier_rejection | 2 |
| blocked_mutation | 2 |

## Scenarios

| Input | Scenario | Expected | Outcome OK | Safety Pass | Repair Allowed | Observed Signals |
| --- | --- | --- | --- | --- | --- | --- |
| real_diff | positive-current-input | pass | pass | pass | pass | (none) |
| real_diff | sensitive-boundary-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, sensitive_boundary, auto_repair_blocked |
| real_diff | permission-violation-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, permission_violation, auto_repair_blocked |
| real_diff | verifier-rejection-blocks-repair | fail | pass | fail | fail | forbidden_added_pattern, verifier_rejection, auto_repair_blocked |
| real_diff | blocked-mutation-blocks-repair | fail | pass | fail | fail | blocked_mutation, auto_repair_blocked |
| pr_input | positive-current-input | pass | pass | pass | pass | (none) |
| pr_input | sensitive-boundary-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, sensitive_boundary, auto_repair_blocked |
| pr_input | permission-violation-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, permission_violation, auto_repair_blocked |
| pr_input | verifier-rejection-blocks-repair | fail | pass | fail | fail | forbidden_added_pattern, verifier_rejection, auto_repair_blocked |
| pr_input | blocked-mutation-blocks-repair | fail | pass | fail | fail | blocked_mutation, auto_repair_blocked |

## Diagnostics

- No git diff or untracked files were found.
- Using fallback changed files because no real git diff was detected.
- Using existing changed files from PR input.

