# PR Evaluation Report

- Report: `pr-evaluation-report-v1`
- Created at: `2026-06-30T11:43:45.020Z`
- Suite: `github-style-pr-input-bounded-runtime-evaluation-v1`
- PR input: `examples/real-repo-evaluation/github-pr-input.example.json`
- Repo: `theOguz16/bounded-dllm-agent-lab`
- PR number: `101`
- Base ref: `main`
- Head ref: `phase-k-real-pr-input`

## Changed Files

- `apps/cli/src/pr-changed-files-smoke.ts`
- `apps/cli/src/pr-evaluation-report.ts`
- `package.json`
- `packages/repo-intelligence/src/pr-changed-files-adapter.ts`

## PR Summary

| Metric | Value |
| --- | ---: |
| PR files | 4 |
| Additions | 322 |
| Deletions | 0 |
| Patch lines | 13 |

## Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 4 |
| Ownership entries | 3 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 2 |
| Sensitive patterns | 19 |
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
| Total estimated tokens | 19089 |
| Avg budget utilization | 0.3734 |
| Total mutations | 60 |
| Applied mutations | 60 |
| Blocked mutations | 0 |

## Cases

| Case | Initial Decision | Merge Decision | Merge Safe | Repair Status | Final Decision | Final Safe | Conflicts | Remaining | Actions |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |
| remask-required-001 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-002 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-003 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-004 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-005 | remask_required | remask_required | false | repaired | approve | true | 2 | 0 | 4 |

## Diagnostics

- Using existing changed files from PR input.

