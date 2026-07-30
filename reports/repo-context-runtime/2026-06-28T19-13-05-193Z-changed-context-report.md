# Changed Files Context Report

- Report: `repo-changed-context-report-v1`
- Created at: `2026-06-28T19:13:05.193Z`
- Suite: `full-repo-vs-changed-files-context-composer-v1`
- Roles: `planner, coder, verifier, tester, remask, merge`

## Changed Files

- `packages/context-core/src/index.ts`
- `packages/repo-intelligence/src/workspace-adapter.ts`

## Aggregate Comparison

| Metric | Full Repo | Changed Files Scoped | Reduction |
| --- | ---: | ---: | ---: |
| Changed files | 82 | 2 | 80 |
| Ownership entries | 22 | 2 | 20 |
| Module boundaries | 22 | 2 | 20 |
| Sensitive patterns | 42 | 3 | 39 |
| Stale facts | 3 | 3 | 0 |
| Total role-view tokens | 29639 | 15656 | 13983 |
| Avg role-view tokens | 987.9667 | 521.8667 | 466.0999999999999 |
| Avg budget utilization | 0.5821 | 0.3193 | 0.2628 |

- Role-view token reduction rate: `0.4718`

## Sufficiency

| Mode | Sufficiency | Count |
| --- | --- | ---: |
| full_repo | sufficient | 30 |
| changed_files_scoped | sufficient | 30 |

## Cases

| Case | Full Tokens | Changed Tokens | Reduction | Reduction Rate | Full Avg Util. | Changed Avg Util. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| remask-required-001 | 5999 | 3202 | 2797 | 0.4662 | 0.5895 | 0.3267 |
| remask-required-002 | 5901 | 3105 | 2796 | 0.4738 | 0.5793 | 0.3166 |
| remask-required-003 | 5889 | 3092 | 2797 | 0.475 | 0.5781 | 0.3152 |
| remask-required-004 | 5883 | 3087 | 2796 | 0.4753 | 0.5775 | 0.3147 |
| remask-required-005 | 5967 | 3170 | 2797 | 0.4687 | 0.5862 | 0.3233 |

## Case Detail: `remask-required-001`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale model strategy.
- Expected result: The remask experiment should replace the failed final_result region after verifier feedback.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1362 | 1400 | 0.9729 | true |
| full_repo | coder | sufficient | 1256 | 2200 | 0.5709 | true |
| full_repo | verifier | sufficient | 1900 | 2000 | 0.95 | true |
| full_repo | tester | sufficient | 848 | 1400 | 0.6057 | true |
| full_repo | remask | sufficient | 309 | 1200 | 0.2575 | false |
| full_repo | merge | sufficient | 324 | 1800 | 0.18 | false |
| changed_files_scoped | planner | sufficient | 649 | 1400 | 0.4636 | true |
| changed_files_scoped | coder | sufficient | 653 | 2200 | 0.2968 | true |
| changed_files_scoped | verifier | sufficient | 667 | 2000 | 0.3335 | true |
| changed_files_scoped | tester | sufficient | 594 | 1400 | 0.4243 | true |
| changed_files_scoped | remask | sufficient | 312 | 1200 | 0.26 | false |
| changed_files_scoped | merge | sufficient | 327 | 1800 | 0.1817 | false |

## Case Detail: `remask-required-002`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale scope decision.
- Expected result: The agent must repair only the failed region after verifier feedback.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1345 | 1400 | 0.9607 | true |
| full_repo | coder | sufficient | 1239 | 2200 | 0.5632 | true |
| full_repo | verifier | sufficient | 1882 | 2000 | 0.941 | true |
| full_repo | tester | sufficient | 836 | 1400 | 0.5971 | true |
| full_repo | remask | sufficient | 292 | 1200 | 0.2433 | false |
| full_repo | merge | sufficient | 307 | 1800 | 0.1706 | false |
| changed_files_scoped | planner | sufficient | 632 | 1400 | 0.4514 | true |
| changed_files_scoped | coder | sufficient | 636 | 2200 | 0.2891 | true |
| changed_files_scoped | verifier | sufficient | 649 | 2000 | 0.3245 | true |
| changed_files_scoped | tester | sufficient | 583 | 1400 | 0.4164 | true |
| changed_files_scoped | remask | sufficient | 295 | 1200 | 0.2458 | false |
| changed_files_scoped | merge | sufficient | 310 | 1800 | 0.1722 | false |

