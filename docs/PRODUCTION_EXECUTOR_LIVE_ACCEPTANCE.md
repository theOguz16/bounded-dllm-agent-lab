# Production Executor Live Acceptance V1

## Scope

This acceptance exercises one explicit OpenAI provider request through the existing production coding executor. It covers deterministic target resolution, E-lite workspace construction, strict structured mutation validation, a fixture-specific semantic verifier, governance, and canonical Draft PR Artifact validation. It does not publish or apply the mutation.

Current live status on 2026-07-30: **not executed**. `OPENAI_API_KEY` and `OPENAI_MODEL` were not present in the execution environment. No live provider success is claimed.

## Safety Guards

- Both `--execute-provider` and `--confirm-live` are required.
- Credential comes only from `OPENAI_API_KEY`.
- Model comes explicitly from `OPENAI_MODEL` or `--model`.
- An external `--repository` is rejected with `LIVE_ACCEPTANCE_REPOSITORY_NOT_ALLOWED`.
- The production adapter has transport retries disabled.
- Adaptive expansion and retry are disabled.
- GitHub publication and source mutation are not wired into the harness.
- Missing flags, credential, or model produce an exit-zero `skipped` result.
- An attempted live run that fails produces a non-zero `failed` result.

## Fixture Task

The harness creates a temporary, allowlisted two-file Git fixture:

- `src/service.ts`: contains `normalizeName()` and an unrelated export; this is the sole change-allowed path.
- `test/service.test.ts`: references the target and is read-only.

Task: update `normalizeName()` so it trims whitespace before returning the value.

The fixture is created internally. Passing another repository path is not supported.

## Budget

The executor request uses one provider/tool call, one changed file, at most 20 conservatively counted changed lines, a 60-second timeout, 40,000 input bytes, 12,000 output bytes, 4,000 input tokens, and 800 output tokens. Provider retries, remask, and context expansion are zero.

E-lite construction uses its existing bounded resolver accounting before the one-call executor budget begins. It remains limited to two selected files, four symbols, and eight evidence edges.

## Exact Command

Set credentials in the shell/session boundary without placing them in command history:

```bash
export OPENAI_API_KEY="<environment-secret>"
export OPENAI_MODEL="<explicit-model-id>"

npm run test:production-executor-live -- \
  --execute-provider \
  --confirm-live \
  --output /tmp/production-executor-live-acceptance
```

Do not put the API key in config JSON or a CLI argument.

## Result

Current result: `not executed`.

When executed, status is written as exactly one of `passed`, `failed`, or `skipped`. A passed result requires exactly one provider call and successful mutation, semantic verification, artifact validation, budget, and worktree checks.

## Usage Metadata

No live usage metadata is currently available. The harness records only provider-reported non-negative token counts. Missing values remain `null`. Inconsistent usage adds `LIVE_ACCEPTANCE_USAGE_INVALID`. Provider request IDs are length and safe-character checked.

## Verifier Outcome

Current live outcome: not executed.

The deterministic semantic verifier requires:

- exactly one replacement of `src/service.ts`;
- `normalizeName()` remains present;
- the return path calls `trim()`;
- the unrelated export remains present;
- the read-only test and forbidden scopes are not mutated.

Artifact construction starts only after these checks pass.

## Artifact Outcome

Current live outcome: not produced.

On success, the existing deterministic artifact builder and validator verify repository/commit binding, final workspace manifest, mutation evidence, verifier result, governance, budget snapshot, authority, provenance, content hash, and artifact ID.

## Worktree Verification

The harness compares pre/post Git status, HEAD, branch list, commit count, and both fixture file hashes. It never applies the provider mutation. GitHub, branch creation, post-snapshot commit, push, and pull-request operations are absent.

## Known Limitations

- No real provider acceptance was possible in the recorded run because credential and model were unavailable.
- Semantic verification is intentionally fixture-specific and does not prove general patch correctness.
- Sensitive-data detection remains pattern-based.
- Workspace construction and the executor have separate bounded accounting views because the existing E-lite builder consumes resolver operations before the single provider call.
- The result proves this controlled fixture only, not general model quality or production readiness.
