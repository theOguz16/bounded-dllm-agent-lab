import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import {
  CODING_EXECUTOR_REQUEST_VERSION,
  ProductionCodingExecutorAdapter,
  createCanonicalMutationSet,
  type CodingExecutorAdapter,
  type CodingExecutorRequest,
  type ProductionModelClient,
  type ProductionModelRequest
} from "../../../packages/integrations/src/index.js";
import type { OperatorExecutionAdapter } from "../../../packages/operator-workflow/src/index.js";
import {
  createAcceptanceCriteriaContract,
  createPreventiveMinimalityPolicy,
  createVerifierExpansionFinding,
  DeterministicDraftPrArtifactBuilder,
  hashCanonicalJson,
  InMemoryRuntimeEventBus,
  InMemoryRuntimeEventCollector,
  runBoundedTask,
  TypeScriptJavaScriptSymbolResolver,
  verifyPatchDraftMutationV2
} from "../../../packages/product-runtime/src/canonical-runtime.js";

function contentHash(content: string): string {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function pathMatchesScope(filePath: string, scope: string): boolean {
  return filePath === scope || filePath.startsWith(`${scope.replace(/\/+$/, "")}/`);
}

class FixtureProductionModelClient implements ProductionModelClient {
  async execute(request: ProductionModelRequest) {
    const instruction = JSON.parse(request.instruction) as {
      existingPlan: { steps: Array<{ stepId: string }> };
      workspaceFiles: Array<{
        path: string;
        content: string;
        contentHash: string;
        authority: string;
        relatedSymbols: string[];
      }>;
    };
    const target = instruction.workspaceFiles.find((file) => file.authority === "change_allowed");
    if (!target) throw new Error("fixture has no change-allowed target");
    return {
      output: {
        schemaVersion: "bounded.executor-model-output/v1",
        summary: "Apply deterministic fixture update.",
        mutations: [{
          path: target.path,
          operation: "replace",
          expectedContentHash: target.contentHash,
          newContent: `${target.content.replace(/\s+$/, "")}\n// bounded fixture update\n`,
          relatedPlanStepIds: [instruction.existingPlan.steps[0]!.stepId],
          relatedSymbolIds: target.relatedSymbols
        }],
        assumptions: [],
        unresolvedQuestions: []
      },
      providerRequestId: request.requestKey
    };
  }
}

export class FixtureCodingExecutorAdapter implements CodingExecutorAdapter {
  private readonly delegate = new ProductionCodingExecutorAdapter(
    {
      adapterId: "fixture-coding-executor",
      modelId: "fixture-structured-output",
      transportRetries: 0
    },
    new FixtureProductionModelClient(),
    { getCredential: async () => "fixture-credential" }
  );

  preflight(request: CodingExecutorRequest) {
    return this.delegate.preflight(request);
  }

  execute(request: CodingExecutorRequest) {
    return this.delegate.execute(request);
  }
}

async function findExpansionCandidate(root: string, selected: readonly string[]): Promise<string | null> {
  const visit = async (relative: string): Promise<string | null> => {
    const entries = await readdir(path.join(root, ...relative.split("/").filter(Boolean)), {
      withFileTypes: true
    });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const candidate = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        const nested = await visit(candidate);
        if (nested) return nested;
      } else if (
        entry.isFile() &&
        /\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name) &&
        !selected.includes(candidate)
      ) {
        return candidate;
      }
    }
    return null;
  };
  return visit("");
}

export class FixtureOperatorExecutionAdapter implements OperatorExecutionAdapter {
  constructor(
    private readonly codingExecutor: CodingExecutorAdapter = new FixtureCodingExecutorAdapter(),
    private readonly proposedPatchForMutation: (input: {
      path: string;
      beforeContent: string;
      afterContent: string;
    }) => string = (input) => input.afterContent,
    private readonly reservedOutputTokens?: number,
    private readonly hardTotalBudgetTokens?: number
  ) {}

