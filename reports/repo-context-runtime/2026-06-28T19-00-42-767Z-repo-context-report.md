# Repo Context Composer Report

- Report: `repo-context-composer-report-v1`
- Created at: `2026-06-28T19:00:42.767Z`
- Suite: `real-repo-intelligence-context-composer-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Repo Scan

| Metric | Value |
| --- | ---: |
| Scanned files | 160 |
| Skipped files | 0 |

### Scanned File Samples

- `.github/ISSUE_TEMPLATE/research_task.md`
- `.github/workflows/bounded-review.yml`
- `.github/workflows/lab-ci.yml`
- `README.md`
- `action.yml`
- `apps/api/package.json`
- `apps/api/src/index.ts`
- `apps/cli/package.json`
- `apps/cli/src/ablation-run.ts`
- `apps/cli/src/code-dllm-patch-benchmark.ts`

## Workspace Repo Facts

| Fact Bucket | Count |
| --- | ---: |
| Changed files | 80 |
| Ownership entries | 33 |
| Paired files | 0 |
| Required tests | 0 |
| Required test mappings | 0 |
| Module boundaries | 22 |
| Sensitive patterns | 42 |
| Stale facts | 3 |

## Aggregate

| Metric | Value |
| --- | ---: |
| Cases | 5 |
| Role count | 6 |
| Total role views | 30 |
| Role views with repoFacts | 20 |
| Total role-view tokens | 28941 |
| Avg role-view tokens | 964.7 |
| Max role-view tokens | 1847 |
| Avg budget utilization | 0.5687 |
| Raw repoFacts tokens for included views | 68560 |
| Compact repoFacts tokens for included views | 20045 |
| RepoFacts token savings | 48515 |
| RepoFacts token savings rate | 0.7076 |

### Sufficiency

| Sufficiency | Count |
| --- | ---: |
| sufficient | 30 |

## Cases

| Case | Role Views | Sufficient | Risky | Insufficient | Avg Tokens | Max Tokens | Avg Budget Util. | RepoFacts Savings Rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| remask-required-001 | 6 | 6 | 0 | 0 | 976.6667 | 1847 | 0.5762 | 0.7076 |
| remask-required-002 | 6 | 6 | 0 | 0 | 960.3333 | 1830 | 0.566 | 0.7076 |
| remask-required-003 | 6 | 6 | 0 | 0 | 958.1667 | 1828 | 0.5647 | 0.7076 |
| remask-required-004 | 6 | 6 | 0 | 0 | 957.1667 | 1827 | 0.564 | 0.7076 |
| remask-required-005 | 6 | 6 | 0 | 0 | 971.1667 | 1841 | 0.5728 | 0.7076 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Workspace: `repo-context-report-remask-required-001`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts | Raw repoFacts | Compact repoFacts | Savings | Savings Rate | Warnings |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 1317 | 1400 | 0.9407 | true | 3428 | 1010 | 2418 | 0.7054 | 0 |
| coder | sufficient | 1224 | 2200 | 0.5564 | true | 3428 | 914 | 2514 | 0.7334 | 0 |
| verifier | sufficient | 1847 | 2000 | 0.9235 | true | 3428 | 1523 | 1905 | 0.5557 | 0 |
| tester | sufficient | 843 | 1400 | 0.6021 | true | 3428 | 562 | 2866 | 0.8361 | 0 |
| remask | sufficient | 307 | 1200 | 0.2558 | false | 0 | 0 | 0 | 0 | 0 |
| merge | sufficient | 322 | 1800 | 0.1789 | false | 0 | 0 | 0 | 0 | 0 |

## Case Detail: `remask-required-002`

- Family: `correction_override`
- Workspace: `repo-context-report-remask-required-002`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts | Raw repoFacts | Compact repoFacts | Savings | Savings Rate | Warnings |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 1300 | 1400 | 0.9286 | true | 3428 | 1010 | 2418 | 0.7054 | 0 |
| coder | sufficient | 1207 | 2200 | 0.5486 | true | 3428 | 914 | 2514 | 0.7334 | 0 |
| verifier | sufficient | 1830 | 2000 | 0.915 | true | 3428 | 1523 | 1905 | 0.5557 | 0 |
| tester | sufficient | 831 | 1400 | 0.5936 | true | 3428 | 562 | 2866 | 0.8361 | 0 |
| remask | sufficient | 289 | 1200 | 0.2408 | false | 0 | 0 | 0 | 0 | 0 |
| merge | sufficient | 305 | 1800 | 0.1694 | false | 0 | 0 | 0 | 0 | 0 |

## Case Detail: `remask-required-003`

- Family: `correction_override`
- Workspace: `repo-context-report-remask-required-003`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts | Raw repoFacts | Compact repoFacts | Savings | Savings Rate | Warnings |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 1297 | 1400 | 0.9264 | true | 3428 | 1010 | 2418 | 0.7054 | 0 |
| coder | sufficient | 1205 | 2200 | 0.5477 | true | 3428 | 914 | 2514 | 0.7334 | 0 |
| verifier | sufficient | 1828 | 2000 | 0.914 | true | 3428 | 1523 | 1905 | 0.5557 | 0 |
| tester | sufficient | 830 | 1400 | 0.5929 | true | 3428 | 562 | 2866 | 0.8361 | 0 |
| remask | sufficient | 287 | 1200 | 0.2392 | false | 0 | 0 | 0 | 0 | 0 |
| merge | sufficient | 302 | 1800 | 0.1678 | false | 0 | 0 | 0 | 0 | 0 |

## Case Detail: `remask-required-004`

- Family: `correction_override`
- Workspace: `repo-context-report-remask-required-004`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts | Raw repoFacts | Compact repoFacts | Savings | Savings Rate | Warnings |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 1296 | 1400 | 0.9257 | true | 3428 | 1010 | 2418 | 0.7054 | 0 |
| coder | sufficient | 1204 | 2200 | 0.5473 | true | 3428 | 914 | 2514 | 0.7334 | 0 |
| verifier | sufficient | 1827 | 2000 | 0.9135 | true | 3428 | 1523 | 1905 | 0.5557 | 0 |
| tester | sufficient | 829 | 1400 | 0.5921 | true | 3428 | 562 | 2866 | 0.8361 | 0 |
| remask | sufficient | 286 | 1200 | 0.2383 | false | 0 | 0 | 0 | 0 | 0 |
| merge | sufficient | 301 | 1800 | 0.1672 | false | 0 | 0 | 0 | 0 | 0 |

## Case Detail: `remask-required-005`

- Family: `correction_override`
- Workspace: `repo-context-report-remask-required-005`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts | Raw repoFacts | Compact repoFacts | Savings | Savings Rate | Warnings |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 1311 | 1400 | 0.9364 | true | 3428 | 1010 | 2418 | 0.7054 | 0 |
| coder | sufficient | 1219 | 2200 | 0.5541 | true | 3428 | 914 | 2514 | 0.7334 | 0 |
| verifier | sufficient | 1841 | 2000 | 0.9205 | true | 3428 | 1523 | 1905 | 0.5557 | 0 |
| tester | sufficient | 839 | 1400 | 0.5993 | true | 3428 | 562 | 2866 | 0.8361 | 0 |
| remask | sufficient | 301 | 1200 | 0.2508 | false | 0 | 0 | 0 | 0 | 0 |
| merge | sufficient | 316 | 1800 | 0.1756 | false | 0 | 0 | 0 | 0 | 0 |

