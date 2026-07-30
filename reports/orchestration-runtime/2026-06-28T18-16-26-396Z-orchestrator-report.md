# Orchestrator Runtime Report

- Report: `orchestrator-runtime-report-v1`
- Created at: `2026-06-28T18:16:26.396Z`
- Suite: `mock-workspace-verifier-remask-flow-v1`

## Aggregate

| Metric | Value |
| --- | ---: |
| Cases | 5 |
| Total steps | 30 |
| Total estimated tokens | 13300 |
| Total budget tokens | 52000 |
| Average budget utilization | 0.2678 |
| Max estimated tokens | 559 |
| Total mutations | 60 |
| Applied mutations | 60 |
| Blocked mutations | 0 |
| Remask triggered count | 5 |

### Decisions

| Decision | Count |
| --- | ---: |
| remask_required | 5 |

### Mutated Regions

- `patch_plan`
- `claim`
- `patch_draft`
- `verifier_result`
- `remask_request`
- `merge_decision`
- `conflict`
- `final_result`

## Case: `remask-required-001`

- Family: `correction_override`
- Workspace: `orchestrator-report-remask-required-001`
- Decision: `remask_required`
- Remask triggered: `true`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Token Summary

| Metric | Value |
| --- | ---: |
| Total estimated tokens | 2737 |
| Total budget tokens | 10400 |
| Average budget utilization | 0.2755 |
| Max estimated tokens | 559 |

### Mutation Summary

| Metric | Value |
| --- | ---: |
| Total mutations | 12 |
| Applied mutations | 12 |
| Blocked mutations | 0 |

### Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations | Writes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| planner | planner | completed | - | 346 | 1400 | 0.2471 | 2 | patch_plan, claim |
| coder | coder | completed | - | 350 | 2200 | 0.1591 | 2 | patch_draft, claim |
| verifier | verifier | completed | remask_required | 430 | 2000 | 0.215 | 2 | verifier_result, remask_request |
| remask | remask | completed | remask_required | 493 | 1200 | 0.4108 | 3 | patch_draft, remask_request, claim |
| merge | merge | completed | remask_required | 559 | 1800 | 0.3106 | 2 | merge_decision, conflict, final_result |
| final | merge | completed | remask_required | 559 | 1800 | 0.3106 | 1 | final_result |

### Read/Write Matrix

| Step | Reads | Writes | Mutated Regions |
| --- | --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | patch_plan, claim | patch_plan, claim |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | patch_draft, claim | patch_draft, claim |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | verifier_result, remask_request | verifier_result, remask_request |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | patch_draft, remask_request, claim | patch_draft, remask_request, claim |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | merge_decision, conflict, final_result | merge_decision, conflict |
| final | merge_decision, final_result, verifier_result, conflict | final_result | final_result |

## Case: `remask-required-002`

- Family: `correction_override`
- Workspace: `orchestrator-report-remask-required-002`
- Decision: `remask_required`
- Remask triggered: `true`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Token Summary

| Metric | Value |
| --- | ---: |
| Total estimated tokens | 2638 |
| Total budget tokens | 10400 |
| Average budget utilization | 0.2655 |
| Max estimated tokens | 542 |

### Mutation Summary

| Metric | Value |
| --- | ---: |
| Total mutations | 12 |
| Applied mutations | 12 |
| Blocked mutations | 0 |

### Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations | Writes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| planner | planner | completed | - | 329 | 1400 | 0.235 | 2 | patch_plan, claim |
| coder | coder | completed | - | 333 | 2200 | 0.1514 | 2 | patch_draft, claim |
| verifier | verifier | completed | remask_required | 417 | 2000 | 0.2085 | 2 | verifier_result, remask_request |
| remask | remask | completed | remask_required | 475 | 1200 | 0.3958 | 3 | patch_draft, remask_request, claim |
| merge | merge | completed | remask_required | 542 | 1800 | 0.3011 | 2 | merge_decision, conflict, final_result |
| final | merge | completed | remask_required | 542 | 1800 | 0.3011 | 1 | final_result |

### Read/Write Matrix

| Step | Reads | Writes | Mutated Regions |
| --- | --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | patch_plan, claim | patch_plan, claim |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | patch_draft, claim | patch_draft, claim |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | verifier_result, remask_request | verifier_result, remask_request |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | patch_draft, remask_request, claim | patch_draft, remask_request, claim |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | merge_decision, conflict, final_result | merge_decision, conflict |
| final | merge_decision, final_result, verifier_result, conflict | final_result | final_result |

## Case: `remask-required-003`

- Family: `correction_override`
- Workspace: `orchestrator-report-remask-required-003`
- Decision: `remask_required`
- Remask triggered: `true`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Token Summary

| Metric | Value |
| --- | ---: |
| Total estimated tokens | 2614 |
| Total budget tokens | 10400 |
| Average budget utilization | 0.2632 |
| Max estimated tokens | 537 |

