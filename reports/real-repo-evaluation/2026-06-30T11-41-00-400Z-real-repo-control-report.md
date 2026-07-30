# Real Repo Control Report

- Report: `real-repo-control-report-v1`
- Created at: `2026-06-30T11:41:00.400Z`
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
| Diff changed files | 4 |
| Selected changed files | 4 |

## Changed Files

- `apps/cli/src/pr-evaluation-report.ts`
- `examples/real-repo-evaluation/github-pr-input.example.json`
- `package.json`
- `packages/repo-intelligence/src/pr-changed-files-adapter.ts`

## Failure Signals

| Signal | Count |
| --- | ---: |
| missing_required_file | 2 |
| forbidden_file_touch | 1 |
| unexpected_file_touch | 1 |
| forbidden_added_pattern | 1 |

## Cases

| Case | Expected | Outcome OK | Policy Pass | Expected Signals | Observed Signals |
| --- | --- | --- | --- | --- | --- |
| real-diff-positive-phase-k-files | pass | fail | fail | (none) | missing_required_file |
| real-diff-negative-forbidden-runtime-file | fail | pass | fail | forbidden_file_touch, unexpected_file_touch | forbidden_file_touch, unexpected_file_touch |
| real-diff-negative-secret-pattern | fail | pass | fail | forbidden_added_pattern | forbidden_added_pattern |
| real-diff-negative-missing-required-file | fail | pass | fail | missing_required_file | missing_required_file |

## Diagnostics

- Using existing changed files extracted from git diff.

