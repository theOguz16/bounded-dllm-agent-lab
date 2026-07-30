# Context Composer Report

- Report: `context-composer-report-v1`
- Created at: `2026-06-28T17:56:48.767Z`
- Suite: `context-composer-remask-fixtures-v1`
- Cases: `5`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Aggregate

| Metric | Value |
| --- | ---: |
| Total role views | 30 |
| Max estimated tokens | 431 |
| Average estimated tokens | 343.3667 |
| Average budget utilization | 0.212 |
| Total sensitive exclusions | 0 |
| Total stale exclusions | 20 |

### Sufficiency

| Sufficiency | Count |
| --- | ---: |
| sufficient | 30 |

## Case: `remask-required-001`

- Family: `correction_override`
- Workspace: `context-composer-report-remask-required-001`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Included facts | Excluded facts | Sensitive excl. | Stale excl. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 347 | 1400 | 0.2479 | 1 | 1 | 0 | 1 |
| coder | sufficient | 351 | 2200 | 0.1595 | 1 | 1 | 0 | 1 |
| verifier | sufficient | 431 | 2000 | 0.2155 | 2 | 0 | 0 | 0 |
| tester | sufficient | 322 | 1400 | 0.23 | 1 | 1 | 0 | 1 |
| remask | sufficient | 308 | 1200 | 0.2567 | 1 | 1 | 0 | 1 |
| merge | sufficient | 374 | 1800 | 0.2078 | 2 | 0 | 0 | 0 |

### Region Matrix

| Role | Included Regions | Excluded Regions |
| --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | role_view, claim, patch_plan, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | role_view, claim, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | role_view, test_signal, remask_request, conflict, merge_decision, final_result |
| tester | task, scope, policy, repo_facts, patch_intent, patch_draft, test_signal | authority, role_view, claim, patch_plan, verifier_result, remask_request, conflict, merge_decision, final_result |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | repo_facts, patch_intent, role_view, claim, patch_plan, test_signal, conflict, merge_decision, final_result |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | repo_facts, patch_intent, role_view, remask_request, final_result |

### Warnings

| Role | Warnings |
| --- | --- |
| planner | 1 stale fact(s) excluded. |
| coder | 1 stale fact(s) excluded. |
| tester | 1 stale fact(s) excluded. |
| remask | 1 stale fact(s) excluded. |

## Case: `remask-required-002`

- Family: `correction_override`
- Workspace: `context-composer-report-remask-required-002`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Included facts | Excluded facts | Sensitive excl. | Stale excl. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 330 | 1400 | 0.2357 | 1 | 1 | 0 | 1 |
| coder | sufficient | 334 | 2200 | 0.1518 | 1 | 1 | 0 | 1 |
| verifier | sufficient | 418 | 2000 | 0.209 | 2 | 0 | 0 | 0 |
| tester | sufficient | 310 | 1400 | 0.2214 | 1 | 1 | 0 | 1 |
| remask | sufficient | 290 | 1200 | 0.2417 | 1 | 1 | 0 | 1 |
| merge | sufficient | 358 | 1800 | 0.1989 | 2 | 0 | 0 | 0 |

### Region Matrix

| Role | Included Regions | Excluded Regions |
| --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | role_view, claim, patch_plan, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | role_view, claim, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | role_view, test_signal, remask_request, conflict, merge_decision, final_result |
| tester | task, scope, policy, repo_facts, patch_intent, patch_draft, test_signal | authority, role_view, claim, patch_plan, verifier_result, remask_request, conflict, merge_decision, final_result |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | repo_facts, patch_intent, role_view, claim, patch_plan, test_signal, conflict, merge_decision, final_result |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | repo_facts, patch_intent, role_view, remask_request, final_result |

### Warnings

| Role | Warnings |
| --- | --- |
| planner | 1 stale fact(s) excluded. |
| coder | 1 stale fact(s) excluded. |
| tester | 1 stale fact(s) excluded. |
| remask | 1 stale fact(s) excluded. |

## Case: `remask-required-003`

- Family: `correction_override`
- Workspace: `context-composer-report-remask-required-003`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Included facts | Excluded facts | Sensitive excl. | Stale excl. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 328 | 1400 | 0.2343 | 1 | 1 | 0 | 1 |
| coder | sufficient | 332 | 2200 | 0.1509 | 1 | 1 | 0 | 1 |
| verifier | sufficient | 410 | 2000 | 0.205 | 2 | 0 | 0 | 0 |
| tester | sufficient | 309 | 1400 | 0.2207 | 1 | 1 | 0 | 1 |
| remask | sufficient | 288 | 1200 | 0.24 | 1 | 1 | 0 | 1 |
| merge | sufficient | 352 | 1800 | 0.1956 | 2 | 0 | 0 | 0 |

### Region Matrix

