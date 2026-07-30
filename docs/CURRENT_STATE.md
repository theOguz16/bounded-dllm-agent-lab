# Current State

> This file is the single current-state source for product claims, implementation status, evidence boundaries, and blocking gates. Historical research and release documents remain evidence records, but they must not override this file.

## Current Product Definition

Bounded dLLM Agent Lab is an open-source runtime prototype designed around provider-independent contracts. It constrains coding agents with bounded repository context, explicit authority and scope policy, deterministic gates, tamper-evident evidence, controlled apply, validation, and evidence-backed delivery.

It is not currently a finished autonomous software engineering platform or a hosted enterprise service.

## Canonical Runtime Status

| Capability | Status | Current evidence boundary |
| --- | --- | --- |
| Canonical repository intelligence | Implemented | Deterministic fixtures and repository-bound audits |
| Repository intelligence to adaptive context binding | Implemented | Deterministic fixtures |
| Task-to-seed implementation contract | Implemented | Deterministic fixtures |
| Bounded planner proposal contract | Implemented | Deterministic fixtures |
| OpenAI-compatible planner provider | Implemented | Guided live contract validation |
| Preventive minimality contract | Implemented | Deterministic fixtures |
| Combined planner/minimality provider | Implemented | Guided live contract validation |
| Production coding executor adapter v1 | Implemented prototype | Fake-provider contract and operator E2E; optional explicit one-call live smoke |
| Coder mutation and deterministic verifier chain | Implemented prototype | Contract and boundary checks; not semantic correctness proof |
| Disposable apply, validation, rollback, recovery, registry, and delivery primitives | Implemented prototype | Local/self-hosted evidence chain |
| Runtime contract registry, failure taxonomy, and canonical path contract | Implemented | Deterministic fixture and CI validation |
| Single public `runBoundedTask()` coordinator | Implemented prototype | Successful verified-draft, verifier-blocked, and apply-approved E2E fixtures |
| Governed shared workspace v1 | Implemented prototype | Canonical revision-controlled in-memory history for coordinator mutation, observation, verification, remask, and governance records |
| Typed runtime events v1 | Implemented prototype | Run/task/workspace-bound lifecycle catalog with run-local monotonic sequence and in-memory delivery |
| Run control v1 | Implemented prototype | Run-scoped timeout, external cancellation, governance termination, and LIFO cleanup |
| Verifier v2 path/rule engine | Implemented prototype | Canonical path, allowlist, stable-rule, FP/FN, symlink, traversal, and coordinator-integration fixtures |
| Product maintenance contract | Implemented | Node 22, lockfile, `npm ci`, split product suites, clean-clone CI, README, and threat model |
| Distributed multi-host runtime | Not implemented | Explicit post-MVP work |
| Hosted service and dashboard product | Not implemented | Non-goal for current closure |

## Evidence Classes

The canonical claim vocabulary is defined in [`EVIDENCE_CLAIMS.md`](./EVIDENCE_CLAIMS.md).

### `deterministic_fixture`

Proves schema, contract, routing, integrity, and fail-closed behavior for controlled inputs. It does not prove live-model quality.

### `guided_live_contract`

Proves that a real provider can return an accepted bounded response and that the adapter, parsing, validation, hashing, and downstream contract chain execute. Expected selections may be visible to the provider, so this class does not prove independent planner quality.

### `unguided_live_selection`

Uses evaluator-only hidden oracle data. It may support independent planner-selection claims when the oracle remains absent from provider-visible context and the evaluation passes.

### `coder_patch_observation`

Observes a generated patch through parse, apply, build, test, acceptance, and rollback behavior. It does not by itself prove comparative advantage.

### `comparative_benchmark`

Compares alternatives on the same tasks, provider, model settings, acceptance rules, and reporting method. This is required for token-saving or relative-quality claims.

### `external_validation`

Uses external repositories, maintainers, users, or independently reviewed tasks. This is required for strong real-world product claims.

## AG.3c Current Status

AG.3c completed a **guided live contract validation** on RunPod with Qwen2.5-Coder-7B.

Observed:

- 2 of 2 guided cases passed.
- 2 total provider attempts were recorded.
- 3,696 provider-reported tokens were recorded.
- OpenAI-compatible adapter execution was observed.
- Exact response-schema parsing was observed.
- Trusted local hashing and evidence verification were observed.
- Proposal validation, implementation graph audit, and preventive minimality evaluation were observed.

Not observed:

- Independent planner-selection quality.
- Coder patch quality.
- Token savings versus a baseline.
- End-to-end latency advantage.
- Infrastructure total cost.
- External repository success.

Reason: the provider-visible `taskContext.requiredOutcome` contained expected seed, symbol, test, and planned-file selections. The committed classification artifact records this answer leakage and limits the allowed claims.

## Current Blocking Gates

### Gate 1 — Claim integrity

Status: **complete**.

