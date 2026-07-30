# Operator Workflow & End-to-End CLI V1

## Prerequisites

Use Node.js 22, a clean Git worktree pinned to a full 40-character commit SHA, and a versioned task configuration. Run `npm run build` before invoking the compiled CLI directly.

## Task Configuration

Start from `examples/bounded-task.example.json`. Replace the repository ID, full commit SHA, task target, authority paths, and budgets. V1 rejects unknown top-level fields, secret-like fields, non-canonical paths, authority overlap, and environment-variable substitution.

The bundled `fixture` executor is deterministic and intended for offline acceptance and operator workflow verification. It does not call a model provider.

The `production-coding-executor` registry entry uses the canonical bounded executor contract and the OpenAI Responses API client. Start from `examples/bounded-task.production.example.json`. The model ID is explicit configuration; there is no hidden default or automatic provider fallback. Credentials are accepted only through `OPENAI_API_KEY`, never through JSON or CLI flags.

The `runpod-coding-executor` entry uses the same canonical executor through an OpenAI-compatible Chat Completions transport. Start from `examples/bounded-task.runpod.example.json`. Set `RUNPOD_API_KEY` and either `RUNPOD_ENDPOINT_ID` or `RUNPOD_BASE_URL`; keep the model and structured-output mode explicit. Inspect performs no provider inference or health request. See `docs/RUNPOD_PRODUCTION_EXECUTOR.md`.

## Inspect

```bash
npm run bounded-agent -- inspect \
  --config ./bounded-task.json \
  --repository ./
```

Inspect is read-only. It verifies the repository snapshot and authority, resolves the target symbol, and previews the E-lite workspace without running an executor.

## Run

```bash
npm run bounded-agent -- run \
  --config ./bounded-task.json \
  --repository ./ \
  --output ./artifacts/run-001
```

Run executes the configured bounded executor and writes a self-contained output directory. It does not publish to GitHub and does not modify the source worktree. Existing output directories are rejected.

For the production executor, inspect remains read-only and makes no provider mutation request. A real run requires explicit confirmation because the selected E-lite workspace source content will be sent to the configured provider:

```bash
OPENAI_API_KEY=... npm run bounded-agent -- run \
  --config ./examples/bounded-task.production.example.json \
  --repository ./ \
  --output ./artifacts/production-run-001 \
  --execute-provider
```

Without `--execute-provider`, the run is rejected with `OPERATOR_PROVIDER_CONFIRMATION_REQUIRED`. The provider receives only the task summary, existing plan, current selected workspace files, authority rules, and structured-output schema. It does not receive the repository local path, environment, runtime history, publication configuration, or whole repository. Source content is scanned before submission and sensitive-data matches fail closed.

## Reviewing Artifacts

Review `run-summary.md`, `workspace-manifest.json`, `run-result.json`, `mutation-set.json`, and `draft-pr-body.md`. Validate the canonical artifact separately:

```bash
npm run bounded-agent -- artifact validate \
  --artifact ./artifacts/run-001/draft-pr-artifact.json
```

## Publication Dry-Run

Publish defaults to dry-run:

```bash
npm run bounded-agent -- publish \
  --run-directory ./artifacts/run-001 \
  --repository ./ \
  --owner example \
  --repo project \
  --base main
```

The run-state manifest and every recorded output hash are revalidated before publication preflight. No branch, commit, push, or PR is created.

## Publishing a Draft PR

Set `GITHUB_TOKEN` in the process environment. Never pass a token on the command line or place one in task configuration.

```bash
GITHUB_TOKEN=... npm run bounded-agent -- publish \
  --run-directory ./artifacts/run-001 \
  --repository ./ \
  --owner example \
  --repo project \
  --base main \
  --execute \
  --confirm-artifact sha256:FULL_ARTIFACT_ID
```

Only draft PR publication is supported. The full artifact ID must match.

## Human-Review Outcomes

A run that produces an eligible human-review artifact exits successfully but names the required next action. Executing publication additionally requires `--confirm-human-review`.

## Exit Codes

| Code | Meaning |
| ---: | --- |
| 0 | Success, ready, human-review artifact produced, or dry-run validated |
| 2 | Invalid CLI input or configuration |
| 3 | Inspect/preflight rejected |
| 4 | Execution failed |
| 5 | Verification or governance blocked |
| 6 | Artifact invalid |
| 7 | Publication failed or rejected |
| 8 | Aborted |
| 9 | Internal failure |

## Security Notes

Canonical outputs exclude absolute repository paths and credentials. `--json` writes one structured result, including canonical diagnostics, to stdout; out-of-band CLI errors use stderr. SIGINT and SIGTERM request graceful abort through an `AbortSignal`. Target repository scripts and Git hooks are not executed.

## Troubleshooting

- `OPERATOR_OUTPUT_EXISTS`: choose a new directory; V1 does not overwrite.
- `OPERATOR_RUN_OUTPUT_TAMPERED`: regenerate the run directory from the pinned snapshot.
- `OPERATOR_COMMIT_MISMATCH`: check out the configured commit.
- `OPERATOR_WORKTREE_DIRTY`: clean or stash operator-owned changes before inspect.
- `OPERATOR_ARTIFACT_CONFIRMATION_MISMATCH`: copy the full artifact ID from the validated run output.
- `OPERATOR_PUBLICATION_ADAPTER_NOT_FOUND`: select the available `github-draft-pr` adapter.
- `OPERATOR_EXECUTOR_ADAPTER_NOT_FOUND`: select `fixture`, `production-coding-executor`, or `runpod-coding-executor`.
- `OPERATOR_PROVIDER_CONFIRMATION_REQUIRED`: add `--execute-provider` only after reviewing the bounded workspace and provider data-sharing boundary.
- `EXECUTOR_CREDENTIAL_MISSING`: set `OPENAI_API_KEY` in the process environment.
- `EXECUTOR_SENSITIVE_DATA_DETECTED`: remove the sensitive value from the selected workspace or narrow readable scope; no provider request was sent.
- `EXECUTOR_FORBIDDEN_MUTATION` / `EXECUTOR_UNAUTHORIZED_MUTATION`: the structured model output exceeded declared authority and was discarded without a partial mutation.

## Production Executor Verification

`npm run test:production-executor` uses fake clients and local fixture repositories only. It covers request minimization, injection boundaries, structured output, authority, hashes, budgets, provider failures, abort, deterministic mutation identity, adaptive retry, artifacts, and the operator confirmation guard.

The separate live acceptance command requires two explicit guards:

```bash
export OPENAI_API_KEY="<environment-secret>"
export OPENAI_MODEL="<explicit-model-id>"
npm run test:production-executor-live -- \
  --execute-provider \
  --confirm-live \
  --output /tmp/production-executor-live-acceptance
```

It skips when either confirmation, `OPENAI_API_KEY`, or the explicit model is absent. It uses only its internally generated allowlisted fixture, makes at most one low-budget provider call, does not publish, and does not apply the mutation to its worktree. See `docs/PRODUCTION_EXECUTOR_LIVE_ACCEPTANCE.md`.
