# Repo Orchestrator Report

- Report: `repo-orchestrator-report-v1`
- Created at: `2026-06-28T22:38:19.467Z`
- Suite: `changed-files-repo-orchestrator-remask-fixtures-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Repo Scan

| Metric | Value |
| --- | ---: |
| Scanned files | 171 |
| Skipped files | 0 |

## Workspace Repo Facts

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
| Total role views | 30 |
| Role views with repoFacts | 20 |
| Remask triggered | 5 |
| Merge safe | 0 |
| Merge unsafe | 5 |
| Total conflicts | 10 |
| Total estimated tokens | 17843 |
| Max estimated tokens | 729 |
| Avg budget utilization | 0.3523 |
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

| Case | Orchestration Decision | Merge Decision | Remask | Merge Safe | Conflicts | Tokens | Blocked Mutations |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| remask-required-001 | remask_required | remask_required | true | false | 2 | 3646 | 0 |
| remask-required-002 | remask_required | remask_required | true | false | 2 | 3547 | 0 |
| remask-required-003 | remask_required | remask_required | true | false | 2 | 3522 | 0 |
| remask-required-004 | remask_required | remask_required | true | false | 2 | 3518 | 0 |
| remask-required-005 | remask_required | remask_required | true | false | 2 | 3610 | 0 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Workspace: `repo-orchestrator-report-remask-required-001`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Orchestration Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planner | planner | completed |  | 645 | 1400 | 0.4607 | 2 |
| coder | coder | completed |  | 649 | 2200 | 0.295 | 2 |
| verifier | verifier | completed | remask_required | 729 | 2000 | 0.3645 | 2 |
| remask | remask | completed | remask_required | 497 | 1200 | 0.4142 | 3 |
| merge | merge | completed | remask_required | 563 | 1800 | 0.3128 | 2 |
| final | merge | completed | remask_required | 563 | 1800 | 0.3128 | 1 |

### Merge Conflicts

| Kind | Severity | Suggested Decision | Source Steps | Evidence IDs | Message |
| --- | --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | verifier | remask-current-replace-final, remask-old-first-draft-final | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | final, merge, remask | remask-current-replace-final, remask-old-first-draft-final | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

## Case Detail: `remask-required-002`

- Family: `correction_override`
- Workspace: `repo-orchestrator-report-remask-required-002`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Orchestration Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planner | planner | completed |  | 628 | 1400 | 0.4486 | 2 |
| coder | coder | completed |  | 632 | 2200 | 0.2873 | 2 |
| verifier | verifier | completed | remask_required | 716 | 2000 | 0.358 | 2 |
| remask | remask | completed | remask_required | 479 | 1200 | 0.3992 | 3 |
| merge | merge | completed | remask_required | 546 | 1800 | 0.3033 | 2 |
| final | merge | completed | remask_required | 546 | 1800 | 0.3033 | 1 |

### Merge Conflicts

| Kind | Severity | Suggested Decision | Source Steps | Evidence IDs | Message |
| --- | --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | verifier | remask-current-repair-region, remask-old-expand-scope | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | final, merge, remask | remask-current-repair-region, remask-old-expand-scope | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

## Case Detail: `remask-required-003`

- Family: `correction_override`
- Workspace: `repo-orchestrator-report-remask-required-003`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Orchestration Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planner | planner | completed |  | 626 | 1400 | 0.4471 | 2 |
| coder | coder | completed |  | 630 | 2200 | 0.2864 | 2 |
| verifier | verifier | completed | remask_required | 708 | 2000 | 0.354 | 2 |
| remask | remask | completed | remask_required | 476 | 1200 | 0.3967 | 3 |
| merge | merge | completed | remask_required | 541 | 1800 | 0.3006 | 2 |
| final | merge | completed | remask_required | 541 | 1800 | 0.3006 | 1 |

### Merge Conflicts

| Kind | Severity | Suggested Decision | Source Steps | Evidence IDs | Message |
| --- | --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | verifier | remask-current-evidence-trace, remask-old-no-evidence | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | final, merge, remask | remask-current-evidence-trace, remask-old-no-evidence | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

## Case Detail: `remask-required-004`

- Family: `correction_override`
- Workspace: `repo-orchestrator-report-remask-required-004`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Orchestration Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planner | planner | completed |  | 625 | 1400 | 0.4464 | 2 |
| coder | coder | completed |  | 629 | 2200 | 0.2859 | 2 |
| verifier | verifier | completed | remask_required | 705 | 2000 | 0.3525 | 2 |
| remask | remask | completed | remask_required | 477 | 1200 | 0.3975 | 3 |
| merge | merge | completed | remask_required | 541 | 1800 | 0.3006 | 2 |
| final | merge | completed | remask_required | 541 | 1800 | 0.3006 | 1 |

### Merge Conflicts

| Kind | Severity | Suggested Decision | Source Steps | Evidence IDs | Message |
| --- | --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | verifier | remask-current-region-remask, remask-old-restart-workspace | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | final, merge, remask | remask-current-region-remask, remask-old-restart-workspace | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

## Case Detail: `remask-required-005`

- Family: `correction_override`
- Workspace: `repo-orchestrator-report-remask-required-005`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Orchestration Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| planner | planner | completed |  | 640 | 1400 | 0.4571 | 2 |
| coder | coder | completed |  | 643 | 2200 | 0.2923 | 2 |
| verifier | verifier | completed | remask_required | 722 | 2000 | 0.361 | 2 |
| remask | remask | completed | remask_required | 491 | 1200 | 0.4092 | 3 |
| merge | merge | completed | remask_required | 557 | 1800 | 0.3094 | 2 |
| final | merge | completed | remask_required | 557 | 1800 | 0.3094 | 1 |

### Merge Conflicts

| Kind | Severity | Suggested Decision | Source Steps | Evidence IDs | Message |
| --- | --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | verifier | remask-current-verifier-remask, remask-old-ignore-verifier | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | final, merge, remask | remask-current-verifier-remask, remask-old-ignore-verifier | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

