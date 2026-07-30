# Real Repo Control Report

- Report: `real-repo-control-report-v1`
- Created at: `2026-06-30T13:14:47.005Z`
- Suite: `phase-k-real-repo-diff-controls-v1`
- Manifest: `examples/real-repo-evaluation/real-repo-evaluation-fixtures.json`
- Diff mode: `diff_file`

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
| Diff changed files | 0 |
| Selected changed files | 6 |

## Changed Files

- `apps/cli/src/real-repo-diff-smoke.ts`
- `apps/cli/src/real-repo-evaluation-report.ts`
- `examples/real-repo-evaluation/real-repo-evaluation-fixtures.json`
- `package.json`
- `packages/repo-intelligence/src/git-diff-adapter.ts`
- `packages/repo-intelligence/src/pr-changed-files-adapter.ts`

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

- No git diff or untracked files were found.
- Using fallback changed files because no real git diff was detected.

