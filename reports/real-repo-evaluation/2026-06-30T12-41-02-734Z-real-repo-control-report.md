# Real Repo Control Report

- Report: `real-repo-control-report-v1`
- Created at: `2026-06-30T12:41:02.734Z`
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
| Diff changed files | 6 |
| Selected changed files | 6 |

## Changed Files

- `.github/workflows/phase-k-verify.yml`
- `apps/cli/src/github-pr-live-fetch.ts`
- `apps/cli/src/model-worker-acceptance-report.ts`
- `docs/PHASE_K_COMPLETION_REPORT.md`
- `package.json`
- `packages/baseline-core/package.json`

## Failure Signals

| Signal | Count |
| --- | ---: |
| unexpected_file_touch | 4 |
| forbidden_file_touch | 1 |
| forbidden_added_pattern | 1 |
| missing_required_file | 1 |

## Cases

| Case | Expected | Outcome OK | Policy Pass | Expected Signals | Observed Signals |
| --- | --- | --- | --- | --- | --- |
| real-diff-positive-phase-k-files | pass | fail | fail | (none) | unexpected_file_touch |
| real-diff-negative-forbidden-runtime-file | fail | pass | fail | forbidden_file_touch, unexpected_file_touch | forbidden_file_touch, unexpected_file_touch |
| real-diff-negative-secret-pattern | fail | pass | fail | forbidden_added_pattern | unexpected_file_touch, forbidden_added_pattern |
| real-diff-negative-missing-required-file | fail | pass | fail | missing_required_file | unexpected_file_touch, missing_required_file |

## Diagnostics

- Using existing changed files extracted from git diff.

