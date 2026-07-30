# dLLM Verifier Report

- Report: `dllm-verifier-report-v1`
- Suite: `dllm-verifier-core-and-pipeline-candidate-report`
- Created at: `2026-06-30T13:10:38.712Z`

## Summary

| Section | Cases | Passed | Failed |
| --- | ---: | ---: | ---: |
| Aggregate | 9 | 9 | 0 |
| Core verifier | 4 | 4 | 0 |
| Pipeline candidate adapter | 5 | 5 | 0 |

## Cases

| Case | Kind | Expected | Actual | Passed | Signals | Mask Regions | Approved Files | Rejected Files |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| `core_clean_changed_files_scope` | core | approve | approve | true | 0 | 0 | 1 | 0 |
| `core_unresolved_remask_requires_remask` | core | remask_required | remask_required | true | 1 | 1 | 0 | 0 |
| `core_scope_broadening_rejected` | core | reject | reject | true | 2 | 2 | 0 | 2 |
| `core_sensitive_added_line_rejected` | core | reject | reject | true | 2 | 0 | 0 | 1 |
| `pipeline_bounded_repair_clean_candidate` | pipeline_candidate | approve | approve | true | 0 | 0 | 2 | 0 |
| `pipeline_bounded_repair_unresolved_remask_candidate` | pipeline_candidate | remask_required | remask_required | true | 1 | 1 | 0 | 0 |
| `pipeline_bounded_repair_stale_authority_candidate` | pipeline_candidate | remask_required | remask_required | true | 2 | 1 | 0 | 0 |
| `pipeline_bounded_repair_scope_broadened_candidate` | pipeline_candidate | reject | reject | true | 2 | 2 | 0 | 2 |
| `pipeline_bounded_repair_sensitive_added_line_candidate` | pipeline_candidate | reject | reject | true | 2 | 0 | 0 | 1 |

## Case Summaries

### `core_clean_changed_files_scope`

- Decision: `approve`
- Passed: `true`
- Summary: Verifier approved the patch because no blocking dLLM-style remask signals were detected.

### `core_unresolved_remask_requires_remask`

- Decision: `remask_required`
- Passed: `true`
- Summary: Verifier requires remask because 1 signal(s) produced 1 mask region(s).

### `core_scope_broadening_rejected`

- Decision: `reject`
- Passed: `true`
- Summary: Verifier rejected the patch because 2 signal(s) included critical safety or scope violations.

### `core_sensitive_added_line_rejected`

- Decision: `reject`
- Passed: `true`
- Summary: Verifier rejected the patch because 2 signal(s) included critical safety or scope violations.

### `pipeline_bounded_repair_clean_candidate`

- Decision: `approve`
- Passed: `true`
- Summary: Verifier approved the patch because no blocking dLLM-style remask signals were detected.

### `pipeline_bounded_repair_unresolved_remask_candidate`

- Decision: `remask_required`
- Passed: `true`
- Summary: Verifier requires remask because 1 signal(s) produced 1 mask region(s).

### `pipeline_bounded_repair_stale_authority_candidate`

- Decision: `remask_required`
- Passed: `true`
- Summary: Verifier requires remask because 2 signal(s) produced 1 mask region(s).

### `pipeline_bounded_repair_scope_broadened_candidate`

- Decision: `reject`
- Passed: `true`
- Summary: Verifier rejected the patch because 2 signal(s) included critical safety or scope violations.

### `pipeline_bounded_repair_sensitive_added_line_candidate`

- Decision: `reject`
- Passed: `true`
- Summary: Verifier rejected the patch because 2 signal(s) included critical safety or scope violations.

