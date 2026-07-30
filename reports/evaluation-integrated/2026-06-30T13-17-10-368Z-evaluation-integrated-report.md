# Integrated Evaluation Report

- Report: `evaluation-integrated-report-v1`
- Suite: `bounded-agent-evaluation-with-dllm-verifier`
- Created at: `2026-06-30T13:17:10.368Z`

## Integrated Judgement

Integrated evaluation passed. The bounded pipeline remains safe across model-free repo/PR evaluation, and the dLLM-style verifier independently classifies approve/remask/reject candidates.

## Research Summary

The bounded evaluation pipeline remains safe in the model-free benchmark, while the dLLM-style verifier provides an independent approve/remask/reject validation layer.

### Key Findings

- Bounded final safe rate is 1 across 10 baseline comparison cases.
- Direct baseline final safe rate is 0, with bounded win rate 1.
- Average token savings rate is 0.6553.
- dLLM verifier passed 9/9 verifier cases.
- dLLM verifier decision counts: {"approve":2,"remask_required":3,"reject":4}.
- Repo verification passed 6/6 commands.

### Limitations

- Real LLM/dLLM worker acceptance is still skipped when worker URLs are not configured.
- Current verifier behavior is model-free and contract-driven until a real worker endpoint is attached.
- Case-level verifier enrichment currently validates bounded-safe candidates rather than replacing full model execution.

### Next Validation Step

Attach LLM_WORKER_URL and DLLM_WORKER_URL, then run required real model acceptance.

## Baseline Comparison

| Metric | Value |
| --- | ---: |
| Case count | 10 |
| Bounded final safe rate | 1 |
| Direct final safe rate | 0 |
| Bounded win rate | 1 |
| Average token savings rate | 0.6553 |
| Average direct scope expansion factor | 3.5000 |

## dLLM Verifier

| Metric | Value |
| --- | ---: |
| Enabled | true |
| Case count | 9 |
| Passed | 9 |
| Failed | 0 |
| Decision counts | `{"approve":2,"remask_required":3,"reject":4}` |
| Total signal count | 12 |
| Total mask region count | 7 |

## Repo Verification

| Metric | Value |
| --- | ---: |
| Command count | 6 |
| Passed | 6 |
| Failed | 0 |

## Model Acceptance

| Metric | Value |
| --- | ---: |
| Status | skipped |
| Required | false |
| Configured workers | 0 |
| Skipped workers | 2 |
| Failed workers | 0 |

## Sources

| Source | Path |
| --- | --- |
| Baseline | `reports/baseline-comparison/2026-06-30T13-17-09-804Z-baseline-comparison-report.json` |
| dLLM verifier | `reports/dllm-verifier/2026-06-30T13-17-10-268Z-dllm-verifier-report.json` |
| Repo verification | `reports/real-repo-evaluation/2026-06-30T13-17-08-938Z-real-repo-verify.json` |
| Model acceptance | `reports/model-worker-acceptance/2026-06-30T13-17-10-070Z-model-worker-acceptance-report.json` |

