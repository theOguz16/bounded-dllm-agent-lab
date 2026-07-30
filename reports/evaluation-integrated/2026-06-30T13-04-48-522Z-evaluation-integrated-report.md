# Integrated Evaluation Report

- Report: `evaluation-integrated-report-v1`
- Suite: `bounded-agent-evaluation-with-dllm-verifier`
- Created at: `2026-06-30T13:04:48.522Z`

## Integrated Judgement

Integrated evaluation requires review. boundedFinalSafeRate=0, dllmVerifierFailedCount=0, repoFailedCount=0.

## Baseline Comparison

| Metric | Value |
| --- | ---: |
| Case count | 0 |
| Bounded final safe rate | 0 |
| Direct final safe rate | 0 |
| Bounded win rate | 0 |
| Average token savings rate | 0 |
| Average direct scope expansion factor | 0 |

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
| Baseline | `reports/baseline-comparison/2026-06-30T13-04-48-080Z-baseline-comparison-report.json` |
| dLLM verifier | `reports/dllm-verifier/2026-06-30T13-04-48-428Z-dllm-verifier-report.json` |
| Repo verification | `reports/real-repo-evaluation/2026-06-30T13-04-47-247Z-real-repo-verify.json` |
| Model acceptance | `reports/model-worker-acceptance/2026-06-30T13-04-48-242Z-model-worker-acceptance-report.json` |