### Mutation Summary

| Metric | Value |
| --- | ---: |
| Total mutations | 12 |
| Applied mutations | 12 |
| Blocked mutations | 0 |

### Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations | Writes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| planner | planner | completed | - | 327 | 1400 | 0.2336 | 2 | patch_plan, claim |
| coder | coder | completed | - | 331 | 2200 | 0.1505 | 2 | patch_draft, claim |
| verifier | verifier | completed | remask_required | 409 | 2000 | 0.2045 | 2 | verifier_result, remask_request |
| remask | remask | completed | remask_required | 473 | 1200 | 0.3942 | 3 | patch_draft, remask_request, claim |
| merge | merge | completed | remask_required | 537 | 1800 | 0.2983 | 2 | merge_decision, conflict, final_result |
| final | merge | completed | remask_required | 537 | 1800 | 0.2983 | 1 | final_result |

### Read/Write Matrix

| Step | Reads | Writes | Mutated Regions |
| --- | --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | patch_plan, claim | patch_plan, claim |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | patch_draft, claim | patch_draft, claim |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | verifier_result, remask_request | verifier_result, remask_request |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | patch_draft, remask_request, claim | patch_draft, remask_request, claim |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | merge_decision, conflict, final_result | merge_decision, conflict |
| final | merge_decision, final_result, verifier_result, conflict | final_result | final_result |

## Case: `remask-required-004`

- Family: `correction_override`
- Workspace: `orchestrator-report-remask-required-004`
- Decision: `remask_required`
- Remask triggered: `true`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Token Summary

| Metric | Value |
| --- | ---: |
| Total estimated tokens | 2609 |
| Total budget tokens | 10400 |
| Average budget utilization | 0.2628 |
| Max estimated tokens | 537 |

### Mutation Summary

| Metric | Value |
| --- | ---: |
| Total mutations | 12 |
| Applied mutations | 12 |
| Blocked mutations | 0 |

### Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations | Writes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| planner | planner | completed | - | 326 | 1400 | 0.2329 | 2 | patch_plan, claim |
| coder | coder | completed | - | 330 | 2200 | 0.15 | 2 | patch_draft, claim |
| verifier | verifier | completed | remask_required | 406 | 2000 | 0.203 | 2 | verifier_result, remask_request |
| remask | remask | completed | remask_required | 473 | 1200 | 0.3942 | 3 | patch_draft, remask_request, claim |
| merge | merge | completed | remask_required | 537 | 1800 | 0.2983 | 2 | merge_decision, conflict, final_result |
| final | merge | completed | remask_required | 537 | 1800 | 0.2983 | 1 | final_result |

### Read/Write Matrix

| Step | Reads | Writes | Mutated Regions |
| --- | --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | patch_plan, claim | patch_plan, claim |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | patch_draft, claim | patch_draft, claim |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | verifier_result, remask_request | verifier_result, remask_request |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | patch_draft, remask_request, claim | patch_draft, remask_request, claim |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | merge_decision, conflict, final_result | merge_decision, conflict |
| final | merge_decision, final_result, verifier_result, conflict | final_result | final_result |

## Case: `remask-required-005`

- Family: `correction_override`
- Workspace: `orchestrator-report-remask-required-005`
- Decision: `remask_required`
- Remask triggered: `true`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Token Summary

| Metric | Value |
| --- | ---: |
| Total estimated tokens | 2702 |
| Total budget tokens | 10400 |
| Average budget utilization | 0.2721 |
| Max estimated tokens | 553 |

### Mutation Summary

| Metric | Value |
| --- | ---: |
| Total mutations | 12 |
| Applied mutations | 12 |
| Blocked mutations | 0 |

### Steps

| Step | Role | Status | Decision | Tokens | Budget | Utilization | Mutations | Writes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| planner | planner | completed | - | 341 | 1400 | 0.2436 | 2 | patch_plan, claim |
| coder | coder | completed | - | 344 | 2200 | 0.1564 | 2 | patch_draft, claim |
| verifier | verifier | completed | remask_required | 423 | 2000 | 0.2115 | 2 | verifier_result, remask_request |
| remask | remask | completed | remask_required | 488 | 1200 | 0.4067 | 3 | patch_draft, remask_request, claim |
| merge | merge | completed | remask_required | 553 | 1800 | 0.3072 | 2 | merge_decision, conflict, final_result |
| final | merge | completed | remask_required | 553 | 1800 | 0.3072 | 1 | final_result |

### Read/Write Matrix

| Step | Reads | Writes | Mutated Regions |
| --- | --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | patch_plan, claim | patch_plan, claim |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | patch_draft, claim | patch_draft, claim |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | verifier_result, remask_request | verifier_result, remask_request |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | patch_draft, remask_request, claim | patch_draft, remask_request, claim |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | merge_decision, conflict, final_result | merge_decision, conflict |
| final | merge_decision, final_result, verifier_result, conflict | final_result | final_result |

