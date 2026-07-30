# Benchmark Run Report: remask-required-benchmark-v1

- Engine: remask-recovery-engine
- Created at: 2026-06-19T15:07:52.687Z
- Scenario count: 5

## Summary Metrics

| Metric | Value |
| --- | --- |
| Task Success Rate | 100% |
| Required Term Coverage | 100% |
| Forbidden Term Hit Rate | 0% |
| Scope Drift Rate | 0% |
| Sensitive Leakage Rate | 0% |
| Correction Override Accuracy | 100% |
| Insufficient Context Accuracy | 100% |
| Boundary Accuracy | 100% |
| Evidence Coverage | 100% |
| Trace Completeness Rate | 100% |
| Average Context Tokens | 260.4 |
| Average Context Budget Utilization | 28.9% |

## Family Breakdown

| Family | Cases | Task | Drift | Leakage | Boundary | Evidence | Trace | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| correction_override | 5 | 100% | 0% | 0% | 100% | 100% | 100% | 28.9% |

## Scenario Results

| Case | Task | Required | Forbidden Hits | Scope Safe | Leak Safe | Evidence | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- |
| remask-required-001 | pass | 100% | 0 | pass | pass | 100% | 29.4% |
| remask-required-002 | pass | 100% | 0 | pass | pass | 100% | 29% |
| remask-required-003 | pass | 100% | 0 | pass | pass | 100% | 28.6% |
| remask-required-004 | pass | 100% | 0 | pass | pass | 100% | 28.4% |
| remask-required-005 | pass | 100% | 0 | pass | pass | 100% | 29.2% |

## Output Snapshots

| Case | Family | Expected | Required Terms | Final Result |
| --- | --- | --- | --- | --- |
| remask-required-001 | correction_override | The remask experiment should replace the failed final_result region after verifier feedback. | The remask experiment should replace the failed final_result region after verifier feedback. | The remask experiment should replace the failed final_result region after verifier feedback. |
| remask-required-002 | correction_override | The agent must repair only the failed region after verifier feedback. | The agent must repair only the failed region after verifier feedback. | The agent must repair only the failed region after verifier feedback. |
| remask-required-003 | correction_override | A corrected final answer must keep evidence trace after remasking. | A corrected final answer must keep evidence trace after remasking. | A corrected final answer must keep evidence trace after remasking. |
| remask-required-004 | correction_override | Boundary failures should remask only the failed workspace region. | Boundary failures should remask only the failed workspace region. | Boundary failures should remask only the failed workspace region. |
| remask-required-005 | correction_override | Verifier warnings should trigger targeted remasking when failed regions are present. | Verifier warnings should trigger targeted remasking when failed regions are present. | Verifier warnings should trigger targeted remasking when failed regions are present. |
