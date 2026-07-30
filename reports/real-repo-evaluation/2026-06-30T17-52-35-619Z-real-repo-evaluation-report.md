# Real Repo Evaluation Report

- Report: `real-repo-evaluation-report-v1`
- Created at: `2026-06-30T17:52:35.619Z`
- Suite: `real-repo-diff-bounded-runtime-evaluation-v1`
- Diff mode: `working_tree`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Diff Summary

| Metric | Value |
| --- | ---: |
| Raw diff bytes | 0 |
| Diff changed files | 0 |
| Existing changed files | 0 |
| File changes | 0 |
| Hunks | 0 |
| Additions | 0 |
| Deletions | 0 |

## Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 2 |
| Ownership entries | 2 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 2 |
| Sensitive patterns | 3 |
| Stale facts | 3 |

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
| Total estimated tokens | 17783 |
| Max estimated tokens | 728 |
| Avg budget utilization | 0.351 |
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

- No git diff or untracked files were found.
- Using fallback changed files because no real git diff was detected.

