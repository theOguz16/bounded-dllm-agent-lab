# Ablation Analysis: hard-ablation-benchmark-v1

- Suite: hard
- Created at: 2026-06-19T16:22:03.520Z

## Observations

- Raw to bounded task success improved by 80%.
- Bounded to grounded evidence coverage improved by 100%.
- Bounded to grounded trace completeness improved by 100%.
- Grounded to refinement task success changed by 0%.

## Warnings

- Task success alone hides auditability differences; grounded mode preserves success while improving evidence coverage.
- Current suite does not isolate a measurable refinement-loop advantage over single-pass grounded output.
- Next hard-suite iteration should include verifier-fail/remask-required cases where the first pass can fail and a targeted remask can change the score.
