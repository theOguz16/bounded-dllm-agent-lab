# Ablation Analysis: base-ablation-benchmark-v1

- Suite: base
- Created at: 2026-06-28T17:39:36.217Z

## Observations

- Raw to bounded task success improved by 40%.
- Bounded to grounded evidence coverage improved by 100%.
- Bounded to grounded trace completeness improved by 100%.
- Grounded to refinement task success changed by 0%.

## Warnings

- Task success alone hides auditability differences; grounded mode preserves success while improving evidence coverage.
- Current suite does not isolate a measurable refinement-loop advantage over single-pass grounded output.