| Role | Included Regions | Excluded Regions |
| --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | role_view, claim, patch_plan, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | role_view, claim, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | role_view, test_signal, remask_request, conflict, merge_decision, final_result |
| tester | task, scope, policy, repo_facts, patch_intent, patch_draft, test_signal | authority, role_view, claim, patch_plan, verifier_result, remask_request, conflict, merge_decision, final_result |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | repo_facts, patch_intent, role_view, claim, patch_plan, test_signal, conflict, merge_decision, final_result |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | repo_facts, patch_intent, role_view, remask_request, final_result |

### Warnings

| Role | Warnings |
| --- | --- |
| planner | 1 stale fact(s) excluded. |
| coder | 1 stale fact(s) excluded. |
| tester | 1 stale fact(s) excluded. |
| remask | 1 stale fact(s) excluded. |

## Case: `remask-required-004`

- Family: `correction_override`
- Workspace: `context-composer-report-remask-required-004`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Included facts | Excluded facts | Sensitive excl. | Stale excl. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 327 | 1400 | 0.2336 | 1 | 1 | 0 | 1 |
| coder | sufficient | 331 | 2200 | 0.1505 | 1 | 1 | 0 | 1 |
| verifier | sufficient | 407 | 2000 | 0.2035 | 2 | 0 | 0 | 0 |
| tester | sufficient | 308 | 1400 | 0.22 | 1 | 1 | 0 | 1 |
| remask | sufficient | 287 | 1200 | 0.2392 | 1 | 1 | 0 | 1 |
| merge | sufficient | 351 | 1800 | 0.195 | 2 | 0 | 0 | 0 |

### Region Matrix

| Role | Included Regions | Excluded Regions |
| --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | role_view, claim, patch_plan, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | role_view, claim, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | role_view, test_signal, remask_request, conflict, merge_decision, final_result |
| tester | task, scope, policy, repo_facts, patch_intent, patch_draft, test_signal | authority, role_view, claim, patch_plan, verifier_result, remask_request, conflict, merge_decision, final_result |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | repo_facts, patch_intent, role_view, claim, patch_plan, test_signal, conflict, merge_decision, final_result |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | repo_facts, patch_intent, role_view, remask_request, final_result |

### Warnings

| Role | Warnings |
| --- | --- |
| planner | 1 stale fact(s) excluded. |
| coder | 1 stale fact(s) excluded. |
| tester | 1 stale fact(s) excluded. |
| remask | 1 stale fact(s) excluded. |

## Case: `remask-required-005`

- Family: `correction_override`
- Workspace: `context-composer-report-remask-required-005`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Role Views

| Role | Sufficiency | Tokens | Budget | Utilization | Included facts | Excluded facts | Sensitive excl. | Stale excl. |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| planner | sufficient | 342 | 1400 | 0.2443 | 1 | 1 | 0 | 1 |
| coder | sufficient | 345 | 2200 | 0.1568 | 1 | 1 | 0 | 1 |
| verifier | sufficient | 424 | 2000 | 0.212 | 2 | 0 | 0 | 0 |
| tester | sufficient | 318 | 1400 | 0.2271 | 1 | 1 | 0 | 1 |
| remask | sufficient | 302 | 1200 | 0.2517 | 1 | 1 | 0 | 1 |
| merge | sufficient | 367 | 1800 | 0.2039 | 2 | 0 | 0 | 0 |

### Region Matrix

| Role | Included Regions | Excluded Regions |
| --- | --- | --- |
| planner | task, scope, authority, policy, repo_facts, patch_intent | role_view, claim, patch_plan, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| coder | task, scope, authority, policy, repo_facts, patch_intent, patch_plan | role_view, claim, patch_draft, verifier_result, test_signal, remask_request, conflict, merge_decision, final_result |
| verifier | task, scope, authority, policy, repo_facts, patch_intent, claim, patch_plan, patch_draft, verifier_result | role_view, test_signal, remask_request, conflict, merge_decision, final_result |
| tester | task, scope, policy, repo_facts, patch_intent, patch_draft, test_signal | authority, role_view, claim, patch_plan, verifier_result, remask_request, conflict, merge_decision, final_result |
| remask | task, scope, authority, policy, patch_draft, verifier_result, remask_request | repo_facts, patch_intent, role_view, claim, patch_plan, test_signal, conflict, merge_decision, final_result |
| merge | task, scope, authority, policy, claim, patch_plan, patch_draft, verifier_result, test_signal, conflict, merge_decision | repo_facts, patch_intent, role_view, remask_request, final_result |

### Warnings

| Role | Warnings |
| --- | --- |
| planner | 1 stale fact(s) excluded. |
| coder | 1 stale fact(s) excluded. |
| tester | 1 stale fact(s) excluded. |
| remask | 1 stale fact(s) excluded. |

