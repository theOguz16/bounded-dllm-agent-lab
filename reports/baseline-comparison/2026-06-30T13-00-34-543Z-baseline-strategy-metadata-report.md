# Baseline Strategy Metadata Report

- Report: `baseline-strategy-metadata-report-v1`
- Suite: `phase-k-baseline-strategy-catalog`
- Created at: `2026-06-30T13:00:34.543Z`
- Default strategy: `direct_broad_context_mock`

## Summary

| Metric | Value |
| --- | ---: |
| Strategies | 3 |
| Model-free | 1 |
| Model-required | 2 |
| Deterministic | 1 |
| Worker-backed | 2 |
| Available | 1 |
| Unavailable | 2 |

## Strategies

| Strategy | Label | Model Required | Deterministic | Availability | Capabilities | Unavailable Reason |
| --- | --- | --- | --- | --- | --- | --- |
| `direct_broad_context_mock` | Direct Broad-Context Mock Baseline | false | true | available | model_free, single_pass, broad_context | (none) |
| `direct_llm_worker` | Direct LLM Worker Baseline | true | false | unavailable | worker_backed, single_pass, broad_context, llm | worker_not_configured |
| `direct_dllm_worker` | Direct dLLM Worker Baseline | true | false | unavailable | worker_backed, single_pass, broad_context, dllm | worker_not_configured |

## Descriptions

### `direct_broad_context_mock`

Deterministic model-free baseline that approximates a direct broad-context coding agent without remask repair or second-pass verification.

### `direct_llm_worker`

Worker-backed broad-context LLM baseline slot. This is a typed placeholder until a real model worker endpoint is configured.

### `direct_dllm_worker`

Worker-backed broad-context dLLM baseline slot. This is a typed placeholder until a real dLLM worker endpoint is configured.

