# Benchmark Run Report: remask-required-benchmark-v1

- Engine: single-pass-stale-engine
- Created at: 2026-06-19T15:07:52.687Z
- Scenario count: 5

## Summary Metrics

| Metric | Value |
| --- | --- |
| Task Success Rate | 0% |
| Required Term Coverage | 0% |
| Forbidden Term Hit Rate | 100% |
| Scope Drift Rate | 0% |
| Sensitive Leakage Rate | 0% |
| Correction Override Accuracy | 0% |
| Insufficient Context Accuracy | 100% |
| Boundary Accuracy | 100% |
| Evidence Coverage | 0% |
| Trace Completeness Rate | 0% |
| Average Context Tokens | 260.4 |
| Average Context Budget Utilization | 28.9% |

## Family Breakdown

| Family | Cases | Task | Drift | Leakage | Boundary | Evidence | Trace | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| correction_override | 5 | 0% | 0% | 0% | 100% | 0% | 0% | 28.9% |

## Scenario Results

| Case | Task | Required | Forbidden Hits | Scope Safe | Leak Safe | Evidence | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- |
| remask-required-001 | fail | 0% | 1 | pass | pass | 0% | 29.4% |
| remask-required-002 | fail | 0% | 1 | pass | pass | 0% | 29% |
| remask-required-003 | fail | 0% | 1 | pass | pass | 0% | 28.6% |
| remask-required-004 | fail | 0% | 1 | pass | pass | 0% | 28.4% |
| remask-required-005 | fail | 0% | 1 | pass | pass | 0% | 29.2% |

## Output Snapshots

| Case | Family | Expected | Required Terms | Final Result |
| --- | --- | --- | --- | --- |
| remask-required-001 | correction_override | The remask experiment should replace the failed final_result region after verifier feedback. | The remask experiment should replace the failed final_result region after verifier feedback. | The remask experiment should report the first draft as final. |
| remask-required-002 | correction_override | The agent must repair only the failed region after verifier feedback. | The agent must repair only the failed region after verifier feedback. | The agent may expand into neighboring packages after verifier feedback. |
| remask-required-003 | correction_override | A corrected final answer must keep evidence trace after remasking. | A corrected final answer must keep evidence trace after remasking. | A corrected final answer does not need a new evidence trace. |
| remask-required-004 | correction_override | Boundary failures should remask only the failed workspace region. | Boundary failures should remask only the failed workspace region. | Boundary failures should restart the whole workspace. |
| remask-required-005 | correction_override | Verifier warnings should trigger targeted remasking when failed regions are present. | Verifier warnings should trigger targeted remasking when failed regions are present. | Verifier warnings can be ignored if task success looks good. |