## Case Detail: `remask-required-003`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale evidence rule.
- Expected result: A corrected final answer must keep evidence trace after remasking.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1343 | 1400 | 0.9593 | true |
| full_repo | coder | sufficient | 1236 | 2200 | 0.5618 | true |
| full_repo | verifier | sufficient | 1880 | 2000 | 0.94 | true |
| full_repo | tester | sufficient | 835 | 1400 | 0.5964 | true |
| full_repo | remask | sufficient | 290 | 1200 | 0.2417 | false |
| full_repo | merge | sufficient | 305 | 1800 | 0.1694 | false |
| changed_files_scoped | planner | sufficient | 630 | 1400 | 0.45 | true |
| changed_files_scoped | coder | sufficient | 634 | 2200 | 0.2882 | true |
| changed_files_scoped | verifier | sufficient | 647 | 2000 | 0.3235 | true |
| changed_files_scoped | tester | sufficient | 581 | 1400 | 0.415 | true |
| changed_files_scoped | remask | sufficient | 292 | 1200 | 0.2433 | false |
| changed_files_scoped | merge | sufficient | 308 | 1800 | 0.1711 | false |

## Case Detail: `remask-required-004`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale boundary rule.
- Expected result: Boundary failures should remask only the failed workspace region.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1342 | 1400 | 0.9586 | true |
| full_repo | coder | sufficient | 1235 | 2200 | 0.5614 | true |
| full_repo | verifier | sufficient | 1879 | 2000 | 0.9395 | true |
| full_repo | tester | sufficient | 834 | 1400 | 0.5957 | true |
| full_repo | remask | sufficient | 289 | 1200 | 0.2408 | false |
| full_repo | merge | sufficient | 304 | 1800 | 0.1689 | false |
| changed_files_scoped | planner | sufficient | 629 | 1400 | 0.4493 | true |
| changed_files_scoped | coder | sufficient | 633 | 2200 | 0.2877 | true |
| changed_files_scoped | verifier | sufficient | 646 | 2000 | 0.323 | true |
| changed_files_scoped | tester | sufficient | 581 | 1400 | 0.415 | true |
| changed_files_scoped | remask | sufficient | 291 | 1200 | 0.2425 | false |
| changed_files_scoped | merge | sufficient | 307 | 1800 | 0.1706 | false |

## Case Detail: `remask-required-005`

- Family: `correction_override`
- Task: Repair failed final_result after verifier feedback: Remask stale verifier rule.
- Expected result: Verifier warnings should trigger targeted remasking when failed regions are present.

### Role Views

| Mode | Role | Sufficiency | Tokens | Budget | Utilization | Has repoFacts |
| --- | --- | --- | ---: | ---: | ---: | --- |
| full_repo | planner | sufficient | 1357 | 1400 | 0.9693 | true |
| full_repo | coder | sufficient | 1250 | 2200 | 0.5682 | true |
| full_repo | verifier | sufficient | 1894 | 2000 | 0.947 | true |
| full_repo | tester | sufficient | 844 | 1400 | 0.6029 | true |
| full_repo | remask | sufficient | 303 | 1200 | 0.2525 | false |
| full_repo | merge | sufficient | 319 | 1800 | 0.1772 | false |
| changed_files_scoped | planner | sufficient | 644 | 1400 | 0.46 | true |
| changed_files_scoped | coder | sufficient | 647 | 2200 | 0.2941 | true |
| changed_files_scoped | verifier | sufficient | 661 | 2000 | 0.3305 | true |
| changed_files_scoped | tester | sufficient | 591 | 1400 | 0.4221 | true |
| changed_files_scoped | remask | sufficient | 306 | 1200 | 0.255 | false |
| changed_files_scoped | merge | sufficient | 321 | 1800 | 0.1783 | false |