  async execute(input: Parameters<OperatorExecutionAdapter["execute"]>[0]) {
    const { request, workspaceManifest } = input;
    const primaryFile = request.authority.allowedChangePaths[0];
    const objectiveHash = hashCanonicalJson({ summary: request.task.summary });
    const authorityHash = hashCanonicalJson({
      readablePaths: request.authority.readablePaths,
      allowedChangePaths: request.authority.allowedChangePaths,
      forbiddenPaths: request.authority.forbiddenPaths
    });
    const policyHash = hashCanonicalJson({ policy: "operator-fixture" });
    const acceptanceCriteriaContract = createAcceptanceCriteriaContract({
      taskId: request.task.taskId,
      objectiveHash,
      criteria: [{
        id: "operator_fixture_contract",
        description: "The bounded fixture mutation remains within declared authority.",
        required: true,
        evidence: { kind: "test", commandId: "operator.fixture" }
      }]
    });
    const minimalityPolicy = createPreventiveMinimalityPolicy({
      policyVersion: "1",
      policyId: "operator.fixture",
      preferExistingCode: true,
      preferStandardLibrary: true,
      preferNativePlatform: true,
      preferInstalledDependencies: true,
      newDependencyRequiresJustification: true,
      newDependencyRequiresAlternatives: true,
      newAbstractionRequiresJustification: true,
      newAbstractionMinReuseSites: 2,
      unrequestedDependencyBehavior: "human_review",
      unrequestedAbstractionBehavior: "human_review",
      unrequestedRefactorBehavior: "replan",
      highRiskBehavior: "disabled",
      maxPlannedFiles: request.executionBudget.maxChangedFiles,
      maxNewDependencies: 0,
      maxNewAbstractions: 0
    });
    const initialEvidence = await Promise.all(workspaceManifest.selectedFiles.map(async (file) => {
      const content = await readFile(path.join(request.repository.localPath, ...file.split("/")), "utf8");
      return {
        path: file,
        source: "operator_workspace",
        content,
        contentHash: contentHash(content),
        byteLength: Buffer.byteLength(content),
        estimatedTokens: Math.ceil(content.length / 4),
        matchedSymbols: workspaceManifest.selectedSymbols
          .filter((symbol) => symbol.filePath === file)
          .map((symbol) => symbol.name)
      };
    }));
    const proposalCore = {
      proposalVersion: "1",
      taskId: request.task.taskId,
      objectiveHash,
      acceptanceContractHash: acceptanceCriteriaContract.contractHash,
      authorityHash,
      policyHash,
      seedFiles: [primaryFile],
      seedRationales: [{
        path: primaryFile,
        reasonHash: hashCanonicalJson({ reason: "Declared operator target." })
      }],
      requiredSymbols: [request.task.targetSymbols[0]],
      requiredTestFiles: workspaceManifest.selectedTests.slice(0, 1),
      maxExpansionAttempts: 1 as const
    };
    const codingPlan = {
      planId: `plan:${request.task.taskId}`,
      steps: [{
        stepId: "step-1",
        description: "Apply the requested bounded source update.",
        targetPaths: [primaryFile],
        requiredSymbolIds: [workspaceManifest.targetSymbol.symbolId]
      }]
    };
    const codingPlanHash = hashCanonicalJson(codingPlan);
    const eventBus = new InMemoryRuntimeEventBus();
    const collector = new InMemoryRuntimeEventCollector(eventBus);
    let activeManifest = workspaceManifest;
    let codingAttempt = 0;
    let latestExecutorResult:
      | Awaited<ReturnType<CodingExecutorAdapter["execute"]>>
      | undefined;
    let latestExecutorMutationSet: Awaited<ReturnType<CodingExecutorAdapter["execute"]>>["mutationSet"];
    const changeDetails: Record<string, {
      changeType: "added" | "modified" | "deleted";
      addedLines: number;
      removedLines: number;
      contentBeforeHash?: string;
      contentAfterHash?: string;
    }> = {};
    let verifierExecutor;
    let adaptiveExpansion;
    if (request.configuration?.adaptiveExpansion?.enabled) {
      const candidate = await findExpansionCandidate(
        request.repository.localPath,
        workspaceManifest.selectedFiles
      );
      if (candidate === null) throw new Error("OPERATOR_WORKSPACE_BUILD_FAILED");
      const finding = createVerifierExpansionFinding({
        findingId: hashCanonicalJson({ candidate, manifest: workspaceManifest.manifestHash }),
        repositoryId: request.repository.repositoryId,
        commitSha: request.repository.expectedCommitSha,
        currentManifestHash: workspaceManifest.manifestHash,
        verifierFindingCode: "MISSING_DECLARATION",
        missingIdentifier: path.basename(candidate).replace(/\.[^.]+$/, ""),
        findingEvidence: { source: "operator-fixture" },
        parentSymbolId: workspaceManifest.targetSymbol.symbolId,
        candidatePaths: [candidate]
      });
      let verifierCalls = 0;
      verifierExecutor = async (verificationInput: Parameters<typeof verifyPatchDraftMutationV2>[0]) => {
        verifierCalls += 1;
        const canonical = await verifyPatchDraftMutationV2(verificationInput);
        if (verifierCalls > 1) return canonical;
        return {
          ...canonical,
          ok: false,
          decision: "needs_review" as const,
          issues: [{
            ruleId: "DV2_PATH_MISSING" as const,
            severity: "review" as const,
            disposition: "needs_review" as const,
            message: "One direct fixture context file is required."
          }],
          expansionFindings: [finding]
        };
      };
      adaptiveExpansion = {
        maxRetries: request.configuration.adaptiveExpansion.maxRetries,
        workspaceManifest,
        repository: {
          repositoryId: request.repository.repositoryId,
          commitSha: request.repository.expectedCommitSha,
          rootPath: request.repository.localPath
        },
        resolver: new TypeScriptJavaScriptSymbolResolver(),
        authority: {
          readablePaths: request.authority.readablePaths,
          forbiddenPaths: request.authority.forbiddenPaths
        },
        expansionBudget: {
          maxExpansionRounds: 1,
          maxAddedFiles: 1,
          maxAddedSymbols: 1
        },
        coordinator: {
          async expand(expansionRequest: any) {
            const expansionId = hashCanonicalJson({
              previousManifestHash: expansionRequest.workspaceManifest.manifestHash,
              candidate
            });
            await expansionRequest.eventEmitter?.emit("workspace.expansion_started", {
              expansionId,
              trigger: finding.findingId,
              addedFiles: [],
              addedSymbols: [],
              durationMs: 0,
              budget: expansionRequest.expansionBudget,
              workspaceRevision: expansionRequest.workspaceRevision,
              manifestHash: expansionRequest.workspaceManifest.manifestHash
            });
            const receiptCore = {
              filePath: candidate,
              reasonCode: "DECLARATION" as const,
              parentSelection: workspaceManifest.targetSymbol.symbolId,
              selectionDepth: 1 as const,
              symbolIds: [] as string[]
            };
            const receiptHash = hashCanonicalJson(receiptCore);
            const expansionReceiptCore = {
              expansionId,
              addedFile: candidate,
              addedSymbolIds: [] as string[],
              expandedBecause: "MISSING_DECLARATION" as const,
              parentReceipt: workspaceManifest.evidenceReceipts[0].receiptId,
              depth: 1 as const,
              triggerFinding: finding.findingId
            };
            const expansionReceiptHash = hashCanonicalJson(expansionReceiptCore);
            const expanded = {
              ...workspaceManifest,
              selectedFiles: [...workspaceManifest.selectedFiles, candidate].sort(),
              evidenceReceipts: [...workspaceManifest.evidenceReceipts, {
                receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash }),
                ...receiptCore,
                receiptHash
              }].sort((left, right) => left.filePath.localeCompare(right.filePath)),
              previousManifestHash: workspaceManifest.manifestHash,
              expansionId,
              expansionRound: 1,
              expansionReceipts: [{
                receiptId: hashCanonicalJson({ type: "workspace-expansion", expansionReceiptHash }),
                ...expansionReceiptCore,
                receiptHash: expansionReceiptHash
              }],
              workspaceCompressionRatio: Number(
                ((workspaceManifest.selectedFiles.length + 1) /
                  workspaceManifest.repositorySourceFileCount).toFixed(6)
              ),
              manifestHash: hashCanonicalJson({
                previousManifestHash: workspaceManifest.manifestHash,
                expansionId,
                candidate
              })
            };
            activeManifest = expanded;
            const committed = await expansionRequest.commitManifest?.(expanded);
            await expansionRequest.eventEmitter?.emit("workspace.expansion_completed", {
              expansionId,
              trigger: finding.findingId,
              addedFiles: [candidate],
              addedSymbols: [],
              durationMs: 0,
              budget: expansionRequest.expansionBudget,
              workspaceRevision: committed?.workspaceRevision ?? expansionRequest.workspaceRevision,
              manifestHash: expanded.manifestHash
            }, { workspaceRevision: committed?.workspaceRevision });
            return {
              status: "expanded" as const,
              manifest: expanded,
              previousManifestHash: workspaceManifest.manifestHash,
              expansionId,
              receipts: expanded.expansionReceipts,
              diagnostics: [],
              benchmark: {
                expansionRounds: 1,
                addedFiles: [candidate],
                addedSymbols: [],
                initialCompression: workspaceManifest.workspaceCompressionRatio,
                finalCompression: expanded.workspaceCompressionRatio,
                expansionReasons: ["MISSING_DECLARATION" as const]
              }
            };
          }
        }
      };
    }
    const runResult = await runBoundedTask({
      repositoryPath: request.repository.localPath,
      taskId: request.task.taskId,
      objectiveHash,
      acceptanceCriteriaContract,
      authorityHash,
      policyHash,
      proposalLimits: {
        maxSeedFiles: 1,
        maxRequiredSymbols: 1,
        maxRequiredTests: 1,
        maxExpansionAttempts: proposalCore.maxExpansionAttempts
      },
      minimalityPolicy,
      allowedChangeFiles: request.authority.allowedChangePaths,
      forbiddenFiles: request.authority.forbiddenPaths,
      taskContext: { task: request.task.summary },
      initialEvidence,
      authorityPresent: true,
      policyPresent: true,
      hardTotalBudgetTokens: this.hardTotalBudgetTokens ??
        Math.max(1000, request.executionBudget.maxToolCalls * 400),
      reservedOutputTokens: this.reservedOutputTokens,
      plannerMinimalityProvider: async () => ({
        proposal: { ...proposalCore, proposalHash: hashCanonicalJson(proposalCore) },
        minimalityPlan: {
          planVersion: "1",
          riskClass: "low",
          taskExplicitlyRequestsRefactor: false,
          plannedFiles: [{
            path: primaryFile,
            changeKind: "bugfix",
            requested: true,
            justification: null
          }],
          newDependencies: [],
          newAbstractions: []
        }
      }),
      contextRequestProvider: async () => ({
        requestedFiles: [],
        requiredSymbols: [],
        reason: "No additional context required."
      }),
      coderProvider: async (coderContext) => {
        codingAttempt += 1;
        const selectedFiles = await Promise.all(activeManifest.selectedFiles.map(async (file) => {
          const content = await readFile(
            path.join(request.repository.localPath, ...file.split("/")),
            "utf8"
          );
          const forbidden = request.authority.forbiddenPaths.some((scope) =>
            pathMatchesScope(file, scope)
          );
          const changeAllowed = !forbidden && request.authority.allowedChangePaths.some((scope) =>
            pathMatchesScope(file, scope)
          );
          return {
            path: file,
            content,
            contentHash: contentHash(content),
            authority: changeAllowed ? "change_allowed" as const : "read_only" as const,
            relatedSymbols: activeManifest.selectedSymbols
              .filter((symbol) => symbol.filePath === file)
              .map((symbol) => symbol.symbolId)
              .sort()
          };
        }));
        const executorRequest: CodingExecutorRequest = {
          schemaVersion: CODING_EXECUTOR_REQUEST_VERSION,
          executionId: `executor:${request.task.taskId}:${codingAttempt}`,
          repository: {
            repositoryId: request.repository.repositoryId,
            commitSha: request.repository.expectedCommitSha
          },
          task: {
            taskId: request.task.taskId,
            summary: request.task.summary
          },
          plan: {
            ...codingPlan,
            planHash: codingPlanHash
          },
          workspace: {
            manifestHash: activeManifest.manifestHash,
            expansionRound: "expansionRound" in activeManifest
              ? Number(activeManifest.expansionRound)
              : 0,
            files: selectedFiles.sort((left, right) => left.path.localeCompare(right.path)),
            selectedSymbols: activeManifest.selectedSymbols
              .map((symbol) => symbol.symbolId)
              .sort(),
            selectedTests: [...activeManifest.selectedTests].sort(),
            evidenceReceiptIds: activeManifest.evidenceReceipts
              .map((receipt) => receipt.receiptId)
              .sort()
          },
          authority: {
            readablePaths: [...request.authority.readablePaths],
            allowedChangePaths: [...request.authority.allowedChangePaths],
            forbiddenPaths: [...request.authority.forbiddenPaths],
            authorityHash
          },
          budget: {
            maxToolCalls: Math.min(1, request.executionBudget.maxToolCalls),
            maxChangedFiles: request.executionBudget.maxChangedFiles,
            maxChangedLines: request.executionBudget.maxChangedLines,
            maxInputBytes: request.executor?.maxInputBytes ?? 1_000_000,
            maxOutputBytes: request.executor?.maxOutputBytes ?? 1_000_000,
            remainingRuntimeMs: request.executionBudget.maxRuntimeMs,
            inputTokenLimit: coderContext.budget.remainingTokens,
            outputTokenLimit: coderContext.budget.reservedOutputTokens
          },
          abortSignal: input.abortSignal
        };
        const executorResult = await this.codingExecutor.execute(executorRequest);
        latestExecutorResult = executorResult;
        if (executorResult.status !== "completed" || !executorResult.mutationSet) {
          const diagnostic = executorResult.diagnostics.find((item) => item.severity === "error");
          throw Object.assign(
            new Error(diagnostic?.message ?? "Coding executor failed."),
            { code: diagnostic?.code ?? "EXECUTOR_PROVIDER_INTERNAL_ERROR", executorResult }
          );
        }
        latestExecutorMutationSet = executorResult.mutationSet;
        for (const mutation of executorResult.mutationSet.mutations) {
          const source = selectedFiles.find((file) => file.path === mutation.path);
          const beforeContent = source?.content ?? "";
          const afterContent = mutation.operation === "delete" ? "" : mutation.newContent ?? "";
          changeDetails[mutation.path] = {
            changeType: mutation.operation === "create"
              ? "added"
              : mutation.operation === "delete"
                ? "deleted"
                : "modified",
            addedLines: mutation.operation === "delete"
              ? 0
              : Math.max(0, afterContent.split(/\r?\n/).length - beforeContent.split(/\r?\n/).length),
            removedLines: mutation.operation === "create"
              ? 0
              : Math.max(0, beforeContent.split(/\r?\n/).length - afterContent.split(/\r?\n/).length),
            ...(mutation.operation === "create"
              ? {}
              : { contentBeforeHash: source?.contentHash ?? mutation.expectedContentHash! }),
            ...(mutation.operation === "delete"
              ? {}
              : { contentAfterHash: mutation.newContentHash! })
          };
        }
        return {
          role: "coder" as const,
          target: "patchDraft" as const,
          summary: "Apply validated production executor mutations.",
          claims: executorResult.mutationSet.mutations.map((mutation) => ({
            type: "patch_draft",
            file: mutation.path,
            description: `${mutation.operation} bounded source content.`,
            proposedPatch: mutation.operation === "delete"
              ? ""
              : this.proposedPatchForMutation({
                  path: mutation.path,
                  beforeContent: selectedFiles.find(
                    (file) => file.path === mutation.path
                  )?.content ?? "",
                  afterContent: mutation.newContent ?? ""
                })
          })),
          touchedFiles: executorResult.mutationSet.mutations.map((mutation) => mutation.path),
          confidence: request.task.summary.includes("[human-review]") ? 0.4 : 0.99
        };
      },
      eventBus,
      runId: `run:${request.task.taskId}:${request.repository.expectedCommitSha.slice(0, 12)}`,
      workspaceId: `workspace:${request.task.taskId}:${request.repository.expectedCommitSha.slice(0, 12)}`,
      eventTraceId: `trace:${request.task.taskId}:${request.repository.expectedCommitSha.slice(0, 12)}`,
      abortSignal: input.abortSignal,
      executionBudget: request.executionBudget,
      ...(verifierExecutor ? { verifierExecutor } : {}),
      ...(adaptiveExpansion ? { adaptiveExpansion } : {}),
      draftPrArtifact: {
        builder: new DeterministicDraftPrArtifactBuilder(),
        repository: {
          repositoryId: request.repository.repositoryId,
          commitSha: request.repository.expectedCommitSha
        },
        initialWorkspaceManifest: workspaceManifest,
        taskSummary: request.task.summary,
        primaryTarget: request.task.targetSymbols[0],
        changeDetails
      }
    });
    if (!runResult.draftPrArtifactPackage) {
      const executorDiagnostic = latestExecutorResult?.diagnostics.find((item) =>
        item.severity === "error"
      );
      if (executorDiagnostic) {
        throw Object.assign(new Error(executorDiagnostic.message), {
          code: executorDiagnostic.code,
          executorResult: latestExecutorResult
        });
      }
      throw new Error("OPERATOR_ARTIFACT_UNAVAILABLE");
    }
    if (!latestExecutorMutationSet) throw new Error("OPERATOR_EXECUTOR_RESULT_UNAVAILABLE");
    const artifactChanges = new Map(
      runResult.draftPrArtifactPackage.changes.changedFiles.map((change) => [change.path, change])
    );
    const mutationSet = createCanonicalMutationSet(
      latestExecutorMutationSet.mutations.map((mutation) => ({
        path: mutation.path,
        operation: mutation.operation === "create"
          ? "added"
          : mutation.operation === "delete"
            ? "deleted"
            : "modified",
        content: mutation.operation === "delete" ? "" : mutation.newContent ?? "",
        artifactChange: artifactChanges.get(mutation.path)!
      }))
    );
    return {
      runResult,
      mutationSet,
      runtimeEvents: collector.allEvents()
    };
  }
}
