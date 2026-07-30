# Ablation Analysis: hard-ablation-benchmark-v1

- Suite: hard
- Created at: 2026-06-28T17:28:36.628Z

## Observations

- Raw to bounded task success improved by 40%.
- Bounded to grounded evidence coverage changed by 0%.
- Bounded to grounded trace completeness changed by 0%.
- Grounded to refinement task success changed by 0%.

## Warnings

- Current suite does not isolate a measurable refinement-loop advantage over single-pass grounded output.
- Next hard-suite iteration should include verifier-fail/remask-required cases where the first pass can fail and a targeted remask can change the score.
