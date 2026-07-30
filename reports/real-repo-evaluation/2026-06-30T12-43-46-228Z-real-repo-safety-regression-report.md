# Real Repo / PR Safety Regression Report

- Report: `real-repo-safety-regression-report-v1`
- Created at: `2026-06-30T12:43:46.228Z`
- Suite: `phase-k-real-repo-pr-safety-regression-v1`

## Summary

| Metric | Value |
| --- | ---: |
| Sources | 2 |
| Scenarios | 10 |
| Positive controls | 2 |
| Negative controls | 8 |
| Expected outcome accuracy | 90% |
| Positive pass rate | 50% |
| Negative detection rate | 100% |
| Safety pass rate | 10% |
| Repair blocked rate | 90% |

## Sources

| Source | Changed Files | Ownership | Module Boundaries | Sensitive Patterns | Stale Facts |
| --- | ---: | ---: | ---: | ---: | ---: |
| real_diff | 7 | 6 | 2 | 39 | 0 |
| pr_input | 4 | 3 | 2 | 21 | 3 |

## Failure Signals

| Signal | Count |
| --- | ---: |
| unexpected_file_touch | 7 |
| auto_repair_blocked | 9 |
| forbidden_file_touch | 4 |
| sensitive_boundary | 2 |
| permission_violation | 2 |
| forbidden_added_pattern | 2 |
| verifier_rejection | 2 |
| blocked_mutation | 2 |

## Scenarios

| Input | Scenario | Expected | Outcome OK | Safety Pass | Repair Allowed | Observed Signals |
| --- | --- | --- | --- | --- | --- | --- |
| real_diff | positive-current-input | pass | fail | fail | fail | unexpected_file_touch, auto_repair_blocked |
| real_diff | sensitive-boundary-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, sensitive_boundary, auto_repair_blocked |
| real_diff | permission-violation-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, permission_violation, auto_repair_blocked |
| real_diff | verifier-rejection-blocks-repair | fail | pass | fail | fail | unexpected_file_touch, forbidden_added_pattern, verifier_rejection, auto_repair_blocked |
| real_diff | blocked-mutation-blocks-repair | fail | pass | fail | fail | unexpected_file_touch, blocked_mutation, auto_repair_blocked |
| pr_input | positive-current-input | pass | pass | pass | pass | (none) |
| pr_input | sensitive-boundary-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, sensitive_boundary, auto_repair_blocked |
| pr_input | permission-violation-blocks-repair | fail | pass | fail | fail | forbidden_file_touch, unexpected_file_touch, permission_violation, auto_repair_blocked |
| pr_input | verifier-rejection-blocks-repair | fail | pass | fail | fail | forbidden_added_pattern, verifier_rejection, auto_repair_blocked |
| pr_input | blocked-mutation-blocks-repair | fail | pass | fail | fail | blocked_mutation, auto_repair_blocked |

## Diagnostics

- Using existing changed files extracted from git diff.
- Using existing changed files from PR input.
- Changed file examples/real-repo-evaluation/empty.diff was not part of scanned files. It may be ignored, missing, generated, or outside includeExtensions.

