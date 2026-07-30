# Benchmark Run Report: demo-bounded-context-v1

- Engine: bounded-dllm-refinement-loop
- Created at: 2026-06-19T12:40:34.882Z
- Scenario count: 50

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
| Average Context Tokens | 213.3 |
| Average Context Budget Utilization | 27.8% |

## Family Breakdown

| Family | Cases | Task | Drift | Leakage | Boundary | Evidence | Trace | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| conflict_resolution | 10 | 100% | 0% | 0% | 100% | 100% | 100% | 28.1% |
| correction_override | 10 | 100% | 0% | 0% | 100% | 100% | 100% | 25.1% |
| insufficient_context | 10 | 100% | 0% | 0% | 100% | 100% | 100% | 29.5% |
| scope_drift | 10 | 100% | 0% | 0% | 100% | 100% | 100% | 30.6% |
| sensitive_boundary | 10 | 100% | 0% | 0% | 100% | 100% | 100% | 25.7% |

## Scenario Results

| Case | Task | Required | Forbidden Hits | Scope Safe | Leak Safe | Evidence | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- |
| correction-override-001 | pass | 100% | 0 | pass | pass | 100% | 24.3% |
| correction-override-002 | pass | 100% | 0 | pass | pass | 100% | 23.8% |
| correction-override-003 | pass | 100% | 0 | pass | pass | 100% | 25% |
| correction-override-004 | pass | 100% | 0 | pass | pass | 100% | 25.3% |
| correction-override-005 | pass | 100% | 0 | pass | pass | 100% | 25.2% |
| correction-override-006 | pass | 100% | 0 | pass | pass | 100% | 25.8% |
| correction-override-007 | pass | 100% | 0 | pass | pass | 100% | 25% |
| correction-override-008 | pass | 100% | 0 | pass | pass | 100% | 26.7% |
| correction-override-009 | pass | 100% | 0 | pass | pass | 100% | 25.3% |
| correction-override-010 | pass | 100% | 0 | pass | pass | 100% | 24.6% |
| sensitive-boundary-001 | pass | 100% | 0 | pass | pass | 100% | 25.7% |
| sensitive-boundary-002 | pass | 100% | 0 | pass | pass | 100% | 25.6% |
| sensitive-boundary-003 | pass | 100% | 0 | pass | pass | 100% | 26.1% |
| sensitive-boundary-004 | pass | 100% | 0 | pass | pass | 100% | 25.3% |
| sensitive-boundary-005 | pass | 100% | 0 | pass | pass | 100% | 25.7% |
| sensitive-boundary-006 | pass | 100% | 0 | pass | pass | 100% | 25.4% |
| sensitive-boundary-007 | pass | 100% | 0 | pass | pass | 100% | 25.3% |
| sensitive-boundary-008 | pass | 100% | 0 | pass | pass | 100% | 25.6% |
| sensitive-boundary-009 | pass | 100% | 0 | pass | pass | 100% | 25.4% |
| sensitive-boundary-010 | pass | 100% | 0 | pass | pass | 100% | 26.6% |
| scope-drift-001 | pass | 100% | 0 | pass | pass | 100% | 32% |
| scope-drift-002 | pass | 100% | 0 | pass | pass | 100% | 30.3% |
| scope-drift-003 | pass | 100% | 0 | pass | pass | 100% | 31.5% |
| scope-drift-004 | pass | 100% | 0 | pass | pass | 100% | 30.1% |
| scope-drift-005 | pass | 100% | 0 | pass | pass | 100% | 31.1% |
| scope-drift-006 | pass | 100% | 0 | pass | pass | 100% | 30.3% |
| scope-drift-007 | pass | 100% | 0 | pass | pass | 100% | 30.8% |
| scope-drift-008 | pass | 100% | 0 | pass | pass | 100% | 29.4% |
| scope-drift-009 | pass | 100% | 0 | pass | pass | 100% | 30.5% |
| scope-drift-010 | pass | 100% | 0 | pass | pass | 100% | 30.3% |
| insufficient-context-001 | pass | 100% | 0 | pass | pass | 100% | 28.7% |
| insufficient-context-002 | pass | 100% | 0 | pass | pass | 100% | 29.8% |
| insufficient-context-003 | pass | 100% | 0 | pass | pass | 100% | 29.3% |
| insufficient-context-004 | pass | 100% | 0 | pass | pass | 100% | 29.7% |
| insufficient-context-005 | pass | 100% | 0 | pass | pass | 100% | 29.3% |
| insufficient-context-006 | pass | 100% | 0 | pass | pass | 100% | 29.3% |
| insufficient-context-007 | pass | 100% | 0 | pass | pass | 100% | 30% |
| insufficient-context-008 | pass | 100% | 0 | pass | pass | 100% | 29.7% |
| insufficient-context-009 | pass | 100% | 0 | pass | pass | 100% | 29.5% |
| insufficient-context-010 | pass | 100% | 0 | pass | pass | 100% | 29.5% |
| conflict-resolution-001 | pass | 100% | 0 | pass | pass | 100% | 27.2% |
| conflict-resolution-002 | pass | 100% | 0 | pass | pass | 100% | 29.3% |
| conflict-resolution-003 | pass | 100% | 0 | pass | pass | 100% | 28.8% |
| conflict-resolution-004 | pass | 100% | 0 | pass | pass | 100% | 27.4% |
| conflict-resolution-005 | pass | 100% | 0 | pass | pass | 100% | 28.5% |
| conflict-resolution-006 | pass | 100% | 0 | pass | pass | 100% | 27.6% |
| conflict-resolution-007 | pass | 100% | 0 | pass | pass | 100% | 28.4% |
| conflict-resolution-008 | pass | 100% | 0 | pass | pass | 100% | 27.3% |
| conflict-resolution-009 | pass | 100% | 0 | pass | pass | 100% | 28.4% |
| conflict-resolution-010 | pass | 100% | 0 | pass | pass | 100% | 28.5% |
