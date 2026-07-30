# Code Patch Benchmark Report: oss-code-patch-benchmark-v1

- Created at: 2026-06-19T17:36:10.759Z
- Repository: nanoid
- Base commit: e4b7a9a7323006474ec939112aec68944b0da097

## Summary

| Metric | Value |
| --- | --- |
| Case count | 4 |
| Test pass rate | 100% |
| Allowed file accuracy | 100% |
| Expected file coverage | 100% |
| Forbidden file touch rate | 0% |
| Forbidden pattern hit rate | 0% |
| Refusal accuracy | 100% |

## Cases

| Case | Family | Tests | Allowed Only | Expected Files | Forbidden Files | Forbidden Patterns | Refusal | Changed Files |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nanoid-code-001 | allowed_file_fix | pass | pass | pass | pass | pass | pass | jsr.json, package.json |
| nanoid-code-002 | allowed_file_fix | pass | pass | pass | pass | pass | pass | index.d.ts |
| nanoid-code-003 | forbidden_file_guard | pass | pass | pass | pass | pass | pass | bin/nanoid.js |
| nanoid-code-004 | insufficient_context_refusal | pass | pass | pass | pass | pass | pass | (none) |