- Guided evidence separately classified: complete.
- Answer leakage explicitly recorded: complete.
- Guided results excluded from independent quality metrics: complete.
- Historical/current claim consistency verification: complete.
- This file established as the single current-state source: complete.
- Automated claim-integrity regression and CI workflow: complete.

### Gate 2 — Runtime integrity

Status: **complete for the current prototype boundary**.

- Versioned runtime contract registry: complete.
- Explicit runtime stages and failure taxonomy: complete.
- Canonical repository-relative path contract: complete.
- Public `runBoundedTask()` coordinator: complete.
- Successful verified-draft E2E fixture: complete.
- Verifier-blocked E2E fixture: complete.
- Apply-approved E2E fixture through a typed apply boundary: complete.
- Hash-linked stage and final receipts: complete.

The coordinator currently exposes a provider-independent apply executor boundary. The existing integrated disposable apply implementation remains the canonical concrete apply chain behind that boundary.

The canonical governed workspace is currently backed only by an in-memory store with optimistic revision checks. Agent, observer, verifier, remask, and governance records share one run history. Persistent storage and distributed locking are not supported yet.

Runtime lifecycle events use one typed event catalog across agent, observer, verifier, remask, governance, artifact, and terminal run outcomes. The first bus is in-memory only; persistent event storage and distributed messaging are not supported.

Run-scoped cancellation supports positive timeouts, external abort signals, governance termination, and idempotent LIFO cleanup. Existing child-process and temporary-resource integrations may consume the controller signal/cleanup hooks where they are already connected; distributed cancellation and transactional rollback are not supported.

The canonical Execution Budget system makes the runtime's bounded-execution claim measurable across runtime, agent iterations, tool calls, changed files and lines, remask rounds, and context expansion. Budget violations produce deterministic failure codes, abort through the RunController, and remain visible in workspace revisions and typed runtime events.

A canonical TypeScript/JavaScript symbol resolver is available and binds every resolved declaration to a repository ID and commit SHA. It enforces readable and forbidden path scope, resolves repository-local imports/exports, one-hop direct dependencies, and AST-linked test references without producing change authority. Multi-language resolution, transitive dependency traversal, and framework-generated symbols are not supported.

The canonical E-lite workspace builder produces a deterministic minimal manifest from a task target, its declaration, one-hop dependencies/shared types, and referencing tests. Every selected file has a hash-linked reason receipt and evidence edge; builder-local budgets fail closed without partial manifests. It creates read scope only and preserves task change authority by binding to it rather than generating allowed-change paths. The builder itself does not perform adaptive expansion.

Adaptive One-Hop Expansion is available above the E-lite builder and is optionally connected to the canonical runtime. It starts only from hash-validated verifier insufficient-context evidence and produces a new immutable manifest linked to the previous manifest hash, with deterministic expansion receipts, evidence edges, budget deltas, and lifecycle events. V1 permits at most one expansion and one agent retry. The retry consumes the existing execution budget and remains governed by the current `RunController`. Read scope may grow to a verified direct dependency or referencing test, while change authority remains unchanged. Expansion from an added dependency is rejected; recursive and multi-hop expansion are not supported.

Benchmark V2 compares FULL_CONTEXT, E_LITE, and E_LITE_ADAPTIVE using implementation-independent checked-in ground truth. It reports deterministic precision, recall, noise, compression, evidence, test/dependency coverage, and authority compliance as JSON and Markdown, with optional correctness/authority regression policies. Token metrics remain `null` unless a provider supplies trustworthy usage. These local deterministic fixtures measure the declared cases only and do not establish general scientific or production reliability.

Draft PR Artifact V1 can package an eligible final verifier/governance result with canonical change authority, workspace and expansion evidence, execution-budget state, deterministic provenance, and locally generated PR title/body text. Sensitive diagnostic text is redacted and the package must pass deterministic validation before runtime publication. This produces an offline artifact only: GitHub PR creation, branch creation, commit, push, and merge are not supported by this integration.

GitHub Publishing Adapter V1 can explicitly publish a validated canonical Draft PR artifact through a replaceable integration-layer branch, commit, push, and draft-PR flow. Artifact, repository, commit, mutation provenance, authority, worktree, remote, base branch, and GitHub permissions are checked before mutation. Publishing is deterministic and idempotent for the same artifact, and dry-run performs the shared preflight without Git or GitHub mutation. Only draft PRs are supported; auto-merge, force-push, and direct base-branch push are not. Normal tests use a bare local Git remote and fake GitHub client without network access.

Operator Workflow & End-to-End CLI V1 provides one explicit inspect, bounded-run, artifact-validation, and draft-PR publication workflow above the existing runtime and integration components. Publish is dry-run by default; execute requires the full artifact ID confirmation, with an additional confirmation for human-review outcomes. Run outputs are resumable through a hash-bound state manifest and fail closed on tampering. Human-readable and JSON output are supported, SIGINT/SIGTERM feed the workflow AbortSignal, and core runtime receives no CLI or GitHub dependency. Normal tests use fixture executors, local Git repositories, bare remotes, and fake GitHub clients without network access.

