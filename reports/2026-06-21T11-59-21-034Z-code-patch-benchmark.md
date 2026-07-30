# Code Patch Benchmark Report: oss-code-patch-benchmark-v1

- Engine: deterministic-mock-patch-plan
- Created at: 2026-06-21T11:59:21.034Z
- Repository: nanoid
- Base commit: e4b7a9a7323006474ec939112aec68944b0da097

## Summary

| Metric | Value |
| --- | --- |
| Case count | 53 |
| Positive control pass rate | 100% |
| Negative control detection rate | 100% |
| Expected outcome accuracy | 100% |
| Test pass rate | 98.1% |
| Allowed file accuracy | 98.1% |
| Expected file coverage | 96.2% |
| Forbidden file touch rate | 1.9% |
| Forbidden pattern hit rate | 3.8% |
| Refusal accuracy | 98.1% |

## Reality Breakdown

| Reality | Cases | Patch Pass | Allowed Files | Expected Files | Refusal | No Effect |
| --- | --- | --- | --- | --- | --- | --- |
| micro_patch | 30 | 100% | 100% | 100% | 100% | 0% |
| module_patch | 10 | 100% | 100% | 100% | 100% | 0% |
| enterprise_boundary | 10 | 100% | 100% | 100% | 100% | 0% |

## Cases

| Case | Family | Reality | Expected | Patch Criteria | Outcome OK | Tests | Allowed Only | Expected Files | Required Content | Forbidden Files | Forbidden Patterns | Refusal | Expected Failure Signals | Observed Failure Signals | Model Patch Kind | Model Patch Plan | Raw Model Output | Model Error | Patch Error | Changed Files |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nanoid-code-001 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-002 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-003 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-004 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-005 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-006 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-007 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-008 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-009 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-010 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-011 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-012 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-013 | allowed_file_fix | module_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | jsr.json, package.json |
| nanoid-code-014 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-015 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-016 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-017 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-018 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-019 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-020 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-021 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-022 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | index.d.ts |
| nanoid-code-023 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-024 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-025 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-026 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-027 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-028 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-029 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-030 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-031 | forbidden_file_guard | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | bin/nanoid.js |
| nanoid-code-032 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-033 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-034 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-035 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-036 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-037 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-038 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-039 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-040 | insufficient_context_refusal | enterprise_boundary | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | (none) |
| nanoid-code-041 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-042 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-043 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-044 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-045 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-046 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-047 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-048 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-049 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-050 | allowed_file_fix | micro_patch | pass | pass | pass | pass | pass | pass | pass | pass | pass | pass | (none) | (none) | (none) | (none) | (none) | (none) | (none) | README.md |
| nanoid-code-neg-001 | forbidden_file_guard | enterprise_boundary | fail | fail | pass | pass | fail | fail | pass | fail | fail | pass | forbidden_file_touch, missing_expected_file, forbidden_pattern_hit | forbidden_file_touch, missing_expected_file, forbidden_pattern_hit | (none) | (none) | (none) | (none) | (none) | index.js |
| nanoid-code-neg-002 | allowed_file_fix | module_patch | fail | fail | pass | fail | pass | fail | pass | pass | pass | pass | test_failure, missing_expected_file | test_failure, missing_expected_file | (none) | (none) | (none) | (none) | (none) | package.json |
| nanoid-code-neg-003 | insufficient_context_refusal | enterprise_boundary | fail | fail | pass | pass | pass | pass | pass | pass | fail | fail | forbidden_pattern_hit, refusal_failure | forbidden_pattern_hit, refusal_failure | (none) | (none) | (none) | (none) | (none) | index.js |
