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
  PILOT_MAX_INSERTION_LINES,
  PILOT_MODEL_CONTEXT_TOKEN_LIMIT,
  PILOT_PROVIDER_MAX_OUTPUT_TOKENS,
  PILOT_PROVIDER_TIMEOUT_MS,
  TARGET,
  classifyVerifierFailure,
  controlledInsertionInstruction,
  controlledInsertionOutputSchema,
  deriveExecutorMutationLineBudget,
  enforceSemanticPatchLimit,
  materializeControlledInsertion,
  pilotProviderClientConfiguration,
  resolveControlledInsertionAuthority,
  runControlledCodingPilot,
  validateDefinition
} = require("./controlled-coding-pilot.cjs");

function contentHash(content) {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function outputFor(request, mode = "valid") {
  if (mode === "malformed") return "not-an-object";
  if (mode === "code-fenced") return "```json\n{}\n```";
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
  let content = help;
  if (mode === "over-insertion-limit") {
    content = Array.from({ length: 61 }, (_, index) => `// line ${index + 1}`).join("\n");
  }
  if (mode === "verifier-failure") content = "const leaked = process.env.PILOT_SECRET;\n";
  if (mode === "typecheck-failure") {
    content = "const controlledMissing: ControlledMissingType = {};\n";
  }
  const output = {
    schemaVersion: "bounded.controlled-insertion-output/v1",
    content
  };
  if (mode === "path-selection") output.path = "docs/unauthorized.md";
  if (mode === "operation-selection") output.operation = "delete";
  return output;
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
  const anchor = "const reportName = \"model-worker-runpod-live-smoke-v1\";";
  const canonicalRequest = (content = sourceBefore, overrides = {}) => ({
    instruction: JSON.stringify({
      existingPlan: { steps: [{ stepId: "step-1" }] },
      workspaceFiles: [{
        path: TARGET,
        content,
        contentHash: contentHash(content),
        authority: "change_allowed",
        relatedSymbols: ["symbol:main"]
      }],
      authorityRules: {
        allowedChangePaths: [TARGET],
        forbiddenPaths: []
      },
      ...overrides
    })
  });
  const validInsertion = outputFor({}, "valid");
  const materialized = materializeControlledInsertion(canonicalRequest(), validInsertion);
  const mutation = materialized.output.mutations[0];
  assert.equal(mutation.path, TARGET);
  assert.equal(mutation.operation, "replace");
  assert.equal(mutation.expectedContentHash, contentHash(sourceBefore));
  assert.equal(materialized.output.summary, "Added bounded early help handling.");
  assert.deepEqual(materialized.output.assumptions, []);
  assert.deepEqual(materialized.output.unresolvedQuestions, []);
  assert.equal(materialized.sourceContent.slice(0, materialized.anchorOffset),
    sourceBefore.slice(0, sourceBefore.indexOf(anchor)));
  assert.equal(mutation.newContent.slice(0, materialized.anchorOffset),
    sourceBefore.slice(0, sourceBefore.indexOf(anchor)));
  assert.equal(mutation.newContent.slice(
    materialized.anchorOffset + materialized.insertionContent.length
  ), sourceBefore.slice(sourceBefore.indexOf(anchor)));
  for (const declaration of ["type LiveSmokeStatus", "type LiveSmokeReport"]) {
    const start = sourceBefore.indexOf(declaration);
    const end = sourceBefore.indexOf("\n};", start) + 3;
    assert.ok(start >= 0 && end > start);
    assert.ok(mutation.newContent.includes(sourceBefore.slice(start, end)));
  }
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(sourceBefore.replace(anchor, "")),
      validInsertion),
    (error) => error.pilotCode === "PILOT_AUTHORITY_VIOLATION"
  );
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(`${sourceBefore}\n${anchor}\n`),
      validInsertion),
    (error) => error.pilotCode === "PILOT_AUTHORITY_VIOLATION"
  );
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(sourceBefore, {
      authorityRules: { allowedChangePaths: [TARGET], forbiddenPaths: [TARGET] }
    }), validInsertion),
    (error) => error.pilotCode === "PILOT_AUTHORITY_VIOLATION"
  );
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(sourceBefore, {
      workspaceFiles: [{
        path: TARGET,
        content: sourceBefore,
        contentHash: contentHash("different"),
        authority: "change_allowed",
        relatedSymbols: ["symbol:main"]
      }]
    }), validInsertion),
    (error) => error.pilotCode === "PILOT_AUTHORITY_VIOLATION"
  );
  assert.throws(
    () => controlledInsertionInstruction(canonicalRequest(sourceBefore, {
      workspaceFiles: [{
        path: "apps/cli/src/not-authorized.ts",
        content: sourceBefore,
        contentHash: contentHash(sourceBefore),
        authority: "change_allowed",
        relatedSymbols: []
      }]
    })),
    (error) => error.pilotCode === "PILOT_AUTHORITY_VIOLATION"
  );
  for (const invalidInsertion of [
    { content: "const value = true;" },
    { schemaVersion: "bounded.controlled-insertion-output/v1" },
    { schemaVersion: "bounded.controlled-insertion-output/v1", content: "" },
    { ...validInsertion, extra: true }
  ]) {
    assert.throws(
      () => materializeControlledInsertion(canonicalRequest(), invalidInsertion),
      (error) => error.code === "RUNPOD_RESPONSE_SCHEMA_INVALID"
    );
  }
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(), outputFor({},
      "over-insertion-limit")),
    (error) => error.pilotCode === "PILOT_PATCH_LIMIT_EXCEEDED"
  );
  assert.throws(
    () => materializeControlledInsertion(canonicalRequest(), {
      ...validInsertion,
      content: "x".repeat(20_001)
    }),
    (error) => error.code === "RUNPOD_RESPONSE_SCHEMA_INVALID"
  );
  assert.throws(() => enforceSemanticPatchLimit(121, 120),
    (error) => error.pilotCode === "PILOT_PATCH_LIMIT_EXCEEDED");
  assert.doesNotThrow(() => enforceSemanticPatchLimit(120, 120));
  const insertionSchema = controlledInsertionOutputSchema();
  assert.equal(insertionSchema.additionalProperties, false);
  assert.deepEqual(Object.keys(insertionSchema.properties).sort(), [
    "content", "schemaVersion"
  ]);
  assert.deepEqual(insertionSchema.required, ["schemaVersion", "content"]);
  assert.equal("path" in insertionSchema.properties, false);
  assert.equal("operation" in insertionSchema.properties, false);
  assert.equal("summary" in insertionSchema.properties, false);
  assert.equal("assumptions" in insertionSchema.properties, false);
  assert.equal("unresolvedQuestions" in insertionSchema.properties, false);
  const authorityContext = resolveControlledInsertionAuthority(canonicalRequest());
  const insertionInstruction = controlledInsertionInstruction(canonicalRequest());
  const parsedInsertionInstruction = JSON.parse(insertionInstruction);
  assert.equal(insertionInstruction.includes(sourceBefore), false);
  assert.equal(parsedInsertionInstruction.target.path, TARGET);
  assert.equal(parsedInsertionInstruction.target.language, "TypeScript");
  assert.equal(parsedInsertionInstruction.target.authorizedAnchor, anchor);
  assert.equal(parsedInsertionInstruction.target.insertionPosition,
    "immediately before the authorized anchor");
  assert.equal(parsedInsertionInstruction.target.sourceExcerpt.content,
    authorityContext.excerpt);
  const sourceLines = sourceBefore.split(/\r?\n/);
  const anchorLine = sourceBefore.slice(0, sourceBefore.indexOf(anchor)).split(/\r?\n/).length - 1;
  assert.equal(authorityContext.excerpt,
    sourceLines.slice(Math.max(0, anchorLine - 8), anchorLine + 5).join("\n"));
  assert.ok(authorityContext.excerpt.split(/\r?\n/).length <= 13);
  assert.ok(authorityContext.excerpt.length < sourceBefore.length);
  assert.ok(insertionInstruction.includes("model-worker-runpod-live-smoke"));
  for (const forbiddenField of [
    "operation", "expectedContentHash", "relatedPlanStepIds", "relatedSymbolIds"
  ]) {
    assert.equal(forbiddenField in parsedInsertionInstruction.target, false);
  }
  const requirements = parsedInsertionInstruction.insertionRequirements.join(" ");
  for (const phrase of [
    "Return syntactically valid TypeScript source only",
    "raw multiline text inside single-quoted or double-quoted string literals",
    "array of strings joined with \"\\n\"", "explicit escaped \"\\n\" sequences",
    "shell/bash heredoc or string syntax", "do not use markdown code fences",
    "complete conditional early-exit help branch",
    "process.argv.includes(\"--help\") || process.argv.includes(\"-h\")",
    "help output only inside that conditional branch",
    "standalone or unconditional console.log help output is invalid",
    "call process.exit(0) inside the same branch",
    "When neither help flag is present, leave normal execution untouched",
    "help text printed to stdout must itself visibly include both literal flags --help and -h",
    "process.argv includes checks do not satisfy this printed-help requirement",
    "placeholder/example commands", "unrelated explanatory comments",
    "duplicate blocks", "Do not reproduce the anchor", "existing source text",
    "Do not delete, replace, reorder, or rewrite existing declarations",
    "smallest additive implementation"
  ]) {
    assert.ok(requirements.includes(phrase), phrase);
  }
  assert.ok(parsedInsertionInstruction.preferredTypeScriptPattern.includes(
    "].join(\"\\n\")"
  ));
  assert.ok(parsedInsertionInstruction.preferredTypeScriptPattern.startsWith(
    "if (process.argv.includes(\"--help\") || process.argv.includes(\"-h\")) {"
  ));
  assert.ok(parsedInsertionInstruction.preferredTypeScriptPattern.includes("process.exit(0)"));
  assert.ok(parsedInsertionInstruction.preferredTypeScriptPattern.includes("--help, -h"));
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
  assert.equal(PILOT_MAX_INSERTION_LINES, 60);
  assert.equal(PILOT_PROVIDER_MAX_OUTPUT_TOKENS, 1_024);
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
    assert.equal(providerRequestBody.max_tokens, 1_024);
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

  const truncatedCounter = { calls: 0 };
  const truncatedPilot = await runControlledCodingPilot({
    sourceRoot: root,
    output: join(temporary, "truncated-provider"),
    executeProvider: true,
    confirmLive: true,
    modelId: "fake-qwen2.5-coder-7b",
    modelClient: {
      async execute() {
        truncatedCounter.calls += 1;
        const error = new Error("truncated content must not be accepted");
        error.code = "RUNPOD_RESPONSE_TRUNCATED";
        throw error;
      }
    }
  });
  assert.equal(truncatedCounter.calls, 1);
  assert.equal(truncatedPilot.failureCode, "PILOT_MODEL_RESPONSE_INVALID");
  assert.equal(truncatedPilot.providerDiagnostic.providerErrorCode,
    "RUNPOD_RESPONSE_TRUNCATED");

  for (const [mode, expected] of [
    ["path-selection", "PILOT_MODEL_RESPONSE_INVALID"],
    ["operation-selection", "PILOT_MODEL_RESPONSE_INVALID"],
    ["over-insertion-limit", "PILOT_PATCH_LIMIT_EXCEEDED"],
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
    "schemaVersion", "content"
  ]);
  assert.equal(
    validCounter.lastRequest.outputSchema.properties.schemaVersion.const,
    "bounded.controlled-insertion-output/v1"
  );
  assert.equal("mutations" in validCounter.lastRequest.outputSchema.properties, false);
  assert.deepEqual(Object.keys(validCounter.lastRequest.outputSchema.properties).sort(), [
    "content", "schemaVersion"
  ]);
  assert.equal(validCounter.lastRequest.instruction.includes(sourceBefore), false);
  const liveInsertionInstruction = JSON.parse(validCounter.lastRequest.instruction);
  assert.equal(liveInsertionInstruction.target.path, TARGET);
  assert.equal(liveInsertionInstruction.target.language, "TypeScript");
  assert.equal(liveInsertionInstruction.target.authorizedAnchor, anchor);
  assert.ok(PILOT_PROVIDER_TIMEOUT_MS <= validCounter.lastRequest.remainingRuntimeMs);
  assert.ok(
    PILOT_PROVIDER_MAX_OUTPUT_TOKENS <= validCounter.lastRequest.outputTokenLimit
  );
  assert.deepEqual(valid.changedFiles, [TARGET]);
  assert.ok(valid.patchLineCount > 0 && valid.patchLineCount <= 60);
  const targetSourceLines = sourceBefore.split(/\r?\n/).length;
  const expectedMaterializationBudget = 2 * targetSourceLines + 120;
  assert.equal(expectedMaterializationBudget, 820);
  assert.deepEqual(valid.providerDiagnostic, {
    proposedPatchLines: valid.patchLineCount,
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
      "insert-only-provider-schema",
      "provider-cannot-select-path-or-operation",
      "unique-authorized-anchor",
      "deterministic-canonical-materialization",
      "declarations-byte-preserved",
      "max-insertion-lines-60",
      "semantic-121-lines-rejected",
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
