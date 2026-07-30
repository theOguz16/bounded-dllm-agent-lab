# Real Repo Evaluation Report

- Report: `real-repo-evaluation-report-v1`
- Created at: `2026-06-30T12:11:24.303Z`
- Suite: `real-repo-diff-bounded-runtime-evaluation-v1`
- Diff mode: `working_tree`

## Changed Files

- `apps/cli/src/baseline-comparison-report.ts`
- `packages/baseline-core/package.json`
- `packages/baseline-core/src/index.ts`

## Diff Summary

| Metric | Value |
| --- | ---: |
| Raw diff bytes | 9149 |
| Diff changed files | 3 |
| Existing changed files | 3 |
| File changes | 3 |
| Hunks | 4 |
| Additions | 83 |
| Deletions | 11 |

## Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 3 |
| Ownership entries | 2 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 2 |
| Sensitive patterns | 17 |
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
| Total estimated tokens | 18892 |
| Max estimated tokens | 958 |
| Avg budget utilization | 0.3699 |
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