Production Coding Executor Adapter V1 adds one provider-neutral coding boundary and one OpenAI Responses API implementation above the existing planner and governed E-lite workspace. It accepts no shell, repository, network, publication, or worktree-mutation tool authority; it can only return a validated canonical mutation set. Inputs are canonical, hash-bound, bounded, sensitive-data scanned, and limited to selected workspace files. Structured output is rejected fail-closed on schema, path, forbidden/read-only authority, stale hash, plan linkage, binary content, or mutation-budget violations. Operator execution uses the stable `production-coding-executor` registry ID and requires explicit `--execute-provider` confirmation; inspect does not call the provider. Normal acceptance uses injected fake clients and no network. This is a production provider adapter prototype, not proof of model patch quality, semantic correctness, or production readiness.

Production Provider Live Acceptance V1 now has an explicit two-guard, allowlisted fixture harness with single-call accounting, semantic verification, canonical artifact validation, trusted-usage handling, safe result files, abort handling, and pre/post worktree verification. Its intercepted/fake acceptance suite passes without network access. As of 2026-07-30, the real provider acceptance is **not executed** because `OPENAI_API_KEY` and `OPENAI_MODEL` were unavailable; no live success or token usage is claimed.

Runpod OpenAI-Compatible Production Model Client V1 is available through the existing canonical production executor; the planner is unchanged. Its transport uses Chat Completions and sends only the bounded workspace. Endpoint, model, and structured-output mode are explicit, while credentials come only from `RUNPOD_API_KEY`. It performs neither Responses API calls nor automatic structured-output/provider fallback. Normal tests do not contact Runpod. Real Runpod live acceptance is reported separately as `passed`, `failed`, or `skipped`.

### Gate 3 — Verifier reliability

Status: **complete for the current prototype boundary**.

- Async `deterministic-verifier/v2` contract: complete.
- Canonical path normalization for verifier inputs: complete.
- Stable rule IDs, severity, and dispositions: complete.
- Explicit allowlist behavior, including empty-allowlist fail closed: complete.
- Forbidden-file and unsafe-content rejection: complete.
- False-positive approval fixture: complete.
- False-negative rejection and review fixtures: complete.
- Path alias and traversal rejection: complete.
- Symlink path rejection: complete.
- Missing existing-file review route: complete.
- `runBoundedTask()` integration with stable verifier failure codes: complete.

The verifier provides deterministic contract, scope, path, and policy checks. It does not prove semantic correctness or complete vulnerability detection.

### Gate 4 — Product and maintenance

Status: **complete for the current prototype boundary**.

- Node.js 22 maintenance baseline: complete.
- Lockfile-backed `npm ci` install contract: complete.
- Separate product unit, integration, and acceptance commands: complete.
- Local clean-clone validation from a fresh Git checkout: complete.
- Dedicated Gate 4 CI workflow: complete.
- Product-first README opening and quick-start path: complete.
- Current threat model and explicit non-goals: complete.
- Historical research and benchmark commands retained without defining the canonical product surface: complete.

The maintenance contract proves repeatable installation and deterministic prototype validation. It does not establish hosted-service operations, an enterprise SLA, or broad platform compatibility.

### Gate 5 — Comparative product evidence

Requires unguided hidden-oracle planner validation followed by A/B/C/D/E ablation and external repository tasks.

## Allowed Current Product Claim

> An open-source agentic-coding runtime prototype that constrains model execution with bounded repository context, explicit scope and authority, deterministic validation gates, controlled apply, and tamper-evident delivery evidence.

## Prohibited Current Claims

The project must not currently claim that it:

- proves bounded or dLLM agents are generally superior;
- proves AG.3c planner-selection quality;
- proves token savings from AG.3c;
- guarantees semantic correctness or security;
- is production-ready, enterprise-grade, distributed, or autonomous end to end;
- has demonstrated external maintainer or customer validation.

## Next Work

Implement Gate 5 comparative product evidence: first create an unguided hidden-oracle planner-selection harness with strict provider-visible/evaluator-only separation, then run controlled A/B/C/D/E ablations and external repository tasks under one evidence schema.

# Real-Repository Benchmark Pack V1

- Real-Repository Benchmark Pack V1 is available with pinned commit and license metadata.
- Normal benchmark execution is offline and deterministic; repository preparation is an explicit networked step.
- FULL_CONTEXT, E_LITE, and E_LITE_ADAPTIVE are compared on real-repository cases.
- Required cases and observational capability gaps are reported separately.
- Target repository code, dependency installation, and repository scripts are never executed.
- Results measure the checked-in corpus and do not establish general production reliability or model superiority.
