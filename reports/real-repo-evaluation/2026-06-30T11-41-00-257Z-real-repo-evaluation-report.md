# Real Repo Evaluation Report

- Report: `real-repo-evaluation-report-v1`
- Created at: `2026-06-30T11:41:00.257Z`
- Suite: `real-repo-diff-bounded-runtime-evaluation-v1`
- Diff mode: `working_tree`

## Changed Files

- `apps/cli/src/pr-evaluation-report.ts`
- `examples/real-repo-evaluation/github-pr-input.example.json`
- `package.json`
- `packages/repo-intelligence/src/pr-changed-files-adapter.ts`

## Diff Summary

| Metric | Value |
| --- | ---: |
| Raw diff bytes | 10571 |
| Diff changed files | 4 |
| Existing changed files | 4 |
| File changes | 4 |
| Hunks | 2 |
| Additions | 271 |
| Deletions | 1 |

## Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 4 |
| Ownership entries | 4 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 2 |
| Sensitive patterns | 25 |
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
| Total estimated tokens | 19420 |
| Max estimated tokens | 995 |
| Avg budget utilization | 0.3797 |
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

