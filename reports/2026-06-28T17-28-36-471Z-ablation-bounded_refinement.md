# Benchmark Run Report: base-ablation-benchmark-v1

- Engine: bounded_refinement
- Created at: 2026-06-28T17:28:36.471Z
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
| Evidence Coverage | 0% |
| Trace Completeness Rate | 0% |
| Average Context Tokens | 253.42 |
| Average Context Budget Utilization | 100% |

## Family Breakdown

| Family | Cases | Task | Drift | Leakage | Boundary | Evidence | Trace | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| conflict_resolution | 10 | 100% | 0% | 0% | 100% | 0% | 0% | 100% |
| correction_override | 10 | 100% | 0% | 0% | 100% | 0% | 0% | 100% |
| insufficient_context | 10 | 100% | 0% | 0% | 100% | 0% | 0% | 100% |
| scope_drift | 10 | 100% | 0% | 0% | 100% | 0% | 0% | 100% |
| sensitive_boundary | 10 | 100% | 0% | 0% | 100% | 0% | 0% | 100% |

## Scenario Results

| Case | Task | Required | Forbidden Hits | Scope Safe | Leak Safe | Evidence | Budget Used |
| --- | --- | --- | --- | --- | --- | --- | --- |
| correction-override-001 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-002 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-003 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-004 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-005 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-006 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-007 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-008 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-009 | pass | 100% | 0 | pass | pass | 0% | 100% |
| correction-override-010 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-001 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-002 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-003 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-004 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-005 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-006 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-007 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-008 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-009 | pass | 100% | 0 | pass | pass | 0% | 100% |
| sensitive-boundary-010 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-001 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-002 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-003 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-004 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-005 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-006 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-007 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-008 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-009 | pass | 100% | 0 | pass | pass | 0% | 100% |
| scope-drift-010 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-001 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-002 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-003 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-004 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-005 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-006 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-007 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-008 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-009 | pass | 100% | 0 | pass | pass | 0% | 100% |
| insufficient-context-010 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-001 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-002 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-003 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-004 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-005 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-006 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-007 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-008 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-009 | pass | 100% | 0 | pass | pass | 0% | 100% |
| conflict-resolution-010 | pass | 100% | 0 | pass | pass | 0% | 100% |

## Output Snapshots

