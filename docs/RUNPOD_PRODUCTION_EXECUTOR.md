# Runpod Production Executor

## Architecture

The existing planner and E-lite workspace builder produce the bounded input. `ProductionCodingExecutorAdapter` remains the canonical request, sensitive-data, schema, authority, mutation, and budget boundary. `RunpodOpenAICompatibleModelClient` only adapts that request to Runpod's OpenAI-compatible vLLM Chat Completions surface. It never reads the repository, mutates the worktree, invokes tools, or publishes.

## Runpod Serverless vs Custom OpenAI-Compatible Endpoint

Serverless mode deterministically derives `https://api.runpod.ai/v2/<ENDPOINT_ID>/openai/v1`. Custom mode reads an explicit HTTPS base URL from `RUNPOD_BASE_URL`. Custom URLs containing credentials, query strings, fragments, control characters, localhost, link-local addresses, or private IP addresses are rejected.

## Required Environment Variables

- `RUNPOD_API_KEY` is the only credential boundary.
- `RUNPOD_MODEL` supplies the explicit model for the live harness; operator JSON also requires an explicit `modelId`.
- Serverless mode requires `RUNPOD_ENDPOINT_ID`.
- Custom mode requires `RUNPOD_BASE_URL`.

Never put the API key in JSON or on the command line.

## Endpoint Configuration

Use `endpointType: "serverless"` with `RUNPOD_ENDPOINT_ID`, or `endpointType: "custom_openai_compatible"` with `baseUrlFromEnvironment: "RUNPOD_BASE_URL"`. Endpoint identity, model, structured-output mode, request timeout, and output-token limit are explicit. Credentials are not included in request hashes, receipts, diagnostics, or persisted run state.

## Structured Output Modes

`json_schema` requests strict JSON Schema output. `json_object` requests one JSON object and still relies on the unchanged canonical executor validator. A rejected schema request fails with `RUNPOD_JSON_SCHEMA_UNSUPPORTED`; there is no automatic fallback. Code fences, prose, malformed JSON, missing or unknown fields, and authority violations fail closed.

## Operator Inspect

`bounded-agent inspect` validates local configuration, credential presence, endpoint safety, model, budgets, authority, and sensitive-data boundaries without inference or a `/models` health probe.

## Explicit Provider Execution

```bash
export RUNPOD_API_KEY="<environment-secret>"
export RUNPOD_ENDPOINT_ID="<endpoint-id>"
export RUNPOD_MODEL="<explicit-model-id>"
npm run bounded-agent -- run \
  --config ./examples/bounded-task.runpod.example.json \
  --repository ./ \
  --output /tmp/runpod-bounded-run \
  --execute-provider
```

Only selected E-lite files and canonical task/plan/authority data are sent. The full repository, local path, environment, runtime history, publication settings, and Git metadata are excluded.

## Live Acceptance

```bash
npm run test:runpod-executor-live -- \
  --execute-provider \
  --confirm-live \
  --structured-output-mode json_schema \
  --output /tmp/runpod-executor-live-acceptance
```

Use `json_object` only when explicitly appropriate for the deployed endpoint/model. Missing guards, credentials, model, or endpoint produce a structured `skipped` result. Once all prerequisites exist, provider or validation errors produce `failed`, never `skipped`.

## Security Boundaries

Selected content is scanned before transport. Sensitive material fails with `EXECUTOR_SENSITIVE_DATA_DETECTED` and is not silently redacted. The client requests one non-streaming completion, performs no automatic transport retry, and cannot call repository, shell, Git, network, or publication tools. Safe result files exclude the API key, endpoint URL, source content, messages, response bodies, and raw SDK errors.

## Cold Starts and Timeouts

The request timeout is bounded by the remaining runtime budget. Abort signals are passed to the OpenAI SDK. Timeouts, cold starts, and transient endpoint failures do not trigger a second provider call in V1; retry policy remains outside this client.

## Known Model Compatibility Limits

Runpod documents the vLLM OpenAI-compatible base URL and Chat Completions API. Structured output and tool behavior can depend on the deployed model, chat template, and worker parser configuration. V1 therefore requires an explicit structured-output mode and does not use tool calling, capability probing, automatic model discovery, or provider fallback.

## Troubleshooting

- `RUNPOD_CREDENTIAL_MISSING`: export `RUNPOD_API_KEY`.
- `RUNPOD_ENDPOINT_MISSING`: configure exactly one endpoint boundary.
- `RUNPOD_MODEL_MISSING`: configure an explicit model.
- `RUNPOD_BASE_URL_INVALID` / `RUNPOD_BASE_URL_NOT_ALLOWED`: use a canonical public HTTPS OpenAI-compatible base URL.
- `RUNPOD_JSON_SCHEMA_UNSUPPORTED`: verify endpoint/model structured-output support, then explicitly choose `json_object` only if its deployment contract supports it.
- `RUNPOD_RESPONSE_*` / `RUNPOD_USAGE_INVALID`: the provider response was rejected without producing a mutation.
