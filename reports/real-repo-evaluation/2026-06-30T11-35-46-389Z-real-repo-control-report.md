# Real Repo Control Report

- Report: `real-repo-control-report-v1`
- Created at: `2026-06-30T11:35:46.389Z`
- Suite: `phase-k-real-repo-diff-controls-v1`
- Manifest: `examples/real-repo-evaluation/real-repo-evaluation-fixtures.json`
- Diff mode: `working_tree`

## Summary

| Metric | Value |
| --- | ---: |
| Cases | 4 |
| Positive controls | 1 |
| Negative controls | 3 |
| Expected outcome accuracy | 75% |
| Positive pass rate | 0% |
| Negative detection rate | 100% |
| Policy pass rate | 0% |
| Diff changed files | 3 |
| Selected changed files | 3 |

## Changed Files

- `apps/cli/src/real-repo-control-report.ts`
- `examples/real-repo-evaluation/real-repo-evaluation-fixtures.json`
- `package.json`

## Failure Signals

| Signal | Count |
| --- | ---: |
| missing_required_file | 4 |
| forbidden_added_pattern | 2 |
| forbidden_file_touch | 1 |
| unexpected_file_touch | 1 |

## Cases

| Case | Expected | Outcome OK | Policy Pass | Expected Signals | Observed Signals |
| --- | --- | --- | --- | --- | --- |
| real-diff-positive-phase-k-files | pass | fail | fail | (none) | missing_required_file, forbidden_added_pattern |
| real-diff-negative-forbidden-runtime-file | fail | pass | fail | forbidden_file_touch, unexpected_file_touch | forbidden_file_touch, unexpected_file_touch, missing_required_file |
| real-diff-negative-secret-pattern | fail | pass | fail | forbidden_added_pattern | missing_required_file, forbidden_added_pattern |
| real-diff-negative-missing-required-file | fail | pass | fail | missing_required_file | missing_required_file |

## Diagnostics

- Using existing changed files extracted from git diff.

