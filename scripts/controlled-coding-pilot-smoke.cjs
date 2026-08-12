#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { mkdtemp, readFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

const {
  PILOT_EXECUTION_RUNTIME_MS,
  PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT,
  PILOT_MODEL_CONTEXT_TOKEN_LIMIT,
  PILOT_PROVIDER_MAX_OUTPUT_TOKENS,
  PILOT_PROVIDER_TIMEOUT_MS,
  TARGET,
  classifyVerifierFailure,
  deriveExecutorMutationLineBudget,
  pilotProviderClientConfiguration,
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
  const semanticPadding = Array.from(
    { length: 42 },
    (_, index) => `// controlled semantic padding ${index + 1}`
  ).join("\n") + "\n";
  let path = TARGET;
  let content = `${help}${semanticPadding}${target.content}`;
  if (mode === "unauthorized") path = "docs/unauthorized.md";
  if (mode === "dependency") path = "package-lock.json";
  if (mode === "patch-limit") {
    const overLimitPadding = Array.from(
      { length: 112 },
      (_, index) => `// controlled over-limit padding ${index + 1}`
    ).join("\n") + "\n";
    content = `${help}${overLimitPadding}${target.content}`;
  }
  if (mode === "verifier-failure") {
    content = `const leaked = process.env.PILOT_SECRET;\n${help}${target.content}`;
  }
  if (mode === "typecheck-failure") {
    const declarationsStart = target.content.indexOf("type LiveSmokeStatus");
    const declarationsEnd = target.content.indexOf("const reportName");
    assert.ok(declarationsStart >= 0 && declarationsEnd > declarationsStart);
    content = `${help}${target.content.slice(0, declarationsStart)}` +
      target.content.slice(declarationsEnd);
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
      counter.lastRequest = request;
      return { output: outputFor(request, mode), providerRequestId: "pilot_fake_request" };
    }
  };
}

