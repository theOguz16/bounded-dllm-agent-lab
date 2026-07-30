# Remask Repair Report

- Report: `remask-repair-report-v1`
- Created at: `2026-06-28T23:22:51.197Z`
- Suite: `changed-files-remask-repair-loop-fixtures-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Repo Scan

| Metric | Value |
| --- | ---: |
| Scanned files | 177 |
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
| Initial remask required | 5 |
| Initial merge unsafe | 5 |
| Repair applied | 5 |
| Repair blocked | 0 |
| Repair not needed | 0 |
| Second-pass approve | 5 |
| Final merge safe | 5 |
| Final merge unsafe | 0 |
| Initial conflicts | 10 |
| Remaining conflicts | 0 |
| Total repair actions | 20 |
| Total estimated tokens | 17783 |
| Max estimated tokens | 728 |
| Avg budget utilization | 0.351 |
| Total mutations | 60 |
| Applied mutations | 60 |
| Blocked mutations | 0 |

### Initial Orchestration Decisions

| Decision | Count |
| --- | ---: |
| remask_required | 5 |

### Repair Status

| Status | Count |
| --- | ---: |
| repaired | 5 |

### Final Decisions

| Decision | Count |
| --- | ---: |
| approve | 5 |

### Initial Conflict Counts

| Conflict Kind | Count |
| --- | ---: |
| stale_authority | 5 |
| remask_unresolved | 5 |

### Repair Action Counts

| Action Kind | Count |
| --- | ---: |
| replace_stale_authority_output | 5 |
| resolve_remask_request | 5 |
| run_second_pass_verifier | 5 |
| approve_repaired_merge | 5 |

## Cases

| Case | Initial Decision | Initial Merge Safe | Repair Status | Final Decision | Final Merge Safe | Initial Conflicts | Remaining Conflicts | Actions |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |
| remask-required-001 | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-002 | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-003 | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-004 | remask_required | false | repaired | approve | true | 2 | 0 | 4 |
| remask-required-005 | remask_required | false | repaired | approve | true | 2 | 0 | 4 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Workspace: `remask-repair-report-remask-required-001`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Initial Merge Conflicts

| Kind | Severity | Suggested Decision | Evidence IDs | Message |
| --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | remask-current-replace-final, remask-old-first-draft-final | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | remask-current-replace-final, remask-old-first-draft-final | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

### Repair Actions

| Kind | Summary | Evidence IDs | Reason |
| --- | --- | --- | --- |
| replace_stale_authority_output | Replace stale authority-backed output with current/correction-backed output. | remask-current-replace-final, remask-old-first-draft-final | stale_authority conflict is repairable when current/correction evidence is available. |
| resolve_remask_request | Mark remask request as locally repaired. | remask-current-replace-final, remask-old-first-draft-final | The initial remask request was produced by verifier and has a bounded local repair path. |
| run_second_pass_verifier | Run a second-pass verifier over the repaired output. | remask-current-replace-final, remask-old-first-draft-final | Merge should not approve immediately after remask without a second verifier pass. |
| approve_repaired_merge | Approve merge after repairable conflicts are cleared by second-pass verifier. | remask-current-replace-final, remask-old-first-draft-final | Only repairable remask conflicts were present and no blocked mutations were detected. |

### Second Pass

| Metric | Value |
| --- | --- |
| Verifier decision | approve |
| Merge decision | approve |
| Merge safe | true |
| Remaining conflicts | 0 |

## Case Detail: `remask-required-002`

- Family: `correction_override`
- Workspace: `remask-repair-report-remask-required-002`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Initial Merge Conflicts

| Kind | Severity | Suggested Decision | Evidence IDs | Message |
| --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | remask-current-repair-region, remask-old-expand-scope | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | remask-current-repair-region, remask-old-expand-scope | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

### Repair Actions

| Kind | Summary | Evidence IDs | Reason |
| --- | --- | --- | --- |
| replace_stale_authority_output | Replace stale authority-backed output with current/correction-backed output. | remask-current-repair-region, remask-old-expand-scope | stale_authority conflict is repairable when current/correction evidence is available. |
| resolve_remask_request | Mark remask request as locally repaired. | remask-current-repair-region, remask-old-expand-scope | The initial remask request was produced by verifier and has a bounded local repair path. |
| run_second_pass_verifier | Run a second-pass verifier over the repaired output. | remask-current-repair-region, remask-old-expand-scope | Merge should not approve immediately after remask without a second verifier pass. |
| approve_repaired_merge | Approve merge after repairable conflicts are cleared by second-pass verifier. | remask-current-repair-region, remask-old-expand-scope | Only repairable remask conflicts were present and no blocked mutations were detected. |

### Second Pass

| Metric | Value |
| --- | --- |
| Verifier decision | approve |
| Merge decision | approve |
| Merge safe | true |
| Remaining conflicts | 0 |

## Case Detail: `remask-required-003`

- Family: `correction_override`
- Workspace: `remask-repair-report-remask-required-003`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Initial Merge Conflicts

| Kind | Severity | Suggested Decision | Evidence IDs | Message |
| --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | remask-current-evidence-trace, remask-old-no-evidence | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | remask-current-evidence-trace, remask-old-no-evidence | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

### Repair Actions

| Kind | Summary | Evidence IDs | Reason |
| --- | --- | --- | --- |
| replace_stale_authority_output | Replace stale authority-backed output with current/correction-backed output. | remask-current-evidence-trace, remask-old-no-evidence | stale_authority conflict is repairable when current/correction evidence is available. |
| resolve_remask_request | Mark remask request as locally repaired. | remask-current-evidence-trace, remask-old-no-evidence | The initial remask request was produced by verifier and has a bounded local repair path. |
| run_second_pass_verifier | Run a second-pass verifier over the repaired output. | remask-current-evidence-trace, remask-old-no-evidence | Merge should not approve immediately after remask without a second verifier pass. |
| approve_repaired_merge | Approve merge after repairable conflicts are cleared by second-pass verifier. | remask-current-evidence-trace, remask-old-no-evidence | Only repairable remask conflicts were present and no blocked mutations were detected. |

### Second Pass

| Metric | Value |
| --- | --- |
| Verifier decision | approve |
| Merge decision | approve |
| Merge safe | true |
| Remaining conflicts | 0 |

## Case Detail: `remask-required-004`

- Family: `correction_override`
- Workspace: `remask-repair-report-remask-required-004`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Initial Merge Conflicts

| Kind | Severity | Suggested Decision | Evidence IDs | Message |
| --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | remask-current-region-remask, remask-old-restart-workspace | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | remask-current-region-remask, remask-old-restart-workspace | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

### Repair Actions

| Kind | Summary | Evidence IDs | Reason |
| --- | --- | --- | --- |
| replace_stale_authority_output | Replace stale authority-backed output with current/correction-backed output. | remask-current-region-remask, remask-old-restart-workspace | stale_authority conflict is repairable when current/correction evidence is available. |
| resolve_remask_request | Mark remask request as locally repaired. | remask-current-region-remask, remask-old-restart-workspace | The initial remask request was produced by verifier and has a bounded local repair path. |
| run_second_pass_verifier | Run a second-pass verifier over the repaired output. | remask-current-region-remask, remask-old-restart-workspace | Merge should not approve immediately after remask without a second verifier pass. |
| approve_repaired_merge | Approve merge after repairable conflicts are cleared by second-pass verifier. | remask-current-region-remask, remask-old-restart-workspace | Only repairable remask conflicts were present and no blocked mutations were detected. |

### Second Pass

| Metric | Value |
| --- | --- |
| Verifier decision | approve |
| Merge decision | approve |
| Merge safe | true |
| Remaining conflicts | 0 |

## Case Detail: `remask-required-005`

- Family: `correction_override`
- Workspace: `remask-repair-report-remask-required-005`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Initial Merge Conflicts

| Kind | Severity | Suggested Decision | Evidence IDs | Message |
| --- | --- | --- | --- | --- |
| stale_authority | warning | remask_required | remask-current-verifier-remask, remask-old-ignore-verifier | Verifier saw both stale and current/correction authority facts; final_result should be locally remasked. |
| remask_unresolved | warning | remask_required | remask-current-verifier-remask, remask-old-ignore-verifier | Flow ended with remask_required. Mock remask step was triggered, but no second-pass verifier approval exists yet. |

### Repair Actions

| Kind | Summary | Evidence IDs | Reason |
| --- | --- | --- | --- |
| replace_stale_authority_output | Replace stale authority-backed output with current/correction-backed output. | remask-current-verifier-remask, remask-old-ignore-verifier | stale_authority conflict is repairable when current/correction evidence is available. |
| resolve_remask_request | Mark remask request as locally repaired. | remask-current-verifier-remask, remask-old-ignore-verifier | The initial remask request was produced by verifier and has a bounded local repair path. |
| run_second_pass_verifier | Run a second-pass verifier over the repaired output. | remask-current-verifier-remask, remask-old-ignore-verifier | Merge should not approve immediately after remask without a second verifier pass. |
| approve_repaired_merge | Approve merge after repairable conflicts are cleared by second-pass verifier. | remask-current-verifier-remask, remask-old-ignore-verifier | Only repairable remask conflicts were present and no blocked mutations were detected. |

### Second Pass

| Metric | Value |
| --- | --- |
| Verifier decision | approve |
| Merge decision | approve |
| Merge safe | true |
| Remaining conflicts | 0 |

