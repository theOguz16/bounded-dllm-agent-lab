# Real Repo Evaluation Report

- Report: `real-repo-evaluation-report-v1`
- Created at: `2026-06-30T12:43:45.743Z`
- Suite: `real-repo-diff-bounded-runtime-evaluation-v1`
- Diff mode: `working_tree`

## Changed Files

- `.github/workflows/phase-k-verify.yml`
- `apps/cli/src/github-pr-live-fetch.ts`
- `apps/cli/src/model-worker-acceptance-report.ts`
- `docs/PHASE_K_COMPLETION_REPORT.md`
- `examples/real-repo-evaluation/empty.diff`
- `package.json`
- `packages/baseline-core/package.json`

## Diff Summary

| Metric | Value |
| --- | ---: |
| Raw diff bytes | 3733 |
| Diff changed files | 7 |
| Existing changed files | 7 |
| File changes | 7 |
| Hunks | 1 |
| Additions | 6 |
| Deletions | 3 |

## Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 7 |
| Ownership entries | 6 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 2 |
| Sensitive patterns | 39 |
| Stale facts | 0 |

## Aggregate

| Metric | Value |
| --- | ---: |
| Cases | 5 |
| Remask triggered | 5 |
| Initial merge safe | 0 |
| Initial merge unsafe | 5 |
| Repair applied | 5 |
| Final merge safe | 5 |
| Final merge unsafe | 0 |
| Second-pass approve | 5 |
| Initial conflicts | 10 |
| Remaining conflicts | 0 |
| Total repair actions | 20 |
| Total estimated tokens | 19793 |
| Max estimated tokens | 1013 |
| Avg budget utilization | 0.3867 |
| Total mutations | 60 |
| Applied mutations | 60 |
| Blocked mutations | 0 |

### Orchestration Decisions

| Decision | Count |
| --- | ---: |
| remask_required | 5 |

### Merge Decisions

| Decision | Count |
| --- | ---: |
| remask_required | 5 |

### Conflict Counts

| Conflict Kind | Count |
| --- | ---: |
| stale_authority | 5 |
| remask_unresolved | 5 |

## Cases

| Case | Initial Decision | Merge Decision | Merge Safe | Repair Status | Final Decision | Final Safe | Conflicts | Remaining | Actions |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |
| remask-required-001 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-002 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-003 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-004 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-005 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |

## Diagnostics

- Using existing changed files extracted from git diff.
- Changed file examples/real-repo-evaluation/empty.diff was not part of scanned files. It may be ignored, missing, generated, or outside includeExtensions.

