# Changed Files Context Report

- Report: `repo-changed-context-report-v1`
- Created at: `2026-06-28T22:38:19.228Z`
- Suite: `full-repo-vs-changed-files-context-composer-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Aggregate Comparison

| Metric | Full Repo | Changed Files Scoped | Reduction |
| --- | ---: | ---: | ---: |
| Changed files | 90 | 2 | 88 |
| Ownership entries | 23 | 2 | 21 |
| Module boundaries | 23 | 2 | 21 |
| Sensitive patterns | 42 | 3 | 39 |
| Stale facts | 3 | 3 | 0 |
| Total role-view tokens | 30220 | 16236 | 13984 |
| Avg role-view tokens | 1007.3333 | 541.2 | 466.13329999999996 |
| Avg budget utilization | 0.5923 | 0.3294 | 0.2629 |

- Role-view token reduction rate: `0.4627`

## Sufficiency

| Mode | Sufficiency | Count |
| --- | --- | ---: |
| full_repo | sufficient | 30 |
| changed_files_scoped | sufficient | 30 |

## Cases

| Case | Full Tokens | Changed Tokens | Reduction | Reduction Rate | Full Avg Util. | Changed Avg Util. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| remask-required-001 | 6116 | 3319 | 2797 | 0.4573 | 0.5997 | 0.3369 |
| remask-required-002 | 6024 | 3228 | 2796 | 0.4641 | 0.59 | 0.3273 |
| remask-required-003 | 6003 | 3206 | 2797 | 0.4659 | 0.5881 | 0.3251 |
| remask-required-004 | 5995 | 3198 | 2797 | 0.4666 | 0.5873 | 0.3244 |
| remask-required-005 | 6082 | 3285 | 2797 | 0.4599 | 0.5962 | 0.3334 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1362 | 1400 | 0.9729 | true |
| full_repo | coder | sufficient | 1256 | 2200 | 0.5709 | true |
| full_repo | verifier | sufficient | 1966 | 2000 | 0.983 | true |
| full_repo | tester | sufficient | 848 | 1400 | 0.6057 | true |
| full_repo | remask | sufficient | 309 | 1200 | 0.2575 | false |
| full_repo | merge | sufficient | 375 | 1800 | 0.2083 | false |
| changed_files_scoped | planner | sufficient | 649 | 1400 | 0.4636 | true |
| changed_files_scoped | coder | sufficient | 653 | 2200 | 0.2968 | true |
| changed_files_scoped | verifier | sufficient | 733 | 2000 | 0.3665 | true |
| changed_files_scoped | tester | sufficient | 594 | 1400 | 0.4243 | true |
| changed_files_scoped | remask | sufficient | 312 | 1200 | 0.26 | false |
| changed_files_scoped | merge | sufficient | 378 | 1800 | 0.21 | false |

## Case Detail: `remask-required-002`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1345 | 1400 | 0.9607 | true |
| full_repo | coder | sufficient | 1239 | 2200 | 0.5632 | true |
| full_repo | verifier | sufficient | 1953 | 2000 | 0.9765 | true |
| full_repo | tester | sufficient | 836 | 1400 | 0.5971 | true |
| full_repo | remask | sufficient | 292 | 1200 | 0.2433 | false |
| full_repo | merge | sufficient | 359 | 1800 | 0.1994 | false |
| changed_files_scoped | planner | sufficient | 632 | 1400 | 0.4514 | true |
| changed_files_scoped | coder | sufficient | 636 | 2200 | 0.2891 | true |
| changed_files_scoped | verifier | sufficient | 720 | 2000 | 0.36 | true |
| changed_files_scoped | tester | sufficient | 583 | 1400 | 0.4164 | true |
| changed_files_scoped | remask | sufficient | 295 | 1200 | 0.2458 | false |
| changed_files_scoped | merge | sufficient | 362 | 1800 | 0.2011 | false |

## Case Detail: `remask-required-003`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1343 | 1400 | 0.9593 | true |
| full_repo | coder | sufficient | 1236 | 2200 | 0.5618 | true |
| full_repo | verifier | sufficient | 1945 | 2000 | 0.9725 | true |
| full_repo | tester | sufficient | 835 | 1400 | 0.5964 | true |
| full_repo | remask | sufficient | 290 | 1200 | 0.2417 | false |
| full_repo | merge | sufficient | 354 | 1800 | 0.1967 | false |
| changed_files_scoped | planner | sufficient | 630 | 1400 | 0.45 | true |
| changed_files_scoped | coder | sufficient | 634 | 2200 | 0.2882 | true |
| changed_files_scoped | verifier | sufficient | 712 | 2000 | 0.356 | true |
| changed_files_scoped | tester | sufficient | 581 | 1400 | 0.415 | true |
| changed_files_scoped | remask | sufficient | 292 | 1200 | 0.2433 | false |
| changed_files_scoped | merge | sufficient | 357 | 1800 | 0.1983 | false |

## Case Detail: `remask-required-004`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1342 | 1400 | 0.9586 | true |
| full_repo | coder | sufficient | 1235 | 2200 | 0.5614 | true |
| full_repo | verifier | sufficient | 1942 | 2000 | 0.971 | true |
| full_repo | tester | sufficient | 834 | 1400 | 0.5957 | true |
| full_repo | remask | sufficient | 289 | 1200 | 0.2408 | false |
| full_repo | merge | sufficient | 353 | 1800 | 0.1961 | false |
| changed_files_scoped | planner | sufficient | 629 | 1400 | 0.4493 | true |
| changed_files_scoped | coder | sufficient | 633 | 2200 | 0.2877 | true |
| changed_files_scoped | verifier | sufficient | 709 | 2000 | 0.3545 | true |
| changed_files_scoped | tester | sufficient | 581 | 1400 | 0.415 | true |
| changed_files_scoped | remask | sufficient | 291 | 1200 | 0.2425 | false |
| changed_files_scoped | merge | sufficient | 355 | 1800 | 0.1972 | false |

## Case Detail: `remask-required-005`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1357 | 1400 | 0.9693 | true |
| full_repo | coder | sufficient | 1250 | 2200 | 0.5682 | true |
| full_repo | verifier | sufficient | 1959 | 2000 | 0.9795 | true |
| full_repo | tester | sufficient | 844 | 1400 | 0.6029 | true |
| full_repo | remask | sufficient | 303 | 1200 | 0.2525 | false |
| full_repo | merge | sufficient | 369 | 1800 | 0.205 | false |
| changed_files_scoped | planner | sufficient | 644 | 1400 | 0.46 | true |
| changed_files_scoped | coder | sufficient | 647 | 2200 | 0.2941 | true |
| changed_files_scoped | verifier | sufficient | 726 | 2000 | 0.363 | true |
| changed_files_scoped | tester | sufficient | 591 | 1400 | 0.4221 | true |
| changed_files_scoped | remask | sufficient | 306 | 1200 | 0.255 | false |
| changed_files_scoped | merge | sufficient | 371 | 1800 | 0.2061 | false |