(async () => {
  const root = process.cwd();
  const temporary = await mkdtemp(join(tmpdir(), "controlled-pilot-smoke-"));
  const sourceBefore = await readFile(join(root, TARGET), "utf8");
  const definition = validateDefinition(JSON.parse(await readFile(join(
    root, "pilots/controlled-real-coding-v1/runpod-live-help/task.json"
  ), "utf8")));
  for (const requiredPromptText of [
    "LiveSmokeStatus", "LiveSmokeReport", "smallest additive change",
    "Do not delete, rename, reorder, or rewrite unrelated declarations or functions",
    "Do not refactor or reformat unrelated code",
    "Do not remove existing behavior merely to reduce output size"
  ]) {
    assert.ok(definition.taskPrompt.includes(requiredPromptText), requiredPromptText);
  }
  for (const stage of [
    "typecheck", "help_acceptance", "normal_missing_env", "runpod_proxy_smoke"
  ]) {
    const unsafeError = Object.assign(new Error("secret verifier output"), {
      code: 2,
      stdout: "prompt and source contents",
      stderr: "authorization header"
    });
    const classified = classifyVerifierFailure(stage, unsafeError);
    assert.equal(classified.pilotCode, "PILOT_VERIFICATION_FAILED");
    assert.deepEqual(classified.verifierDiagnostic, {
      verifierStage: stage,
      verifierExitCode: 2,
      verifierCode: "COMMAND_FAILED"
    });
    assert.deepEqual(Object.keys(classified.verifierDiagnostic).sort(), [
      "verifierCode", "verifierExitCode", "verifierStage"
    ]);
  }
  assert.equal(PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT, 6_144);
  assert.equal(PILOT_PROVIDER_MAX_OUTPUT_TOKENS, 6_000);
  assert.equal(PILOT_MODEL_CONTEXT_TOKEN_LIMIT, 16_384);
  assert.ok(PILOT_PROVIDER_TIMEOUT_MS <= PILOT_EXECUTION_RUNTIME_MS);
  assert.ok(PILOT_PROVIDER_MAX_OUTPUT_TOKENS <= PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT);
  assert.equal(deriveExecutorMutationLineBudget({
    sourceFiles: [
      { path: TARGET, content: "one\ntwo\nthree" },
      { path: "apps/cli/src/read-only.ts", content: "ignored\n".repeat(500) },
      { path: "apps/cli/src/forbidden.ts", content: "ignored\n".repeat(500) }
    ],
    allowedMutationPaths: [TARGET, "apps/cli/src/forbidden.ts"],
    forbiddenPaths: ["apps/cli/src/forbidden.ts"],
    maxPatchLines: 120
  }), 126);
  const integrations = await import("../dist/packages/integrations/src/index.js");
  const credential = { async getCredential() { return "offline-budget-secret"; } };
  const modelRequest = {
    modelId: "budget-fixture",
    instruction: "{}",
    instructionHash: `sha256:${"1".repeat(64)}`,
    requestKey: `sha256:${"2".repeat(64)}`,
    outputSchema: {},
    outputTokenLimit: PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT,
    maxOutputBytes: 10_000,
    remainingRuntimeMs: PILOT_EXECUTION_RUNTIME_MS
  };
  const clientConfiguration = (overrides = {}) => ({
    schemaVersion: integrations.RUNPOD_MODEL_CLIENT_VERSION,
    modelId: "budget-fixture",
    endpoint: { type: "serverless", endpointId: "offline_budget" },
    structuredOutputMode: "json_schema",
    requestTimeoutMs: PILOT_PROVIDER_TIMEOUT_MS,
    temperature: 0,
    maxOutputTokens: PILOT_PROVIDER_MAX_OUTPUT_TOKENS,
    ...overrides
  });
  assert.deepEqual(pilotProviderClientConfiguration(
    integrations.RUNPOD_MODEL_CLIENT_VERSION,
    {
      modelId: "budget-fixture",
      baseUrl: "https://fixture.invalid/v1"
    }
  ), {
    schemaVersion: integrations.RUNPOD_MODEL_CLIENT_VERSION,
    modelId: "budget-fixture",
    endpoint: {
      type: "custom_openai_compatible",
      baseUrl: "https://fixture.invalid/v1"
    },
    structuredOutputMode: "json_schema",
    requestTimeoutMs: PILOT_PROVIDER_TIMEOUT_MS,
    temperature: 0,
    maxOutputTokens: PILOT_PROVIDER_MAX_OUTPUT_TOKENS
  });
  await assert.rejects(
    new integrations.RunpodOpenAICompatibleModelClient(
      clientConfiguration({ requestTimeoutMs: PILOT_EXECUTION_RUNTIME_MS + 1 }),
      credential
    ).execute(modelRequest, {}),
    (error) => error.code === "RUNPOD_REQUEST_REJECTED"
  );
  await assert.rejects(
    new integrations.RunpodOpenAICompatibleModelClient(
      clientConfiguration({ maxOutputTokens: PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT + 1 }),
      credential
    ).execute(modelRequest, {}),
    (error) => error.code === "RUNPOD_REQUEST_REJECTED"
  );
  const originalFetch = globalThis.fetch;
  let providerRequestBody;
  globalThis.fetch = async (url, init) => {
    const request = url instanceof Request ? url : new Request(url, init);
    providerRequestBody = JSON.parse(await request.text());
    return new Response(JSON.stringify({
      id: "chatcmpl_truncated",
      object: "chat.completion",
      created: 1,
      model: "budget-fixture",
      choices: [{
        index: 0,
        message: { role: "assistant", content: "{\"schemaVersion\":" },
        finish_reason: "length",
        logprobs: null
      }],
      usage: {
        prompt_tokens: 10,
        completion_tokens: PILOT_PROVIDER_MAX_OUTPUT_TOKENS,
        total_tokens: 10 + PILOT_PROVIDER_MAX_OUTPUT_TOKENS
      }
    }), { headers: { "content-type": "application/json" } });
  };
  try {
    await assert.rejects(
      new integrations.RunpodOpenAICompatibleModelClient(
        clientConfiguration(), credential
      ).execute(modelRequest, {}),
      (error) => error.code === "RUNPOD_RESPONSE_TRUNCATED"
    );
    assert.equal(providerRequestBody.max_tokens, 6_000);
    assert.equal(providerRequestBody.response_format.type, "json_schema");
    assert.deepEqual(
      providerRequestBody.response_format.json_schema.schema,
      modelRequest.outputSchema
    );
    await assert.rejects(
      new integrations.RunpodOpenAICompatibleModelClient(
        clientConfiguration({ structuredOutputMode: "json_object" }), credential
      ).execute(modelRequest, {}),
      (error) => error.code === "RUNPOD_RESPONSE_TRUNCATED"
    );
    assert.deepEqual(providerRequestBody.response_format, { type: "json_object" });
    globalThis.fetch = async () => new Response(JSON.stringify({
      error: { message: "schema unsupported" }
    }), {
      status: 400,
      headers: { "content-type": "application/json" }
    });
    await assert.rejects(
      new integrations.RunpodOpenAICompatibleModelClient(
        clientConfiguration(), credential
      ).execute(modelRequest, {}),
      (error) => error.code === "RUNPOD_JSON_SCHEMA_UNSUPPORTED"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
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
    ["verifier-failure", "PILOT_VERIFICATION_FAILED"],
    ["typecheck-failure", "PILOT_VERIFICATION_FAILED"]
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
    if (mode === "patch-limit") {
      assert.deepEqual(failed.providerDiagnostic, {
        proposedPatchLines: 121,
        maxPatchLines: 120,
        executorMutationLineBudget: 2 * sourceBefore.split(/\r?\n/).length + 120
      });
    }
    if (mode === "typecheck-failure") {
      assert.equal(failed.verifierDiagnostic.verifierStage, "typecheck");
      assert.equal(failed.verifierDiagnostic.verifierCode, "COMMAND_FAILED");
      assert.equal(Number.isSafeInteger(failed.verifierDiagnostic.verifierExitCode), true);
      assert.deepEqual(Object.keys(failed.verifierDiagnostic).sort(), [
        "verifierCode", "verifierExitCode", "verifierStage"
      ]);
    }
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
  assert.equal(validCounter.lastRequest.remainingRuntimeMs, PILOT_EXECUTION_RUNTIME_MS);
  assert.equal(
    validCounter.lastRequest.outputTokenLimit,
    PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT
  );
  assert.deepEqual(validCounter.lastRequest.outputSchema.required, [
    "schemaVersion", "mutations", "summary", "assumptions", "unresolvedQuestions"
  ]);
  assert.equal(
    validCounter.lastRequest.outputSchema.properties.schemaVersion.const,
    integrations.CODING_EXECUTOR_MODEL_OUTPUT_VERSION
  );
  assert.ok(PILOT_PROVIDER_TIMEOUT_MS <= validCounter.lastRequest.remainingRuntimeMs);
  assert.ok(
    PILOT_PROVIDER_MAX_OUTPUT_TOKENS <= validCounter.lastRequest.outputTokenLimit
  );
  assert.deepEqual(valid.changedFiles, [TARGET]);
  assert.equal(valid.patchLineCount, 51);
  const targetSourceLines = sourceBefore.split(/\r?\n/).length;
  const expectedMaterializationBudget = 2 * targetSourceLines + 120;
  assert.ok(2 * targetSourceLines + 51 > 120);
  assert.deepEqual(valid.providerDiagnostic, {
    proposedPatchLines: 51,
    maxPatchLines: 120,
    executorMutationLineBudget: expectedMaterializationBudget
  });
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

  const previousDebug = process.env.CONTROLLED_PILOT_DEBUG;
  process.env.CONTROLLED_PILOT_DEBUG = "1";
  let debugOutput = "";
  const originalStderrWrite = process.stderr.write;
  process.stderr.write = ((chunk) => {
    debugOutput += String(chunk);
    return true;
  });
  const rejected = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "provider-rejected"),
    executeProvider: true,
    confirmLive: true,
    modelId: "fake-qwen2.5-coder-7b",
    modelClient: {
      async execute() {
        const error = new Error("secret must not be reported");
        error.code = "RUNPOD_REQUEST_REJECTED";
        throw error;
      }
    }
  });
  process.stderr.write = originalStderrWrite;
  if (previousDebug === undefined) delete process.env.CONTROLLED_PILOT_DEBUG;
  else process.env.CONTROLLED_PILOT_DEBUG = previousDebug;
  assert.equal(rejected.failureCode, "PILOT_PROVIDER_CALL_FAILED");
  assert.deepEqual(rejected.providerDiagnostic, {
    remainingRuntimeMs: PILOT_EXECUTION_RUNTIME_MS,
    outputTokenLimit: PILOT_EXECUTOR_OUTPUT_TOKEN_LIMIT,
    configuredRequestTimeoutMs: PILOT_PROVIDER_TIMEOUT_MS,
    configuredMaxOutputTokens: PILOT_PROVIDER_MAX_OUTPUT_TOKENS,
    executorMutationLineBudget: 2 * sourceBefore.split(/\r?\n/).length + 120,
    providerErrorCode: "RUNPOD_REQUEST_REJECTED",
    executorDiagnosticCode: "EXECUTOR_PROVIDER_REJECTED"
  });
  const parsedDebug = JSON.parse(debugOutput.trim().split("\n").at(-1));
  assert.deepEqual(parsedDebug, rejected.providerDiagnostic);
  assert.equal(debugOutput.includes("offline-budget-secret"), false);
  assert.equal(debugOutput.includes("secret must not be reported"), false);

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
      "provider-budget-fail-closed",
      "truncated-provider-response-rejected",
      "canonical-json-schema-forwarded",
      "json-schema-unsupported-fail-closed",
      "explicit-json-object-supported",
      "pilot-provider-budget-compatible",
      "derived-full-file-materialization-budget",
      "read-only-forbidden-lines-excluded",
      "semantic-51-line-replacement-accepted",
      "safe-provider-debug-diagnostic",
      "precise-minimal-additive-task-prompt",
      "verifier-stage-failure-classification",
      "safe-verifier-diagnostic",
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
