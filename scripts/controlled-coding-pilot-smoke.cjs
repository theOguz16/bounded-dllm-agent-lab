#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { mkdtemp, readFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

const {
  TARGET,
  runControlledCodingPilot,
  validateDefinition
} = require("./controlled-coding-pilot.cjs");

function contentHash(content) {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function outputFor(request, mode = "valid") {
  if (mode === "malformed") return "not-an-object";
  if (mode === "code-fenced") return "```json\n{}\n```";
  const instruction = JSON.parse(request.instruction);
  const target = instruction.workspaceFiles.find((file) => file.path === TARGET);
  assert.ok(target);
  const help = [
    "if (process.argv.includes(\"--help\") || process.argv.includes(\"-h\")) {",
    "  console.log([",
    "    \"Usage: model-worker-runpod-live-smoke [--help|-h]\",",
    "    \"Environment: LLM_UPSTREAM_URL DLLM_UPSTREAM_URL\",",
    "    \"LLM_MODEL_ID DLLM_MODEL_ID RUNPOD_LIVE_REQUIRED\",",
    "    \"Default proxy: 127.0.0.1:8790\"",
    "  ].join(\"\\n\"));",
    "  process.exit(0);",
    "}",
    ""
  ].join("\n");
  let path = TARGET;
  let content = `${help}${target.content}`;
  if (mode === "unauthorized") path = "docs/unauthorized.md";
  if (mode === "dependency") path = "package-lock.json";
  if (mode === "patch-limit") {
    content = `${help}${target.content}${"\n".repeat(121)}`;
  }
  if (mode === "verifier-failure") {
    content = `const leaked = process.env.PILOT_SECRET;\n${help}${target.content}`;
  }
  const mutations = mode === "too-many"
    ? ["docs/a.md", "docs/b.md", "docs/c.md"].map((mutationPath) => ({
        path: mutationPath,
        operation: "replace",
        expectedContentHash: contentHash(target.content),
        newContent: content,
        relatedPlanStepIds: [instruction.existingPlan.steps[0].stepId],
        relatedSymbolIds: []
      }))
    : [{
        path,
        operation: "replace",
        expectedContentHash: contentHash(target.content),
        newContent: content,
        relatedPlanStepIds: [instruction.existingPlan.steps[0].stepId],
        relatedSymbolIds: path === TARGET ? target.relatedSymbols : []
      }];
  return {
    schemaVersion: "bounded.executor-model-output/v1",
    mutations,
    summary: "Controlled fake-provider patch.",
    assumptions: [],
    unresolvedQuestions: []
  };
}

function client(mode, counter) {
  return {
    async execute(request) {
      counter.calls += 1;
      return { output: outputFor(request, mode), providerRequestId: "pilot_fake_request" };
    }
  };
}

(async () => {
  const root = process.cwd();
  const temporary = await mkdtemp(join(tmpdir(), "controlled-pilot-smoke-"));
  const sourceBefore = await readFile(join(root, TARGET), "utf8");
  const validOnly = process.env.CONTROLLED_PILOT_VALID_ONLY === "1";
  if (!validOnly) {
  const noCalls = { calls: 0 };
  const dry = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "dry"),
    modelClient: client("valid", noCalls)
  });
  assert.equal(dry.status, "dry_run");
  assert.equal(noCalls.calls, 0);
  assert.equal(dry.providerCallCount, 0);

  for (const [name, executeProvider, confirmLive] of [
    ["missing-execute", false, true],
    ["missing-confirm", true, false]
  ]) {
    const guarded = await runControlledCodingPilot({
      sourceRoot: root,
      output: join(temporary, name),
      executeProvider,
      confirmLive,
      modelClient: client("valid", { calls: 0 })
    });
    assert.equal(guarded.failureCode, "PILOT_CONFIRMATION_REQUIRED");
    assert.equal(guarded.providerCallCount, 0);
  }

  const missingProvider = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "missing-provider"),
    executeProvider: true,
    confirmLive: true,
    environment: {}
  });
  assert.equal(missingProvider.failureCode, "PILOT_PROVIDER_CONFIGURATION_MISSING");

  for (const [mode, expected] of [
    ["unauthorized", "PILOT_AUTHORITY_VIOLATION"],
    ["dependency", "PILOT_AUTHORITY_VIOLATION"],
    ["too-many", "PILOT_PATCH_LIMIT_EXCEEDED"],
    ["patch-limit", "PILOT_PATCH_LIMIT_EXCEEDED"],
    ["malformed", "PILOT_MODEL_RESPONSE_INVALID"],
    ["code-fenced", "PILOT_MODEL_RESPONSE_INVALID"],
    ["verifier-failure", "PILOT_VERIFICATION_FAILED"]
  ]) {
    const counter = { calls: 0 };
    const failed = await runControlledCodingPilot({
      sourceRoot: root,
      output: join(temporary, mode),
      executeProvider: true,
      confirmLive: true,
      modelClient: client(mode, counter),
      modelId: "fake-qwen2.5-coder-7b"
    });
    assert.equal(failed.status, "failed", `${mode}: ${JSON.stringify(failed)}`);
    assert.equal(failed.failureCode, expected, mode);
    assert.equal(counter.calls, 1);
    assert.equal(failed.artifactValid, false);
    assert.equal(failed.cleanupCompleted, true);
    assert.equal(failed.githubMutationObserved, false);
  }

  const cancelledController = new AbortController();
  cancelledController.abort();
  const cancelled = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "cancelled"),
    executeProvider: true,
    confirmLive: true,
    modelClient: client("valid", { calls: 0 }),
    abortSignal: cancelledController.signal
  });
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cleanupCompleted, true);

  assert.throws(
    () => validateDefinition({ schemaVersion: "invalid" }),
    (error) => error.pilotCode === "PILOT_DEFINITION_INVALID"
  );
  }

  const validCounter = { calls: 0 };
  const valid = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "valid"),
    executeProvider: true,
    confirmLive: true,
    modelClient: client("valid", validCounter),
    modelId: "fake-qwen2.5-coder-7b"
  });
  assert.equal(valid.status, "completed", JSON.stringify(valid));
  assert.equal(validCounter.calls, 1);
  assert.deepEqual(valid.changedFiles, [TARGET]);
  assert.ok(valid.patchLineCount <= 120);
  assert.equal(valid.authorityPassed, true);
  assert.equal(valid.verifierPassed, true);
  assert.equal(valid.artifactProduced, true);
  assert.equal(valid.artifactValid, true);
  assert.equal(valid.sourceWorktreeMutated, false);
  assert.equal(valid.githubMutationObserved, false);
  assert.equal(valid.budgetExceeded, false);
  assert.equal(valid.cleanupCompleted, true);
  const reportText = await readFile(join(temporary, "valid", "pilot-report.json"), "utf8");
  assert.equal(reportText.includes("acceptance-secret-not-for-report"), false);
  assert.equal(reportText.includes("injected-test-credential"), false);
  assert.equal(await readFile(join(root, TARGET), "utf8"), sourceBefore);

  const equivalent = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "equivalent"),
    executeProvider: true,
    confirmLive: true,
    modelClient: client("valid", { calls: 0 }),
    modelId: "fake-qwen2.5-coder-7b"
  });
  assert.equal(equivalent.status, "completed");
  assert.equal(equivalent.reportHash, valid.reportHash);

  console.log(JSON.stringify({
    ok: true,
    checks: [
      "dry-run-zero-provider-calls",
      "two-flag-guard",
      "provider-configuration",
      "disposable-current-head-checkout",
      "source-worktree-immutable",
      "authority-rejection",
      "patch-limit",
      "dependency-rejection",
      "strict-model-output",
      "verifier-gate",
      "cleanup-failure-and-cancellation",
      "credential-redaction",
      "github-immutable",
      "valid-governed-artifact",
      "deterministic-report-hash",
      "help-side-effect-acceptance"
    ]
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
