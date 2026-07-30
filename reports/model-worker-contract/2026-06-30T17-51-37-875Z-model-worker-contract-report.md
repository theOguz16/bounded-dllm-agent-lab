# Model Worker Contract Report

- Report: `model-worker-contract-report-v1`
- Suite: `real-model-worker-acceptance-dry-run-contract`
- Created at: `2026-06-30T17:51:37.875Z`

## Summary

| Metric | Value |
| --- | ---: |
| Case count | 6 |
| Passed | 6 |
| Failed | 0 |
| Valid accepted | 2 |
| Invalid rejected | 4 |
| Unexpected accepted | 0 |
| Unexpected rejected | 0 |

## Cases

| Case | Expected Valid | Actual Valid | Passed | Request Errors | Response Errors |
| --- | --- | --- | --- | ---: | ---: |
| `valid_llm_approve_response` | true | true | true | 0 | 0 |
| `valid_dllm_needs_review_with_remask_metadata` | true | true | true | 0 | 0 |
| `invalid_unknown_decision` | false | false | true | 0 | 1 |
| `invalid_missing_reasoning` | false | false | true | 0 | 1 |
| `invalid_token_total_mismatch` | false | false | true | 0 | 1 |
| `invalid_dllm_approve_with_remask_required` | false | false | true | 0 | 1 |

## Case Details

### `valid_llm_approve_response`

LLM worker returns a valid approve response with consistent token usage.

- Expected valid: `true`
- Actual valid: `true`
- Passed: `true`
- Errors: none

### `valid_dllm_needs_review_with_remask_metadata`

dLLM worker keeps top-level decision compatible while exposing remask metadata.

- Expected valid: `true`
- Actual valid: `true`
- Passed: `true`
- Errors: none

### `invalid_unknown_decision`

Worker response with an unknown top-level decision must be rejected.

- Expected valid: `false`
- Actual valid: `false`
- Passed: `true`
- Errors:
  - response.decision must be one of: approve, needs_review, reject

### `invalid_missing_reasoning`

Worker response without reasoning must be rejected.

- Expected valid: `false`
- Actual valid: `false`
- Passed: `true`
- Errors:
  - response.reasoning must be non-empty string

### `invalid_token_total_mismatch`

Worker response with inconsistent token totals must be rejected.

- Expected valid: `false`
- Actual valid: `false`
- Passed: `true`
- Errors:
  - response.usage.totalTokens must equal promptTokens + completionTokens

### `invalid_dllm_approve_with_remask_required`

dLLM metadata cannot recommend remask_required while top-level decision is approve.

- Expected valid: `false`
- Actual valid: `false`
- Passed: `true`
- Errors:
  - response.decision cannot be approve when dllmVerifier recommends remask_required

