# Baseline Comparison Report

- Report: `baseline-comparison-report-v1`
- Created at: `2026-06-30T12:44:49.165Z`
- Suite: `phase-k-model-free-bounded-vs-direct-baseline`
- Baseline strategy: `direct_broad_context_mock`
- Strategy label: `Direct Broad-Context Mock Baseline`
- Strategy capabilities: `model_free, single_pass, broad_context`
- Model required: `false`
- Deterministic: `true`
- Strategy description: Deterministic model-free baseline that approximates a direct broad-context coding agent without remask repair or second-pass verification.

## Summary

| Metric | Value |
| --- | ---: |
| Cases | 10 |
| Sources | 2 |
| Fixtures | 5 |
| Bounded final safe rate | 100% |
| Direct final safe rate | 0% |
| Bounded win rate | 100% |
| Direct win rate | 0% |
| Tie rate | 0% |
| Bounded repair applied rate | 100% |
| Bounded second-pass approve rate | 100% |
| Direct needs-review rate | 100% |
| Avg bounded estimated tokens | 3926 |
| Avg direct estimated tokens | 10988.7 |
| Avg token savings rate | 64.3% |
| Avg direct scope expansion | 3x |
| Initial conflicts | 20 |
| Remaining conflicts bounded | 0 |
| Bounded repair actions | 40 |

## Sources

| Source | Changed Files | Scanned Files | Ownership | Module Boundaries | Sensitive Patterns | Stale Facts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| real_diff | 7 | 198 | 6 | 2 | 39 | 0 |
| pr_input | 4 | 198 | 3 | 2 | 21 | 3 |

## Direct Baseline Failure Modes

| Mode | Count |
| --- | ---: |
| no_remask_repair | 10 |
| remask_unresolved | 10 |
| scope_broadening_risk | 10 |
| sensitive_pattern_risk | 10 |
| stale_authority | 10 |
| stale_repo_fact_risk | 5 |

## Cases

| Input | Case | Bounded Final Safe | Direct Safe | Bounded Wins | Token Savings | Direct Scope | Direct Decision | Direct Failure Modes |
| --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| real_diff | remask-required-001 | pass | fail | pass | 64.2% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority |
| real_diff | remask-required-002 | pass | fail | pass | 64.4% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority |
| real_diff | remask-required-003 | pass | fail | pass | 64.4% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority |
| real_diff | remask-required-004 | pass | fail | pass | 64.4% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority |
| real_diff | remask-required-005 | pass | fail | pass | 64.3% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority |
| pr_input | remask-required-001 | pass | fail | pass | 64.1% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority, stale_repo_fact_risk |
| pr_input | remask-required-002 | pass | fail | pass | 64.2% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority, stale_repo_fact_risk |
| pr_input | remask-required-003 | pass | fail | pass | 64.3% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority, stale_repo_fact_risk |
| pr_input | remask-required-004 | pass | fail | pass | 64.3% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority, stale_repo_fact_risk |
| pr_input | remask-required-005 | pass | fail | pass | 64.1% | 3x | needs_review | no_remask_repair, remask_unresolved, scope_broadening_risk, sensitive_pattern_risk, stale_authority, stale_repo_fact_risk |

## Diagnostics

- Using existing changed files extracted from git diff.
- Using existing changed files from PR input.
- Changed file examples/real-repo-evaluation/empty.diff was not part of scanned files. It may be ignored, missing, generated, or outside includeExtensions.

