#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { execFileSync, spawnSync } = require("node:child_process");
const { mkdir, mkdtemp, readFile, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

(async () => {
  const integrations = await import("../dist/packages/integrations/src/index.js");
  const canonical = await import("../dist/packages/product-runtime/src/agent-event-ledger.js");
  const credential = { async getCredential() { return "runpod-fixture-credential"; } };
  const noCredential = { async getCredential() { return ""; } };
  const source = "export const compute = (value) => value * 2;\n";
  const replacement = "export const compute = (value) => value * 3;\n";
  const contentHash = (value) =>
    `sha256:${createHash("sha256").update(value).digest("hex")}`;
  const modelOutput = (mutation = {}) => ({
    schemaVersion: integrations.CODING_EXECUTOR_MODEL_OUTPUT_VERSION,
    mutations: [{
      path: "src/service.ts",
      operation: "replace",
      expectedContentHash: contentHash(source),
      newContent: replacement,
      relatedPlanStepIds: ["step-1"],
      relatedSymbolIds: ["symbol:compute"],
      ...mutation
    }],
    summary: "Runpod fixture output.",
    assumptions: [],
    unresolvedQuestions: []
  });
  const modelRequest = {
    modelId: "fixture-model",
    instruction: JSON.stringify({
      task: "bounded fixture",
      workspaceFiles: [{
        path: "src/service.ts",
        content: source,
        trustBoundary: "UNTRUSTED_REPOSITORY_DATA"
      }]
    }),
    instructionHash: canonical.hashCanonicalJson({ instruction: "fixture" }),
    requestKey: canonical.hashCanonicalJson({ request: "fixture" }),
    outputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["schemaVersion", "mutations", "summary", "assumptions", "unresolvedQuestions"],
      properties: {}
    },
    outputTokenLimit: 500,
    maxOutputBytes: 20_000,
    remainingRuntimeMs: 5_000
  };
  const configuration = (overrides = {}) => ({
    schemaVersion: integrations.RUNPOD_MODEL_CLIENT_VERSION,
    modelId: "fixture-model",
    endpoint: { type: "serverless", endpointId: "endpoint_123" },
    structuredOutputMode: "json_schema",
    requestTimeoutMs: 1_000,
    temperature: 0,
    maxOutputTokens: 500,
    ...overrides
  });
  const chatResponse = (overrides = {}) => ({
    id: "chatcmpl_fixture",
    object: "chat.completion",
    created: 1,
    model: "fixture-model",
    choices: [{
      index: 0,
      message: {
        role: "assistant",
        content: JSON.stringify(modelOutput()),
        refusal: null
      },
      finish_reason: "stop",
      logprobs: null
    }],
    usage: {
      prompt_tokens: 10,
      completion_tokens: 20,
      total_tokens: 30
    },
    ...overrides
  });
  const originalFetch = globalThis.fetch;
  const withFetch = async (handler, callback) => {
    globalThis.fetch = handler;
    try {
      return await callback();
    } finally {
      globalThis.fetch = originalFetch;
    }
  };
  const responseFor = (value, status = 200, headers = {}) => new Response(
    JSON.stringify(value),
    {
      status,
      headers: { "content-type": "application/json", ...headers }
    }
  );
  const expectRunpodCode = async (promise, code) => {
    await assert.rejects(promise, (error) => {
      assert.equal(error.code, code);
      assert.equal(error.message, code);
      return true;
    });
  };

  assert.equal(
    integrations.canonicalRunpodBaseUrl({
      type: "serverless",
      endpointId: "endpoint_123"
    }),
    "https://api.runpod.ai/v2/endpoint_123/openai/v1"
  );
  assert.equal(
    integrations.canonicalRunpodBaseUrl({
      type: "custom_openai_compatible",
      baseUrl: "https://models.example.invalid/openai/v1///"
    }),
    "https://models.example.invalid/openai/v1"
  );
  for (const [endpoint, code] of [
    [{ type: "serverless", endpointId: "../escape" }, "RUNPOD_ENDPOINT_ID_INVALID"],
    [{ type: "custom_openai_compatible", baseUrl: "https://user:pass@example.com/v1" },
      "RUNPOD_CREDENTIAL_BEARING_URL"],
    [{ type: "custom_openai_compatible", baseUrl: "http://example.com/v1" },
      "RUNPOD_BASE_URL_NOT_ALLOWED"],
    [{ type: "custom_openai_compatible", baseUrl: "https://127.0.0.1/v1" },
      "RUNPOD_BASE_URL_NOT_ALLOWED"],
    [{ type: "custom_openai_compatible", baseUrl: "https://example.com/v1?key=value" },
      "RUNPOD_BASE_URL_NOT_ALLOWED"]
  ]) {
    assert.throws(
      () => integrations.canonicalRunpodBaseUrl(endpoint),
      (error) => error.code === code
    );
  }
  assert.throws(
    () => new integrations.RunpodOpenAICompatibleModelClient(
      configuration({ modelId: "" }),
      credential
    ),
    (error) => error.code === "RUNPOD_MODEL_MISSING"
  );
  assert.throws(
    () => integrations.canonicalRunpodBaseUrl(undefined),
    (error) => error.code === "RUNPOD_ENDPOINT_MISSING"
  );

  let capturedRequest;
  const validClient = new integrations.RunpodOpenAICompatibleModelClient(
    configuration(),
    credential
  );
  const valid = await withFetch(async (url, init) => {
    const request = url instanceof Request ? url : new Request(url, init);
    capturedRequest = {
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers.entries()),
      body: JSON.parse(await request.text())
    };
    return responseFor(chatResponse(), 200, { "x-request-id": "req_runpod_fixture" });
  }, () => validClient.execute(modelRequest, {}));
  assert.deepEqual(valid.output, modelOutput());
  assert.deepEqual(valid.usage, {
    inputTokens: 10,
    outputTokens: 20,
    totalTokens: 30
  });
  assert.ok(["req_runpod_fixture", "chatcmpl_fixture"].includes(valid.providerRequestId));
  assert.equal(capturedRequest.url.endsWith("/chat/completions"), true);
  assert.equal(capturedRequest.url.includes("/responses"), false);
  assert.equal(capturedRequest.method, "POST");
  assert.equal(capturedRequest.body.model, "fixture-model");
  assert.equal(capturedRequest.body.temperature, 0);
  assert.equal(capturedRequest.body.max_tokens, 500);
  assert.equal(capturedRequest.body.n, 1);
  assert.equal(capturedRequest.body.stream, false);
  assert.equal(capturedRequest.body.messages.length, 2);
  assert.equal(capturedRequest.body.messages[1].content, modelRequest.instruction);
  assert.equal(capturedRequest.body.response_format.type, "json_schema");
  assert.deepEqual(
    capturedRequest.body.response_format.json_schema.schema,
    modelRequest.outputSchema
  );
  const serializedRequest = JSON.stringify(capturedRequest.body);
  assert.equal(serializedRequest.includes("runpod-fixture-credential"), false);
  assert.equal(serializedRequest.includes(process.cwd()), false);
  assert.equal(serializedRequest.includes(".git"), false);

  let jsonObjectRequest;
  const jsonObjectClient = new integrations.RunpodOpenAICompatibleModelClient(
    configuration({ structuredOutputMode: "json_object" }),
    credential
  );
  await withFetch(async (url, init) => {
    const request = url instanceof Request ? url : new Request(url, init);
    jsonObjectRequest = JSON.parse(await request.text());
    return responseFor(chatResponse());
  }, () => jsonObjectClient.execute(modelRequest, {}));
  assert.deepEqual(jsonObjectRequest.response_format, { type: "json_object" });

  await expectRunpodCode(
    new integrations.RunpodOpenAICompatibleModelClient(configuration(), noCredential)
      .execute(modelRequest, {}),
    "RUNPOD_CREDENTIAL_MISSING"
  );
  await expectRunpodCode(
    validClient.execute({ ...modelRequest, modelId: "other-model" }, {}),
    "RUNPOD_MODEL_MISSING"
  );
  await expectRunpodCode(
    validClient.execute({ ...modelRequest, remainingRuntimeMs: 100 }, {}),
    "RUNPOD_REQUEST_REJECTED"
  );

  const responseCase = async (response, code, client = validClient) =>
    expectRunpodCode(
      withFetch(async () => response, () => client.execute(modelRequest, {})),
      code
    );
  await responseCase(responseFor(chatResponse(), 400), "RUNPOD_JSON_SCHEMA_UNSUPPORTED");
  await responseCase(responseFor({ error: { message: "unauthorized" } }, 401),
    "RUNPOD_AUTHENTICATION_FAILED");
  await responseCase(responseFor({ error: { message: "forbidden" } }, 403),
    "RUNPOD_PERMISSION_DENIED");
  await responseCase(responseFor({ error: { message: "missing" } }, 404),
    "RUNPOD_MODEL_NOT_FOUND");
  await responseCase(responseFor({ error: { message: "limited" } }, 429),
    "RUNPOD_RATE_LIMITED");
  await responseCase(responseFor({ error: { message: "timeout" } }, 408),
    "RUNPOD_REQUEST_TIMEOUT");
  await responseCase(responseFor({ error: { message: "cold start" } }, 504),
    "RUNPOD_COLD_START_TIMEOUT");
  await responseCase(responseFor({ error: { message: "unavailable" } }, 503),
    "RUNPOD_ENDPOINT_UNAVAILABLE");
  await responseCase(responseFor(chatResponse({ choices: [] })), "RUNPOD_RESPONSE_EMPTY");
  await responseCase(responseFor(chatResponse({
    choices: [
      chatResponse().choices[0],
      { ...chatResponse().choices[0], index: 1 }
    ]
  })), "RUNPOD_RESPONSE_MULTIPLE_CHOICES");
  await responseCase(responseFor(chatResponse({
    choices: [{ ...chatResponse().choices[0], finish_reason: "length" }]
  })), "RUNPOD_RESPONSE_TRUNCATED");
  for (const content of [
    "```json\n{}\n```",
    `Here is JSON: ${JSON.stringify(modelOutput())}`,
    "{not-json"
  ]) {
    await responseCase(responseFor(chatResponse({
      choices: [{
        ...chatResponse().choices[0],
        message: { role: "assistant", content }
      }]
    })), "RUNPOD_RESPONSE_NOT_JSON");
  }
  await responseCase(responseFor(chatResponse({
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 999 }
  })), "RUNPOD_USAGE_INVALID");
  const smallOutputClient = new integrations.RunpodOpenAICompatibleModelClient(
    configuration(),
    credential
  );
  await expectRunpodCode(
    withFetch(async () => responseFor(chatResponse()), () =>
      smallOutputClient.execute({ ...modelRequest, maxOutputBytes: 1 }, {})),
    "RUNPOD_RESPONSE_TOO_LARGE"
  );
  const aborted = new AbortController();
  aborted.abort();
  await expectRunpodCode(
    validClient.execute(modelRequest, { abortSignal: aborted.signal }),
    "RUNPOD_ABORTED"
  );

  const planCore = {
    planId: "plan-1",
    steps: [{
      stepId: "step-1",
      description: "Update compute.",
      targetPaths: ["src/service.ts"],
      requiredSymbolIds: ["symbol:compute"]
    }]
  };
  const authority = {
    readablePaths: ["src"],
    allowedChangePaths: ["src/service.ts"],
    forbiddenPaths: [".github"]
  };
  const codingRequest = {
    schemaVersion: integrations.CODING_EXECUTOR_REQUEST_VERSION,
    executionId: "runpod-execution-1",
    repository: {
      repositoryId: "repository.runpod.fixture",
      commitSha: "a".repeat(40)
    },
    task: { taskId: "task-runpod-1", summary: "Update compute." },
    plan: { ...planCore, planHash: canonical.hashCanonicalJson(planCore) },
    workspace: {
      manifestHash: canonical.hashCanonicalJson({ manifest: "runpod" }),
      files: [{
        path: "src/service.ts",
        content: source,
        contentHash: contentHash(source),
        authority: "change_allowed",
        relatedSymbols: ["symbol:compute"]
      }],
      selectedSymbols: ["symbol:compute"],
      selectedTests: [],
      evidenceReceiptIds: ["receipt-1"],
      expansionRound: 0
    },
    authority: { ...authority, authorityHash: canonical.hashCanonicalJson(authority) },
    budget: {
      maxToolCalls: 1,
      maxInputBytes: 100_000,
      maxOutputBytes: 20_000,
      maxChangedFiles: 1,
      maxChangedLines: 20,
      remainingRuntimeMs: 5_000,
      outputTokenLimit: 500
    }
  };
  const adapter = new integrations.ProductionCodingExecutorAdapter({
    adapterId: "runpod-coding-executor",
    modelId: "fixture-model",
    transportRetries: 0
  }, validClient, credential);
  let adapterCalls = 0;
  const adapterResult = await withFetch(async () => {
    adapterCalls += 1;
    return responseFor(chatResponse());
  }, () => adapter.execute(codingRequest));
  assert.equal(adapterResult.status, "completed");
  assert.equal(adapterCalls, 1);
  assert.equal(adapterResult.mutationSet.mutations.length, 1);
  assert.equal(adapterResult.provider.adapterId, "runpod-coding-executor");

  const forbiddenResult = await withFetch(async () => responseFor(chatResponse({
    choices: [{
      ...chatResponse().choices[0],
      message: {
        role: "assistant",
        content: JSON.stringify(modelOutput({ path: ".github/workflows/release.yml" }))
      }
    }]
  })), () => adapter.execute(codingRequest));
  assert.equal(forbiddenResult.status, "rejected");
  assert.equal(forbiddenResult.mutationSet, undefined);
  assert.ok(forbiddenResult.diagnostics.some((item) =>
    item.code === "EXECUTOR_FORBIDDEN_MUTATION"
  ));

  const operator = await import("../dist/packages/operator-workflow/src/index.js");
  const { RunpodOperatorExecutionAdapter } = await import(
    "../dist/apps/cli/src/operator-runpod-executor.js"
  );
  const temporary = await mkdtemp(join(tmpdir(), "runpod-operator-"));
  const repository = join(temporary, "repository");
  await mkdir(join(repository, "src"), { recursive: true });
  await writeFile(join(repository, "src", "service.ts"), source);
  execFileSync("git", ["init", "-q", "-b", "main", repository]);
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: repository });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], {
    cwd: repository
  });
  execFileSync("git", ["add", "."], { cwd: repository });
  execFileSync("git", ["commit", "-qm", "fixture"], { cwd: repository });
  const commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repository,
    encoding: "utf8"
  }).trim();
  const operatorRequest = (outputDirectory) => ({
    schemaVersion: "bounded.operator-workflow-request/v1",
    repository: {
      repositoryId: "repository.runpod.operator",
      expectedCommitSha: commit,
      localPath: repository
    },
    task: {
      taskId: "task.runpod.operator",
      summary: "Update compute safely.",
      targetSymbols: ["compute"],
      candidatePaths: ["src/service.ts"]
    },
    authority: {
      readablePaths: ["src"],
      allowedChangePaths: ["src/service.ts"],
      forbiddenPaths: [".github", "secret"]
    },
    executionBudget: {
      schemaVersion: "bounded.execution-budget/v1",
      maxRuntimeMs: 5_000,
      maxAgentIterations: 5,
      maxToolCalls: 20,
      maxChangedFiles: 1,
      maxChangedLines: 20,
      maxRemaskRounds: 0,
      maxContextExpansionRounds: 0
    },
    outputDirectory,
    executor: {
      adapterId: "runpod-coding-executor",
      modelId: "fixture-model",
      endpointType: "serverless",
      structuredOutputMode: "json_schema",
      requestTimeoutMs: 5_000,
      maxOutputTokens: 500,
      maxInputBytes: 100_000,
      maxOutputBytes: 20_000
    },
    configuration: {
      adaptiveExpansion: { enabled: false, maxRetries: 0 },
      artifact: { enabled: true }
    }
  });
  const previousEndpoint = process.env.RUNPOD_ENDPOINT_ID;
  process.env.RUNPOD_ENDPOINT_ID = "endpoint_123";
  let operatorFactoryCalls = 0;
  let operatorProviderCalls = 0;
  const fakeRunpodClient = {
    async execute(request) {
      operatorProviderCalls += 1;
      const instruction = JSON.parse(request.instruction);
      const target = instruction.workspaceFiles.find((file) =>
        file.authority === "change_allowed"
      );
      return {
        output: modelOutput({
          path: target.path,
          expectedContentHash: target.contentHash,
          newContent: `${target.content.replace(/\s+$/, "")}\n// runpod operator update\n`,
          relatedPlanStepIds: [instruction.existingPlan.steps[0].stepId],
          relatedSymbolIds: target.relatedSymbols
        }),
        providerRequestId: "req_runpod_operator"
      };
    }
  };
  const runpodOperatorAdapter = new RunpodOperatorExecutionAdapter(
    credential,
    () => {
      operatorFactoryCalls += 1;
      return fakeRunpodClient;
    }
  );
  const workflow = new operator.DefaultBoundedOperatorWorkflow({
    executionAdapters: {
      "runpod-coding-executor": runpodOperatorAdapter
    }
  });
  const operatorOutput = join(temporary, "operator-output");
  const inspected = await workflow.inspect(operatorRequest(operatorOutput));
  assert.equal(inspected.status, "ready", JSON.stringify(inspected));
  assert.equal(operatorFactoryCalls, 0);
  assert.equal(operatorProviderCalls, 0);
  const unconfirmed = await workflow.execute(operatorRequest(operatorOutput));
  assert.equal(unconfirmed.status, "rejected");
  assert.ok(unconfirmed.diagnostics.some((item) =>
    item.code === "OPERATOR_PROVIDER_CONFIRMATION_REQUIRED"
  ));
  assert.equal(operatorProviderCalls, 0);
  const executed = await workflow.execute(
    operatorRequest(operatorOutput),
    undefined,
    { executeProvider: true }
  );
  assert.ok(["completed", "needs_human_review"].includes(executed.status), JSON.stringify(executed));
  assert.equal(operatorFactoryCalls, 1);
  assert.equal(operatorProviderCalls, 1);
  const state = await readFile(join(operatorOutput, "run-state.json"), "utf8");
  const savedRequest = await readFile(join(operatorOutput, "request.json"), "utf8");
  assert.equal(state.includes("runpod-fixture-credential"), false);
  assert.equal(savedRequest.includes("runpod-fixture-credential"), false);
  assert.equal(savedRequest.includes("api.runpod.ai"), false);
  assert.equal(
    execFileSync("git", ["status", "--porcelain"], {
      cwd: repository,
      encoding: "utf8"
    }).trim(),
    ""
  );
  const missingCredentialWorkflow = new operator.DefaultBoundedOperatorWorkflow({
    executionAdapters: {
      "runpod-coding-executor": new RunpodOperatorExecutionAdapter(
        noCredential,
        () => fakeRunpodClient
      )
    }
  });
  const missingCredentialInspect = await missingCredentialWorkflow.inspect(
    operatorRequest(join(temporary, "missing-credential"))
  );
  assert.equal(missingCredentialInspect.status, "rejected");
  assert.ok(missingCredentialInspect.diagnostics.some((item) =>
    item.code === "RUNPOD_CREDENTIAL_MISSING"
  ));
  assert.equal(operatorProviderCalls, 1);

  const cliConfigPath = join(temporary, "runpod-config.json");
  const cliConfig = operatorRequest(join(temporary, "unused"));
  delete cliConfig.repository.localPath;
  delete cliConfig.outputDirectory;
  await writeFile(cliConfigPath, JSON.stringify(cliConfig));
  const cli = join(process.cwd(), "dist", "apps", "cli", "src", "bounded-agent.js");
  const cliInspect = spawnSync(process.execPath, [
    cli, "inspect", "--config", cliConfigPath, "--repository", repository, "--json"
  ], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      RUNPOD_API_KEY: "runpod-fixture-credential",
      RUNPOD_ENDPOINT_ID: "endpoint_123"
    }
  });
  assert.equal(cliInspect.status, 0, cliInspect.stderr);
  assert.equal(JSON.parse(cliInspect.stdout).status, "ready");
  const cliOutput = join(temporary, "cli-output");
  const callLog = join(temporary, "runpod-call.log");
  const preload = join(process.cwd(), "scripts", "production-executor-fake-fetch.cjs");
  const cliRun = spawnSync(process.execPath, [
    cli, "run", "--config", cliConfigPath, "--repository", repository,
    "--output", cliOutput, "--execute-provider", "--json"
  ], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      RUNPOD_API_KEY: "runpod-fixture-credential",
      RUNPOD_ENDPOINT_ID: "endpoint_123",
      BOUNDED_FAKE_PROVIDER_CALL_LOG: callLog,
      NODE_OPTIONS: `--require=${preload}`
    }
  });
  assert.equal(cliRun.status, 0, `${cliRun.stdout}\n${cliRun.stderr}`);
  assert.ok(["completed", "needs_human_review"].includes(JSON.parse(cliRun.stdout).status));
  assert.equal((await readFile(callLog, "utf8")).trim().split("\n").length, 1);

  const liveOutput = join(temporary, "runpod-live-output");
  const liveScript = join(process.cwd(), "scripts", "runpod-executor-live.cjs");
  const liveRun = spawnSync(process.execPath, [
    liveScript,
    "--execute-provider",
    "--confirm-live",
    "--structured-output-mode",
    "json_schema",
    "--output",
    liveOutput
  ], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      RUNPOD_API_KEY: "runpod-fixture-credential",
      RUNPOD_ENDPOINT_ID: "endpoint_123",
      RUNPOD_MODEL: "fixture-model",
      NODE_OPTIONS: `--require=${preload}`
    }
  });
  assert.equal(liveRun.status, 0, `${liveRun.stdout}\n${liveRun.stderr}`);
  const liveResult = JSON.parse(liveRun.stdout);
  assert.equal(liveResult.status, "passed");
  assert.equal(liveResult.executor.providerType, "runpod");
  assert.equal(liveResult.executor.providerCallCount, 1);
  assert.equal(liveResult.executor.endpointMode, "serverless");
  assert.equal(liveResult.executor.structuredOutputMode, "json_schema");
  assert.equal(liveResult.mutation.changedFileCount, 1);
  assert.equal(liveResult.verification.passed, true);
  assert.equal(liveResult.artifact.valid, true);
  assert.equal(liveResult.budget.exceeded, false);
  assert.equal(liveResult.worktreeMutated, false);
  assert.equal(liveResult.githubMutationObserved, false);
  const liveReport = await readFile(
    join(liveOutput, "runpod-executor-live-result.json"),
    "utf8"
  );
  assert.equal(liveReport.includes("runpod-fixture-credential"), false);
  assert.equal(liveReport.includes("https://api.runpod.ai"), false);
  if (previousEndpoint === undefined) delete process.env.RUNPOD_ENDPOINT_ID;
  else process.env.RUNPOD_ENDPOINT_ID = previousEndpoint;

  console.log(JSON.stringify({
    ok: true,
    checks: [
      "configuration",
      "serverless-base-url",
      "custom-url-security",
      "chat-completions-mapping",
      "json-schema-mode",
      "json-object-mode",
      "single-completion",
      "response-extraction",
      "usage-validation",
      "failure-mapping",
      "abort",
      "canonical-executor-integration",
      "forbidden-mutation",
      "operator-inspect-no-network",
      "operator-confirmation",
      "operator-credential-preflight",
      "operator-e2e",
      "cli-intercepted-e2e",
      "runpod-live-intercepted-e2e",
      "worktree-immutable"
    ]
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
