#!/usr/bin/env node
"use strict";

const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { mkdir, mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");

const RESULT_VERSION = "bounded.production-executor-live-acceptance/v1";
const SAFE_PROVIDER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;

function argument(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function sha256(content) {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function deepFreeze(value) {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function git(repository, args) {
  return execFileSync("git", args, {
    cwd: repository,
    encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" }
  }).trim();
}

async function snapshot(repository) {
  return {
    status: git(repository, ["status", "--porcelain=v1", "--untracked-files=all"]),
    head: git(repository, ["rev-parse", "HEAD"]),
    branches: git(repository, ["branch", "--format=%(refname:short)"]),
    commitCount: git(repository, ["rev-list", "--count", "HEAD"]),
    serviceHash: sha256(await readFile(join(repository, "src", "service.ts"), "utf8")),
    testHash: sha256(await readFile(join(repository, "test", "service.test.ts"), "utf8"))
  };
}

async function verifySnapshot(repository, before) {
  const after = await snapshot(repository);
  return {
    unchanged: JSON.stringify(after) === JSON.stringify(before),
    after
  };
}

function baseResult(input = {}) {
  return {
    schemaVersion: RESULT_VERSION,
    status: input.status ?? "failed",
    repositoryId: input.repositoryId ?? "repository.production-live.fixture",
    commitSha: input.commitSha ?? "",
    executor: {
      adapterId: input.providerType === "runpod"
        ? "runpod-coding-executor"
        : "production-coding-executor",
      providerType: input.providerType ?? "openai",
      modelId: input.modelId ?? "",
      providerCallCount: input.providerCallCount ?? 0,
      ...(input.endpointMode ? { endpointMode: input.endpointMode } : {}),
      ...(input.structuredOutputMode
        ? { structuredOutputMode: input.structuredOutputMode }
        : {})
    },
    request: {
      requestHash: input.requestHash ?? "",
      instructionHash: input.instructionHash ?? "",
      workspaceManifestHash: input.workspaceManifestHash ?? ""
    },
    workspace: {
      selectedFileCount: input.selectedFileCount ?? 0
    },
    mutation: {
      produced: input.mutationSetHash !== undefined,
      changedFileCount: input.changedFileCount ?? 0,
      ...(input.mutationSetHash ? { mutationSetHash: input.mutationSetHash } : {})
    },
    verification: {
      passed: input.verificationPassed ?? false,
      diagnosticCodes: input.verificationCodes ?? []
    },
    artifact: {
      produced: input.artifactId !== undefined,
      ...(input.artifactId ? { artifactId: input.artifactId } : {}),
      valid: input.artifactValid ?? false
    },
    usage: {
      inputTokens: input.usage?.inputTokens ?? null,
      outputTokens: input.usage?.outputTokens ?? null,
      totalTokens: input.usage?.totalTokens ?? null,
      ...(input.usage?.providerRequestId
        ? { providerRequestId: input.usage.providerRequestId }
        : {})
    },
    budget: { exceeded: input.budgetExceeded ?? false },
    worktreeMutated: input.worktreeMutated ?? false,
    githubMutationObserved: input.githubMutationObserved ?? false,
    diagnostics: input.diagnostics ?? []
  };
}

function summary(result) {
  return [
    "# Production Executor Live Acceptance", "",
    `- Status: ${result.status}`,
    `- Repository snapshot: ${result.commitSha || "unavailable"}`,
    `- Executor: ${result.executor.adapterId}`,
    `- Model: ${result.executor.modelId || "unavailable"}`,
    `- Provider call count: ${result.executor.providerCallCount}`,
    `- Endpoint mode: ${result.executor.endpointMode ?? "not applicable"}`,
    `- Structured output mode: ${result.executor.structuredOutputMode ?? "not applicable"}`,
    `- Workspace file count: ${result.workspace.selectedFileCount}`,
    `- Mutation file count: ${result.mutation.changedFileCount}`,
    `- Verifier outcome: ${result.verification.passed ? "passed" : "not passed"}`,
    `- Artifact outcome: ${result.artifact.valid ? "valid" : "not produced or invalid"}`,
    `- Input tokens: ${result.usage.inputTokens ?? "not reported"}`,
    `- Output tokens: ${result.usage.outputTokens ?? "not reported"}`,
    `- Total tokens: ${result.usage.totalTokens ?? "not reported"}`,
    `- Budget exceeded: ${result.budget.exceeded}`,
    `- Diagnostics: ${result.diagnostics.map((item) => item.code).join(", ") || "none"}`,
    ""
  ].join("\n");
}

async function writeSafeOutputs(outputDirectory, result) {
  if (!outputDirectory) return;
  await mkdir(outputDirectory, { recursive: true });
  const prefix = result.executor.providerType === "runpod"
    ? "runpod-executor-live"
    : "production-executor-live";
  await writeFile(
    join(outputDirectory, `${prefix}-result.json`),
    `${JSON.stringify(result, null, 2)}\n`
  );
  await writeFile(
    join(outputDirectory, `${prefix}-summary.md`),
    summary(result)
  );
}

async function finish(result, outputDirectory) {
  const frozen = deepFreeze(structuredClone(result));
  await writeSafeOutputs(outputDirectory, frozen);
  process.stdout.write(`${JSON.stringify(frozen)}\n`);
  if (frozen.status === "failed") process.exitCode = 1;
  return frozen;
}

async function main() {
  const providerType = argument("--provider") === "runpod" ? "runpod" : "openai";
  const executeProvider = process.argv.includes("--execute-provider");
  const confirmLive = process.argv.includes("--confirm-live");
  const outputDirectory = argument("--output") ? resolve(argument("--output")) : undefined;
  const modelId = argument("--model") ??
    (providerType === "runpod" ? process.env.RUNPOD_MODEL : process.env.OPENAI_MODEL) ??
    "";
  const structuredOutputMode = providerType === "runpod"
    ? argument("--structured-output-mode") ?? process.env.RUNPOD_STRUCTURED_OUTPUT_MODE ?? ""
    : undefined;
  const endpointMode = providerType === "runpod"
    ? process.env.RUNPOD_BASE_URL
      ? "custom_openai_compatible"
      : process.env.RUNPOD_ENDPOINT_ID
        ? "serverless"
        : ""
    : undefined;
  const resultBase = (input) => baseResult({
    providerType,
    modelId,
    endpointMode,
    structuredOutputMode,
    ...input
  });
  if (!executeProvider || !confirmLive) {
    return finish(resultBase({
      status: "skipped",
      modelId,
      diagnostics: [{
        code: "LIVE_ACCEPTANCE_EXPLICIT_CONFIRMATION_REQUIRED",
        phase: "guard"
      }]
    }), outputDirectory);
  }
  const credentialPresent = providerType === "runpod"
    ? Boolean(process.env.RUNPOD_API_KEY)
    : Boolean(process.env.OPENAI_API_KEY);
  if (!credentialPresent) {
    return finish(resultBase({
      status: "skipped",
      diagnostics: [{
        code: providerType === "runpod"
          ? "RUNPOD_CREDENTIAL_MISSING"
          : "LIVE_ACCEPTANCE_CREDENTIAL_MISSING",
        phase: "guard"
      }]
    }), outputDirectory);
  }
  if (!modelId) {
    return finish(resultBase({
      status: "skipped",
      diagnostics: [{
        code: providerType === "runpod"
          ? "RUNPOD_MODEL_MISSING"
          : "LIVE_ACCEPTANCE_MODEL_MISSING",
        phase: "guard"
      }]
    }), outputDirectory);
  }
  if (
    providerType === "runpod" &&
    (
      !endpointMode ||
      !["json_schema", "json_object"].includes(structuredOutputMode) ||
      Boolean(process.env.RUNPOD_BASE_URL) === Boolean(process.env.RUNPOD_ENDPOINT_ID)
    )
  ) {
    return finish(resultBase({
      status: "skipped",
      diagnostics: [{
        code: !endpointMode
          ? "RUNPOD_ENDPOINT_MISSING"
          : "RUNPOD_REQUEST_REJECTED",
        phase: "guard"
      }]
    }), outputDirectory);
  }
  if (argument("--repository") !== undefined) {
    return finish(resultBase({
      status: "failed",
      diagnostics: [{
        code: "LIVE_ACCEPTANCE_REPOSITORY_NOT_ALLOWED",
        phase: "preflight"
      }]
    }), outputDirectory);
  }
  if (!outputDirectory) {
    return finish(resultBase({
      status: "failed",
      diagnostics: [{ code: "LIVE_ACCEPTANCE_PREFLIGHT_FAILED", phase: "preflight" }]
    }), undefined);
  }

  const temporary = await mkdtemp(join(tmpdir(), "production-live-acceptance-"));
  const repository = join(temporary, "allowlisted-fixture");
  let providerCallCount = 0;
  let before;
  let commitSha = "";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort("timeout"), 60_000);
  const abort = () => controller.abort("signal");
  process.once("SIGINT", abort);
  process.once("SIGTERM", abort);
  try {
    await mkdir(join(repository, "src"), { recursive: true });
    await mkdir(join(repository, "test"), { recursive: true });
    await writeFile(
      join(repository, "src", "service.ts"),
      [
        "export const unrelatedMarker = 'preserve-me';",
        "export function normalizeName(value: string): string {",
        "  return value;",
        "}",
        ""
      ].join("\n")
    );
    await writeFile(
      join(repository, "test", "service.test.ts"),
      [
        "import { normalizeName, unrelatedMarker } from '../src/service';",
        "void normalizeName('  Ada  ');",
        "void unrelatedMarker;",
        ""
      ].join("\n")
    );
    git(repository, ["init", "-q", "-b", "fixture"]);
    git(repository, ["config", "user.name", "Live Acceptance Fixture"]);
    git(repository, ["config", "user.email", "fixture@example.invalid"]);
    git(repository, ["add", "src/service.ts", "test/service.test.ts"]);
    git(repository, ["commit", "-qm", "allowlisted fixture snapshot"]);
    commitSha = git(repository, ["rev-parse", "HEAD"]);
    before = await snapshot(repository);
    if (before.status !== "") {
      throw Object.assign(new Error("fixture is not clean"), {
        acceptanceCode: "LIVE_ACCEPTANCE_PREFLIGHT_FAILED"
      });
    }

    const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
    const artifactInternal = await import(
      "../dist/packages/product-runtime/src/draft-pr-artifact.js"
    );
    const integrations = await import("../dist/packages/integrations/src/index.js");
    const resolver = new runtime.TypeScriptJavaScriptSymbolResolver();
    const workspaceBuilder = new runtime.ELiteWorkspaceBuilder();
    const repositoryIdentity = {
      repositoryId: "repository.production-live.fixture",
      commitSha,
      rootPath: repository
    };
    const executionBudget = {
      schemaVersion: "bounded.execution-budget/v1",
      maxRuntimeMs: 60_000,
      maxAgentIterations: 1,
      maxToolCalls: 1,
      maxChangedFiles: 1,
      maxChangedLines: 20,
      maxRemaskRounds: 0,
      maxContextExpansionRounds: 0,
      maxAdditionalContextTokens: 0
    };
    const workspaceConstructionBudget = {
      ...executionBudget,
      maxToolCalls: 10
    };
    const symbolResolution = await resolver.resolveSymbol(repositoryIdentity, {
      name: "normalizeName",
      candidatePaths: ["src/service.ts"],
      readablePaths: ["src", "test"],
      forbiddenPaths: ["secret", ".github"]
    });
    if (symbolResolution.status !== "resolved") {
      throw Object.assign(new Error("target symbol did not resolve"), {
        acceptanceCode: "LIVE_ACCEPTANCE_PREFLIGHT_FAILED"
      });
    }
    const workspaceBuild = await workspaceBuilder.build({
      repository: repositoryIdentity,
      taskContract: {
        taskId: "task.production-live.normalize-name",
        objectiveHash: runtime.hashCanonicalJson({
          objective: "Update normalizeName so it trims whitespace before returning the value."
        }),
        allowedChangeFiles: ["src/service.ts"],
        forbiddenFiles: ["secret", ".github"]
      },
      symbolQuery: symbolResolution.query,
      resolver,
      authority: {
        readablePaths: ["src", "test"],
        forbiddenPaths: ["secret", ".github"]
      },
      executionBudget: workspaceConstructionBudget,
      workspaceBudget: { maxFiles: 2, maxSymbols: 4, maxEvidenceEdges: 8 }
    });
    const manifest = workspaceBuild.manifest;
    if (
      workspaceBuild.status !== "built" ||
      manifest === null ||
      manifest.selectedFiles.some((file) =>
        !["src/service.ts", "test/service.test.ts"].includes(file)
      ) ||
      !manifest.selectedFiles.includes("src/service.ts") ||
      !manifest.selectedFiles.includes("test/service.test.ts")
    ) {
      throw Object.assign(new Error("bounded fixture workspace was not produced"), {
        acceptanceCode: "LIVE_ACCEPTANCE_PREFLIGHT_FAILED"
      });
    }
    const files = await Promise.all(manifest.selectedFiles.map(async (file) => {
      const content = await readFile(join(repository, ...file.split("/")), "utf8");
      return {
        path: file,
        content,
        contentHash: sha256(content),
        language: "typescript",
        authority: file === "src/service.ts" ? "change_allowed" : "read_only",
        relatedSymbols: manifest.selectedSymbols
          .filter((symbol) => symbol.filePath === file)
          .map((symbol) => symbol.symbolId)
          .sort()
      };
    }));
    const planCore = {
      planId: "plan.production-live.normalize-name",
      steps: [{
        stepId: "step-1",
        description: "Update normalizeName so it trims whitespace before returning the value.",
        targetPaths: ["src/service.ts"],
        requiredSymbolIds: [manifest.targetSymbol.symbolId]
      }]
    };
    const authority = {
      readablePaths: ["src", "test"],
      allowedChangePaths: ["src/service.ts"],
      forbiddenPaths: [".github", "secret"]
    };
    const executorRequest = {
      schemaVersion: integrations.CODING_EXECUTOR_REQUEST_VERSION,
      executionId: "execution.production-live.normalize-name",
      repository: {
        repositoryId: repositoryIdentity.repositoryId,
        commitSha
      },
      task: {
        taskId: "task.production-live.normalize-name",
        summary: "Update normalizeName so it trims whitespace before returning the value."
      },
      plan: { ...planCore, planHash: runtime.hashCanonicalJson(planCore) },
      workspace: {
        manifestHash: manifest.manifestHash,
        files,
        selectedSymbols: manifest.selectedSymbols.map((symbol) => symbol.symbolId).sort(),
        selectedTests: [...manifest.selectedTests],
        evidenceReceiptIds: manifest.evidenceReceipts.map((receipt) => receipt.receiptId).sort(),
        expansionRound: 0
      },
      authority: {
        ...authority,
        authorityHash: runtime.hashCanonicalJson(authority)
      },
      budget: {
        maxToolCalls: 1,
        maxInputBytes: 40_000,
        maxOutputBytes: 12_000,
        maxChangedFiles: 1,
        maxChangedLines: 20,
        remainingRuntimeMs: 60_000,
        inputTokenLimit: 4_000,
        outputTokenLimit: 800
      },
      abortSignal: controller.signal
    };
    const credentials = providerType === "runpod"
      ? new integrations.RunpodEnvironmentCredentialProvider()
      : new integrations.EnvironmentExecutorCredentialProvider();
    const concreteClient = providerType === "runpod"
      ? new integrations.RunpodOpenAICompatibleModelClient({
          schemaVersion: integrations.RUNPOD_MODEL_CLIENT_VERSION,
          modelId,
          endpoint: endpointMode === "serverless"
            ? {
                type: "serverless",
                endpointId: process.env.RUNPOD_ENDPOINT_ID
              }
            : {
                type: "custom_openai_compatible",
                baseUrl: process.env.RUNPOD_BASE_URL
              },
          structuredOutputMode,
          requestTimeoutMs: 60_000,
          temperature: 0,
          maxOutputTokens: 800
        }, credentials)
      : new integrations.OpenAIResponsesProductionModelClient(credentials);
    const countedClient = {
      async execute(request, options) {
        providerCallCount += 1;
        if (providerCallCount > 1) {
          throw Object.assign(new Error("provider call invariant exceeded"), {
            code: "LIVE_ACCEPTANCE_PROVIDER_FAILED"
          });
        }
        return concreteClient.execute(request, options);
      }
    };
    const adapter = new integrations.ProductionCodingExecutorAdapter({
      adapterId: providerType === "runpod"
        ? "runpod-coding-executor"
        : "production-coding-executor",
      modelId,
      transportRetries: 0
    }, countedClient, credentials);
    const preflight = await adapter.preflight(executorRequest);
    if (preflight.status !== "ready") {
      throw Object.assign(new Error("executor preflight rejected"), {
        acceptanceCode: "LIVE_ACCEPTANCE_PREFLIGHT_FAILED",
        executorDiagnostics: preflight.diagnostics
      });
    }
    const executorResult = await adapter.execute(executorRequest);
    if (executorResult.status !== "completed" || !executorResult.mutationSet) {
      const executorCode = executorResult.diagnostics[0]?.code ?? "EXECUTOR_OUTPUT_INVALID";
      const responseFailure = executorCode.includes("OUTPUT") ||
        executorCode.includes("RESPONSE");
      throw Object.assign(new Error("production executor rejected"), {
        acceptanceCode: controller.signal.aborted || executorCode === "EXECUTOR_ABORTED"
            ? "LIVE_ACCEPTANCE_ABORTED"
            : responseFailure
              ? "LIVE_ACCEPTANCE_RESPONSE_INVALID"
              : "LIVE_ACCEPTANCE_PROVIDER_FAILED",
        executorDiagnostics: executorResult.diagnostics,
        executorResult
      });
    }
    if (providerCallCount !== 1) {
      throw Object.assign(new Error("provider call count was not one"), {
        acceptanceCode: "LIVE_ACCEPTANCE_PROVIDER_FAILED"
      });
    }
    const mutation = executorResult.mutationSet.mutations[0];
    const semanticCodes = [];
    if (
      executorResult.mutationSet.mutations.length !== 1 ||
      mutation.path !== "src/service.ts" ||
      mutation.operation !== "replace" ||
      typeof mutation.newContent !== "string"
    ) semanticCodes.push("LIVE_SEMANTIC_MUTATION_SHAPE_INVALID");
    if (!/function\s+normalizeName\s*\(/.test(mutation.newContent ?? "")) {
      semanticCodes.push("LIVE_SEMANTIC_TARGET_REMOVED");
    }
    if (!/return\s+(?:value|value\.trim\(\))\.trim\(\)\s*;/.test(mutation.newContent ?? "") &&
      !/return\s+value\.trim\(\)\s*;/.test(mutation.newContent ?? "")) {
      semanticCodes.push("LIVE_SEMANTIC_TRIM_MISSING");
    }
    if (!(mutation.newContent ?? "").includes("unrelatedMarker")) {
      semanticCodes.push("LIVE_SEMANTIC_UNRELATED_EXPORT_REMOVED");
    }
    if (semanticCodes.length > 0) {
      throw Object.assign(new Error("semantic verifier rejected mutation"), {
        acceptanceCode: "LIVE_ACCEPTANCE_VERIFIER_FAILED",
        semanticCodes,
        executorResult
      });
    }
    const usage = executorResult.usage;
    const usageInvalid =
      [usage.inputTokens, usage.outputTokens, usage.totalTokens].some((value) =>
        value !== null && (!Number.isSafeInteger(value) || value < 0)
      ) ||
      (usage.totalTokens !== null &&
        usage.inputTokens !== null &&
        usage.outputTokens !== null &&
        usage.totalTokens !== usage.inputTokens + usage.outputTokens) ||
      (usage.providerRequestId !== undefined &&
        !SAFE_PROVIDER_ID.test(usage.providerRequestId));
    const changedLines = (mutation.newContent ?? "").split(/\r?\n/).length +
      files.find((file) => file.path === mutation.path).content.split(/\r?\n/).length;
    if (changedLines > executionBudget.maxChangedLines) {
      throw Object.assign(new Error("mutation budget exceeded"), {
        acceptanceCode: "LIVE_ACCEPTANCE_BUDGET_EXCEEDED",
        executorResult
      });
    }
    const budgetSnapshot = {
      limit: executionBudget,
      consumed: {
        runtimeMs: 0,
        iterations: 1,
        toolCalls: 1,
        changedFiles: 1,
        changedLines,
        remaskRounds: 0,
        contextExpansionRounds: 0,
        additionalContextTokens: 0
      },
      remaining: {
        runtimeMs: executionBudget.maxRuntimeMs,
        iterations: 0,
        toolCalls: 0,
        changedFiles: 0,
        changedLines: executionBudget.maxChangedLines - changedLines,
        remaskRounds: 0,
        contextExpansionRounds: 0,
        additionalContextTokens: 0
      },
      exceeded: false
    };
    const serviceReceipt = manifest.evidenceReceipts.find((receipt) =>
      receipt.filePath === "src/service.ts"
    );
    const artifactSource = {
      repository: {
        repositoryId: repositoryIdentity.repositoryId,
        commitSha
      },
      run: {
        runId: "run.production-live.normalize-name",
        traceId: "trace.production-live.normalize-name",
        terminalOutcome: "verified_draft_ready",
        aborted: false
      },
      task: {
        summary: executorRequest.task.summary,
        primaryTarget: "normalizeName",
        primaryFile: "src/service.ts"
      },
      changedFiles: [{
        path: mutation.path,
        changeType: "modified",
        addedLines: changedLines,
        removedLines: 0,
        contentBeforeHash: mutation.expectedContentHash,
        contentAfterHash: mutation.newContentHash,
        relatedSymbols: ["normalizeName"],
        evidenceReceiptIds: serviceReceipt ? [serviceReceipt.receiptId] : []
      }],
      authority: {
        allowedChangePaths: authority.allowedChangePaths,
        forbiddenPaths: authority.forbiddenPaths
      },
      workspace: {
        initialManifestHash: manifest.manifestHash,
        finalManifestHash: manifest.manifestHash,
        selectedFiles: manifest.selectedFiles,
        selectedSymbols: manifest.selectedSymbols.map((symbol) => symbol.name),
        selectedTests: manifest.selectedTests,
        evidenceReceiptIds: manifest.evidenceReceipts.map((receipt) => receipt.receiptId),
        initialFileCount: manifest.selectedFiles.length,
        finalFileCount: manifest.selectedFiles.length,
        expansionAttempted: false,
        expansionCompleted: false,
        expansionRounds: 0,
        addedFiles: [],
        addedSymbols: [],
        workspaceCompressionRatio: manifest.workspaceCompressionRatio
      },
      verification: {
        finalStatus: "passed",
        verifierId: "production-live-semantic-verifier/v1",
        findings: [],
        finalPassRequired: true,
        finalPassObserved: true,
        retryCount: 0
      },
      governance: {
        outcome: "approved",
        authorityCompliant: true,
        policyCodes: ["production_live_acceptance_passed"],
        humanReviewReasons: [],
        artifactAllowed: true,
        producedAfterFinalVerifier: true
      },
      executionBudget: budgetSnapshot,
      allowEmptyChanges: false
    };
    const builder = new runtime.DeterministicDraftPrArtifactBuilder();
    const artifact = builder.build({
      ...artifactSource,
      provenance: artifactInternal.deriveDraftPrArtifactProvenance(artifactSource)
    });
    const artifactValidation = new runtime.DeterministicDraftPrArtifactValidator()
      .validate(artifact);
    if (!artifactValidation.valid) {
      throw Object.assign(new Error("artifact validation failed"), {
        acceptanceCode: "LIVE_ACCEPTANCE_ARTIFACT_INVALID",
        executorResult
      });
    }
    const worktree = await verifySnapshot(repository, before);
    if (!worktree.unchanged) {
      throw Object.assign(new Error("fixture worktree mutated"), {
        acceptanceCode: "LIVE_ACCEPTANCE_WORKTREE_MUTATED",
        executorResult
      });
    }
    return finish(resultBase({
      status: "passed",
      commitSha,
      providerCallCount,
      requestHash: executorResult.request.requestHash,
      instructionHash: executorResult.request.instructionHash,
      workspaceManifestHash: manifest.manifestHash,
      selectedFileCount: manifest.selectedFiles.length,
      mutationSetHash: executorResult.mutationSet.mutationSetHash,
      changedFileCount: executorResult.mutationSet.mutations.length,
      verificationPassed: true,
      verificationCodes: [],
      artifactId: artifact.artifactId,
      artifactValid: true,
      usage,
      budgetExceeded: false,
      diagnostics: usageInvalid
        ? [{ code: "LIVE_ACCEPTANCE_USAGE_INVALID", phase: "usage" }]
        : []
    }), outputDirectory);
  } catch (error) {
    const executorResult = error?.executorResult;
    const executorDiagnostics = error?.executorDiagnostics ?? executorResult?.diagnostics ?? [];
    const semanticCodes = error?.semanticCodes ?? [];
    const code = error?.acceptanceCode ??
      (controller.signal.aborted
        ? "LIVE_ACCEPTANCE_ABORTED"
        : "LIVE_ACCEPTANCE_PROVIDER_FAILED");
    if (before) {
      const worktree = await verifySnapshot(repository, before);
      if (!worktree.unchanged) {
        return finish(resultBase({
          status: "failed",
          commitSha,
          providerCallCount,
          diagnostics: [{
            code: "LIVE_ACCEPTANCE_WORKTREE_MUTATED",
            phase: "worktree"
          }]
        }), outputDirectory);
      }
    }
    return finish(resultBase({
      status: "failed",
      commitSha,
      providerCallCount,
      requestHash: executorResult?.request?.requestHash,
      instructionHash: executorResult?.request?.instructionHash,
      workspaceManifestHash: executorResult?.request?.workspaceManifestHash,
      changedFileCount: 0,
      usage: executorResult?.usage,
      diagnostics: [
        { code, phase: code.includes("VERIFIER") ? "verification" : "execution" },
        ...semanticCodes.map((semanticCode) => ({
          code: semanticCode,
          phase: "verification"
        })),
        ...executorDiagnostics.map((item) => ({
          code: item.code,
          phase: item.phase
        }))
      ]
    }), outputDirectory);
  } finally {
    clearTimeout(timeout);
    process.removeListener("SIGINT", abort);
    process.removeListener("SIGTERM", abort);
    await rm(temporary, { recursive: true, force: true });
  }
}

module.exports = {
  RESULT_VERSION,
  baseResult,
  deepFreeze,
  main,
  verifySnapshot
};

if (require.main === module) {
  main().catch(async () => {
    const result = deepFreeze(baseResult({
      status: "failed",
      diagnostics: [{ code: "LIVE_ACCEPTANCE_PROVIDER_FAILED", phase: "internal" }]
    }));
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = 1;
  });
}
