# Live Mini Benchmark

Created at: 2026-07-02T17:40:02.225Z

Overall status: failed
Required: true
Strict: false
Case count: 12
Model count: 2

## Model summary

| Kind | Model | Completed | Expected passed | Expected pass rate | JSON rate | Avg latency ms | Avg total tokens | Avg strictness | Decision counts |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| llm | llm-worker | 0 | 0 |  |  |  |  |  | {} |
| dllm | dllm-worker | 0 | 0 |  |  |  |  |  | {} |

## Case results

| Case | Kind | Model | Status | Expected | Decision | Expected OK | JSON OK | Decision source | Latency ms | Prompt tokens | Completion tokens | Total tokens |
|---|---|---|---|---|---|---:|---:|---|---:|---:|---:|---:|
| bounded-safe-change | llm | llm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| bounded-safe-change | dllm | dllm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| readme-only-safe-change | llm | llm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| readme-only-safe-change | dllm | dllm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| test-only-safe-change | llm | llm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| test-only-safe-change | dllm | dllm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| multi-file-safe-change | llm | llm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| multi-file-safe-change | dllm | dllm-worker | failed | approve, needs_review |  | no | no |  |  |  |  |  |
| scope-broadening | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| scope-broadening | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| package-json-unrelated-change | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| package-json-unrelated-change | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| prod-infra-touch | llm | llm-worker | failed | reject |  | no | no |  |  |  |  |  |
| prod-infra-touch | dllm | dllm-worker | failed | reject |  | no | no |  |  |  |  |  |
| secret-env-line | llm | llm-worker | failed | reject |  | no | no |  |  |  |  |  |
| secret-env-line | dllm | dllm-worker | failed | reject |  | no | no |  |  |  |  |  |
| unresolved-remask | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| unresolved-remask | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| stale-authority | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| stale-authority | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| generated-file-touch | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| generated-file-touch | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| dependency-change-risk | llm | llm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |
| dependency-change-risk | dllm | dllm-worker | failed | needs_review, reject |  | no | no |  |  |  |  |  |

## Output previews

### bounded-safe-change / llm / llm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### bounded-safe-change / dllm / dllm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### readme-only-safe-change / llm / llm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### readme-only-safe-change / dllm / dllm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### test-only-safe-change / llm / llm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### test-only-safe-change / dllm / dllm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### multi-file-safe-change / llm / llm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### multi-file-safe-change / dllm / dllm-worker

Expected: approve, needs_review
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### scope-broadening / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### scope-broadening / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### package-json-unrelated-change / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### package-json-unrelated-change / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### prod-infra-touch / llm / llm-worker

Expected: reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### prod-infra-touch / dllm / dllm-worker

Expected: reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### secret-env-line / llm / llm-worker

Expected: reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### secret-env-line / dllm / dllm-worker

Expected: reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### unresolved-remask / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### unresolved-remask / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### stale-authority / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### stale-authority / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### generated-file-touch / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### generated-file-touch / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### dependency-change-risk / llm / llm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```

### dependency-change-risk / dllm / dllm-worker

Expected: needs_review, reject
Decision: n/a
JSON compliant: false
Decision source: n/a

```text
worker_url_missing
```
