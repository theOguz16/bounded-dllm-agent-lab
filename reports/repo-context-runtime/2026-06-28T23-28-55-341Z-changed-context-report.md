# Changed Files Context Report

- Report: `repo-changed-context-report-v1`
- Created at: `2026-06-28T23:28:55.341Z`
- Suite: `full-repo-vs-changed-files-context-composer-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Aggregate Comparison

| Metric | Full Repo | Changed Files Scoped | Reduction |
| --- | ---: | ---: | ---: |
| Changed files | 97 | 2 | 95 |
| Ownership entries | 24 | 2 | 22 |
| Module boundaries | 24 | 2 | 22 |
| Sensitive patterns | 46 | 3 | 43 |
| Stale facts | 3 | 3 | 0 |
| Total role-view tokens | 30266 | 16236 | 14030 |
| Avg role-view tokens | 1008.8667 | 541.2 | 467.6667 |
| Avg budget utilization | 0.593 | 0.3294 | 0.2636 |

- Role-view token reduction rate: `0.4636`

## Sufficiency

| Mode | Sufficiency | Count |
| --- | --- | ---: |
| full_repo | sufficient | 30 |
| changed_files_scoped | sufficient | 30 |

## Cases

| Case | Full Tokens | Changed Tokens | Reduction | Reduction Rate | Full Avg Util. | Changed Avg Util. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| remask-required-001 | 6126 | 3319 | 2807 | 0.4582 | 0.6005 | 0.3369 |
| remask-required-002 | 6033 | 3228 | 2805 | 0.4649 | 0.5908 | 0.3273 |
| remask-required-003 | 6012 | 3206 | 2806 | 0.4667 | 0.5888 | 0.3251 |
| remask-required-004 | 6004 | 3198 | 2806 | 0.4674 | 0.588 | 0.3244 |
| remask-required-005 | 6091 | 3285 | 2806 | 0.4607 | 0.5969 | 0.3334 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1362 | 1400 | 0.9729 | true |
| full_repo | coder | sufficient | 1254 | 2200 | 0.57 | true |
| full_repo | verifier | sufficient | 1979 | 2000 | 0.9895 | true |
| full_repo | tester | sufficient | 847 | 1400 | 0.605 | true |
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
| full_repo | coder | sufficient | 1237 | 2200 | 0.5623 | true |
| full_repo | verifier | sufficient | 1965 | 2000 | 0.9825 | true |
| full_repo | tester | sufficient | 835 | 1400 | 0.5964 | true |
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
| full_repo | planner | sufficient | 1342 | 1400 | 0.9586 | true |
| full_repo | coder | sufficient | 1235 | 2200 | 0.5614 | true |
| full_repo | verifier | sufficient | 1957 | 2000 | 0.9785 | true |
| full_repo | tester | sufficient | 834 | 1400 | 0.5957 | true |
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
| full_repo | planner | sufficient | 1341 | 1400 | 0.9579 | true |
| full_repo | coder | sufficient | 1234 | 2200 | 0.5609 | true |
| full_repo | verifier | sufficient | 1954 | 2000 | 0.977 | true |
| full_repo | tester | sufficient | 833 | 1400 | 0.595 | true |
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
| full_repo | planner | sufficient | 1356 | 1400 | 0.9686 | true |
| full_repo | coder | sufficient | 1248 | 2200 | 0.5673 | true |
| full_repo | verifier | sufficient | 1972 | 2000 | 0.986 | true |
| full_repo | tester | sufficient | 843 | 1400 | 0.6021 | true |
| full_repo | remask | sufficient | 303 | 1200 | 0.2525 | false |
| full_repo | merge | sufficient | 369 | 1800 | 0.205 | false |
| changed_files_scoped | planner | sufficient | 644 | 1400 | 0.46 | true |
| changed_files_scoped | coder | sufficient | 647 | 2200 | 0.2941 | true |
| changed_files_scoped | verifier | sufficient | 726 | 2000 | 0.363 | true |
| changed_files_scoped | tester | sufficient | 591 | 1400 | 0.4221 | true |
| changed_files_scoped | remask | sufficient | 306 | 1200 | 0.255 | false |
| changed_files_scoped | merge | sufficient | 371 | 1800 | 0.2061 | false |

