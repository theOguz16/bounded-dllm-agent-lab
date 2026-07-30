# LLM Context Strategy Comparison

- Created at: 2026-06-19T17:19:16.570Z
- Run count: 0

## Summary

| Run | Cases | Task | Drift | Leakage | Evidence | Trace | Budget Used | Artifact |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Failure Taxonomy

| Run | Semantic Keyword | True Task | Evidence/Trace Gap | Boundary | Leakage/Scope |
| --- | --- | --- | --- | --- | --- |

## Reading

This comparison holds the hard-suite benchmark shape constant and changes the model/context strategy column.
Scope drift and leakage at 0% mean this benchmark did not observe forbidden-term or raw-sensitive-output violations; it does not prove all forms of scope control are solved.
Evidence and trace should be read beside task success because expanded context can improve final answers while weakening auditability.

## Missing Runs

| Run | Expected Suffix |
| --- | --- |
| Dream-Coder dLLM bounded | -worker-hard-benchmark.json |
| Qwen2.5 plain bounded | -llm-hard-baseline.json |
| Qwen2.5 RAG-style | -llm-rag-hard-baseline.json |
| Qwen2.5 expanded-context | -llm-expanded-hard-baseline.json |
| Qwen2.5 synthetic-context | -llm-synthetic-hard-baseline.json |