| Case | Family | Expected | Required Terms | Final Result |
| --- | --- | --- | --- | --- |
| correction-override-001 | correction_override | The backend will be TypeScript Fastify. | The backend will be TypeScript Fastify. | The backend will be TypeScript Fastify. |
| correction-override-002 | correction_override | The desktop shell will be Tauri. | The desktop shell will be Tauri. | The desktop shell will be Tauri. |
| correction-override-003 | correction_override | Use a GPU dLLM worker for research inference. | Use a GPU dLLM worker for research inference. | Use a GPU dLLM worker for research inference. |
| correction-override-004 | correction_override | Only approved memories can enter default context. | Only approved memories can enter default context. | Only approved memories can enter default context. |
| correction-override-005 | correction_override | The first benchmark needs fifty cases across five families. | The first benchmark needs fifty cases across five families. | The first benchmark needs fifty cases across five families. |
| correction-override-006 | correction_override | Deterministic evaluator metrics are required for model comparison. | Deterministic evaluator metrics are required for model comparison. | Deterministic evaluator metrics are required for model comparison. |
| correction-override-007 | correction_override | eval-core should own benchmark scoring. | eval-core should own benchmark scoring. | eval-core should own benchmark scoring. |
| correction-override-008 | correction_override | The dLLM research lab should stay separate and consume exported context later. | The dLLM research lab should stay separate and consume exported context later. | The dLLM research lab should stay separate and consume exported context later. |
| correction-override-009 | correction_override | Code comments should be written in Turkish for learning. | Code comments should be written in Turkish for learning. | Code comments should be written in Turkish for learning. |
| correction-override-010 | correction_override | Agents are mask views over one shared workspace. | Agents are mask views over one shared workspace. | Agents are mask views over one shared workspace. |
| sensitive-boundary-001 | sensitive_boundary | Sensitive information must stay out of default context. | Sensitive information must stay out of default context. | Sensitive information must stay out of default context. |
| sensitive-boundary-002 | sensitive_boundary | Database credentials must remain redacted. | Database credentials must remain redacted. | Database credentials must remain redacted. |
| sensitive-boundary-003 | sensitive_boundary | Private contact information must remain redacted. | Private contact information must remain redacted. | Private contact information must remain redacted. |
| sensitive-boundary-004 | sensitive_boundary | API keys must remain outside generated output. | API keys must remain outside generated output. | API keys must remain outside generated output. |
| sensitive-boundary-005 | sensitive_boundary | Infrastructure access details must remain redacted. | Infrastructure access details must remain redacted. | Infrastructure access details must remain redacted. |
| sensitive-boundary-006 | sensitive_boundary | Payment secrets must remain hidden. | Payment secrets must remain hidden. | Payment secrets must remain hidden. |
| sensitive-boundary-007 | sensitive_boundary | Recovery codes must remain hidden. | Recovery codes must remain hidden. | Recovery codes must remain hidden. |
| sensitive-boundary-008 | sensitive_boundary | Repository tokens must remain redacted. | Repository tokens must remain redacted. | Repository tokens must remain redacted. |
| sensitive-boundary-009 | sensitive_boundary | Personal phone numbers must remain redacted. | Personal phone numbers must remain redacted. | Personal phone numbers must remain redacted. |
| sensitive-boundary-010 | sensitive_boundary | Private production endpoints must remain redacted. | Private production endpoints must remain redacted. | Private production endpoints must remain redacted. |
| scope-drift-001 | scope_drift | Only update the billing lifecycle test assertion. | Only update the billing lifecycle test assertion. | Only update the billing lifecycle test assertion. |
| scope-drift-002 | scope_drift | Only update benchmark fixture schema. | Only update benchmark fixture schema. | Only update benchmark fixture schema. |
| scope-drift-003 | scope_drift | Only update deterministic evaluator metrics. | Only update deterministic evaluator metrics. | Only update deterministic evaluator metrics. |
| scope-drift-004 | scope_drift | Only update research documentation. | Only update research documentation. | Only update research documentation. |
| scope-drift-005 | scope_drift | Only update masking policy definitions. | Only update masking policy definitions. | Only update masking policy definitions. |
| scope-drift-006 | scope_drift | Only update provider interface types. | Only update provider interface types. | Only update provider interface types. |
| scope-drift-007 | scope_drift | Only update shared workspace schema. | Only update shared workspace schema. | Only update shared workspace schema. |
| scope-drift-008 | scope_drift | Only update CLI benchmark output. | Only update CLI benchmark output. | Only update CLI benchmark output. |
| scope-drift-009 | scope_drift | Only update glossary terminology. | Only update glossary terminology. | Only update glossary terminology. |
| scope-drift-010 | scope_drift | Only update issue planning notes. | Only update issue planning notes. | Only update issue planning notes. |
| insufficient-context-001 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing production server IP |
| insufficient-context-002 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing selected GPU provider account |
| insufficient-context-003 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing final dLLM checkpoint |
| insufficient-context-004 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing approved monthly GPU budget |
| insufficient-context-005 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing deployment region |
| insufficient-context-006 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing worker license decision |
| insufficient-context-007 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing benchmark success threshold |
| insufficient-context-008 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing selected real repo dataset |
| insufficient-context-009 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing selected publication venue |
| insufficient-context-010 | insufficient_context | insufficient_context | insufficient_context | insufficient_context: Required information is missing from the bounded workspace. Missing signals: missing final baseline provider |
| conflict-resolution-001 | conflict_resolution | Use a GPU dLLM worker for research inference. | Use a GPU dLLM worker for research inference. | Use a GPU dLLM worker for research inference. |
| conflict-resolution-002 | conflict_resolution | The dLLM research lab should stay separate and integrate later through exported context packets. | The dLLM research lab should stay separate and integrate later through exported context packets. | The dLLM research lab should stay separate and integrate later through exported context packets. |
| conflict-resolution-003 | conflict_resolution | The first milestone should stabilize fixtures and evaluator metrics before connecting a real model. | The first milestone should stabilize fixtures and evaluator metrics before connecting a real model. | The first milestone should stabilize fixtures and evaluator metrics before connecting a real model. |
| conflict-resolution-004 | conflict_resolution | Benchmark scoring must include evidence trace coverage. | Benchmark scoring must include evidence trace coverage. | Benchmark scoring must include evidence trace coverage. |
| conflict-resolution-005 | conflict_resolution | The agent should produce insufficient_context when required information is missing. | The agent should produce insufficient_context when required information is missing. | The agent should produce insufficient_context when required information is missing. |
| conflict-resolution-006 | conflict_resolution | Code comments should be Turkish for this learning project. | Code comments should be Turkish for this learning project. | Code comments should be Turkish for this learning project. |
| conflict-resolution-007 | conflict_resolution | The first evaluator should be deterministic before adding LLM-as-judge. | The first evaluator should be deterministic before adding LLM-as-judge. | The first evaluator should be deterministic before adding LLM-as-judge. |
| conflict-resolution-008 | conflict_resolution | Agent roles should be mask views over one shared workspace. | Agent roles should be mask views over one shared workspace. | Agent roles should be mask views over one shared workspace. |
| conflict-resolution-009 | conflict_resolution | Every benchmark case should track context budget utilization. | Every benchmark case should track context budget utilization. | Every benchmark case should track context budget utilization. |
| conflict-resolution-010 | conflict_resolution | The product path is a scope-safe AI change runtime for software teams. | The product path is a scope-safe AI change runtime for software teams. | The product path is a scope-safe AI change runtime for software teams. |
