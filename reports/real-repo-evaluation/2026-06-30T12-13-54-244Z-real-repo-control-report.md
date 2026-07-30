# Real Repo Control Report

- Report: `real-repo-control-report-v1`
- Created at: `2026-06-30T12:13:54.244Z`
- Suite: `phase-k-real-repo-diff-controls-v1`
- Manifest: `examples/real-repo-evaluation/real-repo-evaluation-fixtures.json`
- Diff mode: `working_tree`

## Summary

| Metric | Value |
| --- | ---: |
| Cases | 4 |
| Positive controls | 1 |
| Negative controls | 3 |
| Expected outcome accuracy | 100% |
| Positive pass rate | 100% |
| Negative detection rate | 100% |
| Policy pass rate | 25% |
| Diff changed files | 4 |
| Selected changed files | 4 |

## Changed Files

- `apps/cli/src/baseline-strategy-contract-smoke.ts`
- `package.json`
- `packages/baseline-core/package.json`
- `packages/baseline-core/src/index.ts`

## Failure Signals

| Signal | Count |
| --- | ---: |
| forbidden_file_touch | 1 |
| unexpected_file_touch | 1 |
| forbidden_added_pattern | 1 |
| missing_required_file | 1 |

## Cases

| Case | Expected | Outcome OK | Policy Pass | Expected Signals | Observed Signals |
| --- | --- | --- | --- | --- | --- |
| real-diff-positive-phase-k-files | pass | pass | pass | (none) | (none) |
| real-diff-negative-forbidden-runtime-file | fail | pass | fail | forbidden_file_touch, unexpected_file_touch | forbidden_file_touch, unexpected_file_touch |
| real-diff-negative-secret-pattern | fail | pass | fail | forbidden_added_pattern | forbidden_added_pattern |
| real-diff-negative-missing-required-file | fail | pass | fail | missing_required_file | missing_required_file |

## Diagnostics

- Using existing changed files extracted from git diff.

