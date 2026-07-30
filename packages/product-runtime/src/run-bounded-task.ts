import { randomUUID } from "node:crypto";

import { hashCanonicalJson } from "./agent-event-ledger.js";
import {
  runPlannerMinimalityBoundCoderFlow,
  type PlannerMinimalityBoundCoderFlowResult,
  type RunPlannerMinimalityBoundCoderFlowInput
} from "./planner-minimality-integration.js";
import {
  verifyPatchDraftMutationV2,
  type DeterministicVerifierV2Result
} from "./deterministic-verifier-v2.js";
import {
  canonicalizeRepositoryRelativePath,
  createRuntimeFailure,
  RUNTIME_CONTRACT_VERSION,
  type RuntimeFailure,
  type RuntimeStage
} from "./runtime-contract-foundation.js";
import type { WorkspaceMutation } from "./workspace-mutation.js";
import {
  BudgetExceededError,
  DEFAULT_EXECUTION_BUDGET,
  InMemoryBudgetTracker,
  validateExecutionBudget,
  type BudgetSnapshot,
  type ExecutionBudget,
  type ExecutionBudgetType
} from "./execution-budget.js";
import {
  InMemoryWorkspaceStore,
  toWorkspaceGovernanceDecision,
  toWorkspaceMutation,
  toWorkspaceObservation,
  toWorkspaceRemask,
  toWorkspaceVerification,
  type GovernedWorkspaceState,
  type WorkspaceStore
} from "./governed-workspace.js";
import type { ShadowObservation } from "./shadow-observer-contract.js";
import {
  InMemoryRuntimeEventBus,
  RunEventEmitter,
  RuntimeEventCriticalSubscriberError,
  type RuntimeEventBus
} from "./runtime-events.js";
import {
  InMemoryRunController,
  RunAbortedError,
  raceWithRunAbort,
  type RunController,
  type RuntimeAbortReason
} from "./run-controller.js";
import type {
  AdaptiveExpansionCoordinator,
  ExpandedWorkspaceManifest,
  ExpansionAuthority,
  ExpansionBudget,
  ExpansionRequest,
  VerifierExpansionFinding
} from "./adaptive-one-hop-expansion.js";
import type { ELiteWorkspaceManifest } from "./e-lite-workspace-builder.js";
import type { RepositorySnapshot, SymbolResolver } from "./symbol-resolver.js";
import type { VerifyPatchDraftMutationV2Input } from "./deterministic-verifier-v2.js";
import {
  DeterministicDraftPrArtifactValidator,
  DraftPrArtifactError,
  deriveDraftPrArtifactProvenance,
  type DraftPrArtifactBuilder,
  type DraftPrArtifactPackage,
  type DraftPrArtifactValidator
} from "./draft-pr-artifact.js";

export const RUN_BOUNDED_TASK_VERSION = "run-bounded-task/v1" as const;
export const BOUNDED_TASK_RECEIPT_VERSION = "bounded-task-receipt/v1" as const;

export type BoundedTaskApplyExecutorResult = Readonly<{
  decision: "apply_completed" | "apply_blocked" | "apply_invalid" | "apply_recovery_required";
  route: "contract_approved" | "replan_required" | "human_review_required" | "recovery_required";
  receiptHash: string | null;
}>;

export type AdaptiveVerifierResult = DeterministicVerifierV2Result & Readonly<{
  expansionFindings?: readonly VerifierExpansionFinding[];
}>;

export type AdaptiveExpansionRuntimeOptions = Readonly<{
  coordinator: AdaptiveExpansionCoordinator;
  maxRetries?: 0 | 1;
  workspaceManifest: ELiteWorkspaceManifest;
  repository: RepositorySnapshot;
  resolver: SymbolResolver;
  authority: ExpansionAuthority;
  expansionBudget: ExpansionBudget;
}>;

export type DraftPrArtifactRuntimeOptions = Readonly<{
  builder: DraftPrArtifactBuilder;
  validator?: DraftPrArtifactValidator;
  repository: { repositoryId: string; commitSha: string };
  initialWorkspaceManifest: ELiteWorkspaceManifest;
  taskSummary?: string;
  primaryTarget?: string;
  changeDetails?: Readonly<Record<string, Readonly<{
    changeType?: "added" | "modified" | "deleted" | "renamed";
    addedLines?: number;
    removedLines?: number;
    contentBeforeHash?: string;
    contentAfterHash?: string;
  }>>>;
  allowEmptyChanges?: boolean;
}>;

export type RunBoundedTaskInput = RunPlannerMinimalityBoundCoderFlowInput<WorkspaceMutation> & {
  applyExecutor?: (input: Readonly<{
    taskId: string;
    objectiveHash: string;
    mutation: WorkspaceMutation;
    plannerExecutionBindingHash: string;
    verifierFindingHash: string;
    signal: AbortSignal;
  }>) => Promise<BoundedTaskApplyExecutorResult>;
  /** Optional injection point for tests and future durable stores. */
  workspaceStore?: WorkspaceStore;
  workspaceId?: string;
  runId?: string;
  /** Advisory observer output is recorded only; it does not alter coordinator authority. */
  shadowObservation?: ShadowObservation;
  /** A completed remask record produced by an existing caller is recorded without changing orchestration. */
  remaskRecord?: unknown;
  /** Optional lifecycle event sink. Defaults to an isolated in-memory bus. */
  eventBus?: RuntimeEventBus;
  eventTraceId?: string;
  timeoutMs?: number;
  runController?: RunController;
  abortSignal?: AbortSignal;
  governanceDecision?: Readonly<{
    decision: "terminate";
    decisionId?: string;
    reasonCodes?: readonly string[];
  }>;
  executionBudget?: ExecutionBudget;
  adaptiveExpansion?: AdaptiveExpansionRuntimeOptions;
  draftPrArtifact?: DraftPrArtifactRuntimeOptions;
  /** Testable verifier seam; the canonical deterministic verifier remains the default. */
  verifierExecutor?: (
    input: VerifyPatchDraftMutationV2Input & Readonly<{
      attempt: 1 | 2;
      workspaceManifest?: ELiteWorkspaceManifest;
    }>
  ) => Promise<AdaptiveVerifierResult>;
};

export type BoundedTaskStageReceipt = Readonly<{
  stage: RuntimeStage;
  decision: string;
  route: string;
  evidenceHash: string;
}>;

export type BoundedTaskReceipt = Readonly<{
  receiptVersion: typeof BOUNDED_TASK_RECEIPT_VERSION;
  runtimeContractVersion: typeof RUNTIME_CONTRACT_VERSION;
  taskId: string;
  objectiveHash: string;
  outcome: "verified_draft_ready" | "applied_and_validated";
  plannerExecutionBindingHash: string;
  coderMutationHash: string;
  verifierFindingHash: string;
  applyReceiptHash: string | null;
  stages: readonly BoundedTaskStageReceipt[];
  receiptHash: string;
}>;

export type BoundedTaskRoute =
  | "verified_draft_ready"
  | "contract_approved"
  | "replan_required"
  | "human_review_required"
  | "recovery_required";

export type RunBoundedTaskResult = Readonly<{
  decision: "bounded_task_completed" | "bounded_task_stopped" | "bounded_task_invalid";
  route: BoundedTaskRoute;
  failure: RuntimeFailure | null;
  receipt: BoundedTaskReceipt | null;
  plannerResult: PlannerMinimalityBoundCoderFlowResult<WorkspaceMutation> | null;
  verifierResult: DeterministicVerifierV2Result | null;
  applyResult: BoundedTaskApplyExecutorResult | null;
  summary: Readonly<{
    plannerCalled: boolean;
    coderCalled: boolean;
    verifierCalled: boolean;
    applyCalled: boolean;
    stageReceiptCount: number;
  }>;
  /** Present for every valid run; invalid input never creates a workspace. */
  workspaceId?: string;
  workspaceRevision?: number;
  eventTraceId?: string;
  runtimeTrace?: Readonly<{
    eventCount: number;
    firstSequence: number;
    lastSequence: number;
    terminalEventType: "run.completed" | "run.blocked" | "run.failed";
  }>;
  runControl?: Readonly<{
    aborted: boolean;
    abortCode?: RuntimeAbortReason["code"];
    cleanupAttempted: number;
    cleanupFailed: number;
  }>;
  executionBudget?: BudgetSnapshot;
  adaptiveExpansion?: Readonly<{
    attempted: boolean;
    completed: boolean;
    retryCount: 0 | 1;
    expansionId?: string;
    previousManifestHash?: string;
    finalManifestHash?: string;
    addedFiles: number;
    addedSymbols: number;
    diagnosticCodes: string[];
  }>;
  draftPrArtifact?: Readonly<{
    artifactId: string;
    title: string;
    body: string;
    contentHash: string;
    authorityCompliance: "pass";
    verifierStatus: "passed" | "needs_human_review";
    governanceOutcome: string;
    changedFileCount: number;
    changedLineCount: number | null;
    workspaceManifestHash: string;
  }>;
  draftPrArtifactPackage?: DraftPrArtifactPackage;
}>;

const HASH = /^sha256:[0-9a-f]{64}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function stageReceipt(stage: RuntimeStage, decision: string, route: string, evidence: unknown): BoundedTaskStageReceipt {
  return deepFreeze({ stage, decision, route, evidenceHash: hashCanonicalJson(evidence) });
}

function runtimeFailure(
  stage: RuntimeStage,
  route: RuntimeFailure["route"],
  code: string,
  message: string,
  details: Readonly<Record<string, string>> = {}
): RuntimeFailure {
  return createRuntimeFailure({ stage, route, code, message, details });
}

function verifierFailureCode(result: DeterministicVerifierV2Result): string {
  return result.issues[0]?.ruleId.toLowerCase() ?? "deterministic_verifier_v2_not_approved";
}

function mutationChangedLineCount(mutation: WorkspaceMutation): number {
  return mutation.claims.reduce<number>((total, claim) => {
    if (
      claim === null ||
      typeof claim !== "object" ||
      Array.isArray(claim) ||
      !("proposedPatch" in claim) ||
      typeof claim.proposedPatch !== "string"
    ) {
      return total;
    }
    return total + (claim.proposedPatch.length === 0 ? 0 : claim.proposedPatch.split(/\r?\n/).length);
  }, 0);
}

function stoppedRoute(result: PlannerMinimalityBoundCoderFlowResult<WorkspaceMutation>): BoundedTaskRoute {
  return result.route === "replan_required" ? "replan_required" : "human_review_required";
}

function plannerFailure(result: PlannerMinimalityBoundCoderFlowResult<WorkspaceMutation>): RuntimeFailure {
  const issue = result.issues[0];
  const stage: RuntimeStage = result.summary.plannerProviderCallCount === 0
    ? "planning"
    : result.summary.minimalityGateCallCount === 0
      ? "planning"
      : result.summary.taskSeedFlowCallCount === 0
        ? "minimality"
        : "coding";
  return runtimeFailure(
    stage,
    result.route === "replan_required"
      ? "replan_required"
      : result.decision === "planner_minimality_task_invalid"
        ? "invalid_input"
        : "human_review_required",
    issue?.code ?? "planner_minimality_flow_stopped",
    issue?.message ?? "Planner-minimality flow stopped before a verified coder mutation was produced.",
    { decision: result.decision, route: result.route }
  );
}

function buildReceipt(input: Omit<BoundedTaskReceipt, "receiptVersion" | "runtimeContractVersion" | "receiptHash">): BoundedTaskReceipt {
  const core = {
    receiptVersion: BOUNDED_TASK_RECEIPT_VERSION,
    runtimeContractVersion: RUNTIME_CONTRACT_VERSION,
    ...input
  };
  return deepFreeze({ ...core, receiptHash: hashCanonicalJson(core) });
}

export function verifyBoundedTaskReceipt(receipt: BoundedTaskReceipt): boolean {
  try {
    if (receipt.receiptVersion !== BOUNDED_TASK_RECEIPT_VERSION) return false;
    if (receipt.runtimeContractVersion !== RUNTIME_CONTRACT_VERSION) return false;
    if (!IDENTIFIER.test(receipt.taskId) || !HASH.test(receipt.objectiveHash)) return false;
    if (!HASH.test(receipt.plannerExecutionBindingHash)) return false;
    if (!HASH.test(receipt.coderMutationHash) || !HASH.test(receipt.verifierFindingHash)) return false;
    if (receipt.applyReceiptHash !== null && !HASH.test(receipt.applyReceiptHash)) return false;
    if (receipt.stages.length === 0 || receipt.stages.some((entry) => !HASH.test(entry.evidenceHash))) return false;
    const { receiptHash, ...core } = receipt;
    return HASH.test(receiptHash) && receiptHash === hashCanonicalJson(core);
  } catch {
    return false;
  }
}

export async function runBoundedTask(input: RunBoundedTaskInput): Promise<RunBoundedTaskResult> {
  const summary = {
    plannerCalled: false,
    coderCalled: false,
    verifierCalled: false,
    applyCalled: false,
    stageReceiptCount: 0
  };
  const stages: BoundedTaskStageReceipt[] = [];
  let workspace: GovernedWorkspaceState | null = null;
  let workspaceStore: WorkspaceStore | null = null;
  let eventEmitter: RunEventEmitter | null = null;
  let eventTraceId: string | null = null;
  let controller: RunController | null = null;
  let budgetTracker: InMemoryBudgetTracker | null = null;
  let latestPlannerResult: PlannerMinimalityBoundCoderFlowResult<WorkspaceMutation> | null = null;
  let latestVerifierResult: DeterministicVerifierV2Result | null = null;
  let latestApplyResult: BoundedTaskApplyExecutorResult | null = null;
  let latestDraftPrArtifact: DraftPrArtifactPackage | null = null;
  let resolvedExpansionFindings: VerifierExpansionFinding[] = [];
  let abortedBeforeWorkspace = false;
  let adaptiveMetadata: NonNullable<RunBoundedTaskResult["adaptiveExpansion"]> = {
    attempted: false,
    completed: false,
    retryCount: 0,
    addedFiles: 0,
    addedSymbols: 0,
    diagnosticCodes: []
  };
  const workspaceFields = () => workspace === null
    ? {}
    : {
        workspaceId: workspace.workspaceId,
        workspaceRevision: workspace.revision,
        ...(input.adaptiveExpansion === undefined ? {} : { adaptiveExpansion: adaptiveMetadata }),
        ...(latestDraftPrArtifact === null
          ? {}
          : {
              draftPrArtifact: {
                artifactId: latestDraftPrArtifact.artifactId,
                title: latestDraftPrArtifact.draftPr.title,
                body: latestDraftPrArtifact.draftPr.body,
                contentHash: latestDraftPrArtifact.provenance.artifactContentHash,
                authorityCompliance: "pass" as const,
                verifierStatus: latestDraftPrArtifact.verification.finalStatus as "passed" | "needs_human_review",
                governanceOutcome: latestDraftPrArtifact.governance.outcome,
                changedFileCount: latestDraftPrArtifact.changes.changedFileCount,
                changedLineCount: latestDraftPrArtifact.changes.changedLineCount,
                workspaceManifestHash: latestDraftPrArtifact.workspace.finalManifestHash
              },
              draftPrArtifactPackage: latestDraftPrArtifact
            }),
        ...(eventTraceId === null ? {} : { eventTraceId })
      };
  const finalize = async (
    result: Omit<RunBoundedTaskResult, "runtimeTrace" | "runControl" | "executionBudget">,
    terminalType: "run.completed" | "run.blocked" | "run.failed"
  ): Promise<RunBoundedTaskResult> => {
    const cleanupReport = controller === null
      ? null
      : await controller.cleanup();
    const controlledResult = {
      ...result,
      ...(budgetTracker === null ? {} : { executionBudget: budgetTracker.snapshot() }),
      ...(controller === null
        ? {}
        : {
            runControl: {
              aborted: controller.aborted,
              ...(controller.abortReason === undefined ? {} : { abortCode: controller.abortReason.code }),
              cleanupAttempted: cleanupReport?.attempted ?? 0,
              cleanupFailed: cleanupReport?.failed ?? 0
            }
          })
    };
    if (eventEmitter === null) return deepFreeze(controlledResult);
    const payload = {
      decision: result.decision,
      route: result.route,
      ...(terminalType === "run.failed" && result.failure !== null ? { reasonCode: result.failure.code } : {})
    };
    if (terminalType === "run.completed") await eventEmitter.emit("run.completed", payload);
    else if (terminalType === "run.blocked") await eventEmitter.emit("run.blocked", payload);
    else await eventEmitter.emit("run.failed", payload);
    return deepFreeze({ ...controlledResult, runtimeTrace: eventEmitter.traceSummary() });
  };
  const budgetValues = (snapshot: BudgetSnapshot, budgetType: ExecutionBudgetType) => {
    switch (budgetType) {
      case "runtime":
        return { consumed: snapshot.consumed.runtimeMs, remaining: snapshot.remaining.runtimeMs, limit: snapshot.limit.maxRuntimeMs };
      case "agentIterations":
        return { consumed: snapshot.consumed.iterations, remaining: snapshot.remaining.iterations, limit: snapshot.limit.maxAgentIterations };
      case "toolCalls":
        return { consumed: snapshot.consumed.toolCalls, remaining: snapshot.remaining.toolCalls, limit: snapshot.limit.maxToolCalls };
      case "changedFiles":
        return { consumed: snapshot.consumed.changedFiles, remaining: snapshot.remaining.changedFiles, limit: snapshot.limit.maxChangedFiles };
      case "changedLines":
        return { consumed: snapshot.consumed.changedLines, remaining: snapshot.remaining.changedLines ?? 0, limit: snapshot.limit.maxChangedLines ?? 0 };
      case "remaskRounds":
        return { consumed: snapshot.consumed.remaskRounds, remaining: snapshot.remaining.remaskRounds, limit: snapshot.limit.maxRemaskRounds };
      case "contextExpansionRounds":
        return { consumed: snapshot.consumed.contextExpansionRounds, remaining: snapshot.remaining.contextExpansionRounds, limit: snapshot.limit.maxContextExpansionRounds };
      case "additionalContextTokens":
        return { consumed: snapshot.consumed.additionalContextTokens, remaining: snapshot.remaining.additionalContextTokens ?? 0, limit: snapshot.limit.maxAdditionalContextTokens ?? 0 };
    }
  };
  const recordBudgetSnapshot = async (budgetType: ExecutionBudgetType, exceeded: boolean) => {
    if (budgetTracker === null || workspace === null || workspaceStore === null || eventEmitter === null) return;
    const snapshot = budgetTracker.snapshot();
    workspace = await workspaceStore.update(workspace!.workspaceId, workspace!.revision, {
      type: "budget.updated",
      executionBudget: snapshot
    });
    const values = budgetValues(snapshot, budgetType);
    if (exceeded && snapshot.exceededState !== undefined) {
      await eventEmitter.emit("budget.exceeded", {
        budgetType,
        ...values,
        failureCode: snapshot.exceededState.code
      }, { workspaceRevision: workspace.revision });
    } else {
      await eventEmitter.emit("budget.updated", {
        budgetType,
        ...values
      }, { workspaceRevision: workspace.revision });
    }
  };
  const recordGovernance = async (decision: string, route: string, reason: string, status: GovernedWorkspaceState["status"]) => {
    if (workspace === null || workspaceStore === null || eventEmitter === null) return;
    const governanceRecord = toWorkspaceGovernanceDecision(decision, route, reason);
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, {
      type: "governance.decided",
      decision: governanceRecord
    });
    const governedRevision = workspace.revision;
    const normalizedDecision = decision === "governance_passed" || decision === "approve"
      ? "approve"
      : decision.includes("terminate")
        ? "terminate"
        : decision === "reject"
          ? "reject"
          : route === "replan_required"
            ? "rework"
            : "human_review";
    await eventEmitter.emit("governance.decided", {
      decisionId: governanceRecord.id,
      decision: normalizedDecision,
      reasonCodes: [decision, route]
    }, { workspaceRevision: governedRevision, agentId: "governance", roleId: "governance" });
    const previousStatus = workspace.status;
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, { type: "status.changed", status });
    await eventEmitter.emit("workspace.status_changed", {
      from: previousStatus,
      to: status
    }, { workspaceRevision: workspace.revision });
  };
  const terminateIfAborted = async (stage: RuntimeStage): Promise<RunBoundedTaskResult | null> => {
    if (controller === null) return null;
    try {
      controller.throwIfAborted();
      return null;
    } catch (error) {
      if (!(error instanceof RunAbortedError)) throw error;
      if (
        error.abortReason.code === "RUN_BUDGET_EXCEEDED" &&
        workspace !== null &&
        workspace.executionBudget?.exceeded !== true
      ) {
        await recordBudgetSnapshot(error.abortReason.budgetType, true);
      }
      if (
        workspace !== null &&
        workspaceStore !== null &&
        eventEmitter !== null &&
        workspace.status !== "terminated" &&
        workspace.status !== "completed"
      ) {
        const previousStatus = workspace.status;
        workspace = await workspaceStore.update(workspace!.workspaceId, workspace!.revision, {
          type: "status.changed",
          status: "terminated"
        });
        await eventEmitter.emit("workspace.status_changed", {
          from: previousStatus,
          to: "terminated"
        }, { workspaceRevision: workspace.revision });
      }
      summary.stageReceiptCount = stages.length;
      return finalize({
        decision: "bounded_task_stopped",
        route: "human_review_required",
        failure: runtimeFailure(
          stage,
          "human_review_required",
          error.abortReason.code === "RUN_BUDGET_EXCEEDED"
            ? budgetTracker?.snapshot().exceededState?.code ?? "BUDGET_RUNTIME_EXCEEDED"
            : "run_aborted",
          error.abortReason.code === "RUN_BUDGET_EXCEEDED"
            ? "Execution budget was exceeded."
            : "Run execution was aborted.",
          {
            abortCode: error.abortReason.code,
            ...(error.abortReason.code === "RUN_BUDGET_EXCEEDED"
              ? {
                  budgetType: error.abortReason.budgetType,
                  limit: String(error.abortReason.limit),
                  consumed: String(error.abortReason.consumed)
                }
              : {})
          }
        ),
        receipt: null,
        plannerResult: latestPlannerResult,
        verifierResult: latestVerifierResult,
        applyResult: latestApplyResult,
        summary,
        ...workspaceFields()
      }, "run.failed");
    }
  };
  const enforceBudget = async (
    stage: RuntimeStage,
    budgetType: ExecutionBudgetType,
    consume: (tracker: InMemoryBudgetTracker) => void
  ): Promise<RunBoundedTaskResult | null> => {
    if (budgetTracker === null || controller === null) return null;
    try {
      budgetTracker.assertRuntimeWithinBudget();
      consume(budgetTracker);
      await recordBudgetSnapshot(budgetType, false);
      return null;
    } catch (error) {
      if (!(error instanceof BudgetExceededError)) throw error;
      await recordBudgetSnapshot(error.budgetType, true);
      controller.abort({
        code: "RUN_BUDGET_EXCEEDED",
        budgetType: error.budgetType,
        limit: error.limit,
        consumed: error.consumed
      });
      return terminateIfAborted(stage);
    }
  };
  const enforceBudgetOrAbort = async (
    budgetType: ExecutionBudgetType,
    consume: (tracker: InMemoryBudgetTracker) => void
  ): Promise<void> => {
    if (budgetTracker === null || controller === null) return;
    try {
      budgetTracker.assertRuntimeWithinBudget();
      consume(budgetTracker);
      await recordBudgetSnapshot(budgetType, false);
    } catch (error) {
      if (!(error instanceof BudgetExceededError)) throw error;
      await recordBudgetSnapshot(error.budgetType, true);
      controller.abort({
        code: "RUN_BUDGET_EXCEEDED",
        budgetType: error.budgetType,
        limit: error.limit,
        consumed: error.consumed
      });
      controller.throwIfAborted();
    }
  };
  const terminateOnCriticalCleanupFailure = async (stage: RuntimeStage): Promise<RunBoundedTaskResult | null> => {
    if (controller === null) return null;
    const report = await controller.cleanup();
    if (!report.entries.some((entry) => entry.critical && !entry.success)) return null;
    controller.abort({ code: "RUN_INTERNAL_FAILURE" });
    return terminateIfAborted(stage);
  };
  const buildDraftPrArtifact = async (
    mutation: WorkspaceMutation,
    verifierResult: AdaptiveVerifierResult,
    governanceOutcome: "approved" | "needs_human_review"
  ): Promise<DraftPrArtifactPackage | null> => {
    const options = input.draftPrArtifact;
    if (options === undefined) return null;
    const finalManifest = workspace?.workspaceManifest ?? options.initialWorkspaceManifest;
    const expandedManifest = "expansionReceipts" in finalManifest
      ? finalManifest as ExpandedWorkspaceManifest
      : null;
    const evidenceReceiptIds = finalManifest.evidenceReceipts.map((value) => value.receiptId).sort();
    const changedFiles = [...new Set(mutation.touchedFiles)].sort().map((filePath) => {
      const detail = options.changeDetails?.[filePath];
      const relatedSymbols = finalManifest.selectedSymbols
        .filter((symbol) => symbol.filePath === filePath)
        .map((symbol) => symbol.name)
        .sort();
      const receipts = finalManifest.evidenceReceipts
        .filter((receipt) => receipt.filePath === filePath)
        .map((receipt) => receipt.receiptId)
        .sort();
      return {
        path: filePath,
        changeType: detail?.changeType ?? "modified" as const,
        ...(detail?.addedLines === undefined ? {} : { addedLines: detail.addedLines }),
        ...(detail?.removedLines === undefined ? {} : { removedLines: detail.removedLines }),
        ...(detail?.contentBeforeHash === undefined ? {} : { contentBeforeHash: detail.contentBeforeHash }),
        ...(detail?.contentAfterHash === undefined ? {} : { contentAfterHash: detail.contentAfterHash }),
        relatedSymbols,
        evidenceReceiptIds: receipts
      };
    });
    const verificationFindings = [
      ...resolvedExpansionFindings.map((finding) => ({
        code: finding.verifierFindingCode,
        severity: "review",
        summary: "Verifier-required context was resolved by one-hop workspace expansion.",
        relatedPaths: [...(finding.candidatePaths ?? [])],
        resolved: true
      })),
      ...verifierResult.issues.map((issue) => ({
        code: issue.ruleId,
        severity: issue.severity,
        summary: issue.message,
        relatedPaths: issue.file === undefined ? [] : [issue.file],
        resolved: verifierResult.decision === "approve"
      }))
    ];
    const baseInput = {
      repository: options.repository,
      run: {
        runId: workspace!.runId,
        ...(eventTraceId === null ? {} : { traceId: eventTraceId }),
        terminalOutcome: governanceOutcome === "approved"
          ? "verified_draft_ready"
          : "human_review_required",
        aborted: controller!.aborted
      },
      task: {
        ...(options.taskSummary === undefined ? {} : { summary: options.taskSummary }),
        ...(options.primaryTarget === undefined ? {} : { primaryTarget: options.primaryTarget }),
        primaryFile: changedFiles[0]?.path
      },
      changedFiles,
      authority: {
        allowedChangePaths: input.allowedChangeFiles,
        forbiddenPaths: input.forbiddenFiles ?? []
      },
      workspace: {
        initialManifestHash: options.initialWorkspaceManifest.manifestHash,
        finalManifestHash: finalManifest.manifestHash,
        selectedFiles: [...finalManifest.selectedFiles],
        selectedSymbols: finalManifest.selectedSymbols.map((symbol) => symbol.name),
        selectedTests: [...finalManifest.selectedTests],
        evidenceReceiptIds,
        initialFileCount: options.initialWorkspaceManifest.selectedFiles.length,
        finalFileCount: finalManifest.selectedFiles.length,
        expansionAttempted: adaptiveMetadata.attempted,
        expansionCompleted: adaptiveMetadata.completed,
        expansionRounds: expandedManifest?.expansionRound ?? 0,
        addedFiles: expandedManifest !== null
          ? [...new Set(expandedManifest.expansionReceipts.map((receipt) => receipt.addedFile))].sort()
          : [],
        addedSymbols: expandedManifest !== null
          ? [...new Set(expandedManifest.expansionReceipts.flatMap((receipt) => receipt.addedSymbolIds))].sort()
          : [],
        workspaceCompressionRatio: finalManifest.workspaceCompressionRatio
      },
      verification: {
        finalStatus: governanceOutcome === "approved" ? "passed" as const : "needs_human_review" as const,
        verifierId: verifierResult.version,
        findings: verificationFindings,
        finalPassRequired: governanceOutcome === "approved",
        finalPassObserved: verifierResult.decision === "approve",
        retryCount: adaptiveMetadata.retryCount
      },
      governance: {
        outcome: governanceOutcome,
        authorityCompliant: true,
        policyCodes: governanceOutcome === "approved" ? ["governance_passed"] : ["human_review_required"],
        humanReviewReasons: governanceOutcome === "approved" ? [] : ["Final verification requires human review."],
        artifactAllowed: true,
        producedAfterFinalVerifier: true
      },
      executionBudget: budgetTracker!.snapshot(),
      allowEmptyChanges: options.allowEmptyChanges ?? false
    };
    const eventPayload = {
      runId: workspace!.runId,
      repositoryId: options.repository.repositoryId,
      commitSha: options.repository.commitSha,
      changedFileCount: changedFiles.length,
      verifierStatus: baseInput.verification.finalStatus,
      governanceOutcome,
      workspaceManifestHash: finalManifest.manifestHash
    };
    await eventEmitter!.emit("artifact.draft_pr_started", eventPayload, {
      workspaceRevision: workspace!.revision
    });
    try {
      const artifact = options.builder.build({
        ...baseInput,
        provenance: deriveDraftPrArtifactProvenance(baseInput)
      });
      const validation = (options.validator ?? new DeterministicDraftPrArtifactValidator()).validate(artifact);
      if (!validation.valid) {
        throw new DraftPrArtifactError(
          "DRAFT_PR_PROVENANCE_INVALID",
          "Draft PR artifact validation failed."
        );
      }
      await eventEmitter!.emit("artifact.draft_pr_completed", {
        artifactId: artifact.artifactId,
        ...eventPayload
      }, { workspaceRevision: workspace!.revision });
      latestDraftPrArtifact = artifact;
      return artifact;
    } catch (error) {
      if (controller?.aborted) throw error;
      const code = error instanceof DraftPrArtifactError
        ? error.code
        : "DRAFT_PR_SERIALIZATION_FAILED";
      await eventEmitter!.emit("artifact.draft_pr_rejected", {
        ...eventPayload,
        failureCode: code
      }, { workspaceRevision: workspace!.revision });
      throw error;
    }
  };

  try {
    if (input === null || typeof input !== "object" || Array.isArray(input)) throw new TypeError("runBoundedTask input must be an object.");
    if (!IDENTIFIER.test(input.taskId)) throw new TypeError("taskId is invalid.");
    if (!HASH.test(input.objectiveHash)) throw new TypeError("objectiveHash must be a sha256 hash.");
    if (!Array.isArray(input.allowedChangeFiles)) throw new TypeError("allowedChangeFiles must be an array.");
    for (const value of input.allowedChangeFiles) canonicalizeRepositoryRelativePath(value);
    for (const value of input.forbiddenFiles ?? []) canonicalizeRepositoryRelativePath(value);
    if (typeof input.plannerMinimalityProvider !== "function") throw new TypeError("plannerMinimalityProvider is required.");
    if (typeof input.coderProvider !== "function") throw new TypeError("coderProvider is required.");
    if (input.applyExecutor !== undefined && typeof input.applyExecutor !== "function") throw new TypeError("applyExecutor must be a function.");
    if (input.verifierExecutor !== undefined && typeof input.verifierExecutor !== "function") throw new TypeError("verifierExecutor must be a function.");
    if (
      input.draftPrArtifact !== undefined &&
      (typeof input.draftPrArtifact.builder?.build !== "function" ||
        (input.draftPrArtifact.validator !== undefined &&
          typeof input.draftPrArtifact.validator.validate !== "function"))
    ) throw new TypeError("draftPrArtifact builder or validator is invalid.");
    if (
      input.draftPrArtifact !== undefined &&
      (input.draftPrArtifact.initialWorkspaceManifest.repositoryId !== input.draftPrArtifact.repository.repositoryId ||
        input.draftPrArtifact.initialWorkspaceManifest.commitSha !== input.draftPrArtifact.repository.commitSha)
    ) throw new TypeError("draftPrArtifact repository snapshot does not match its initial workspace manifest.");
    if (
      input.adaptiveExpansion !== undefined &&
      ![0, 1].includes(input.adaptiveExpansion.maxRetries ?? 0)
    ) throw new TypeError("adaptiveExpansion.maxRetries must be 0 or 1.");
    if (input.timeoutMs !== undefined && (!Number.isFinite(input.timeoutMs) || input.timeoutMs <= 0)) throw new TypeError("timeoutMs must be greater than zero.");
    validateExecutionBudget(input.executionBudget ?? DEFAULT_EXECUTION_BUDGET);
    const expectedRunId = input.runId ?? `run:${input.taskId}:${input.objectiveHash.slice(-12)}`;
    if (input.runController !== undefined && input.runController.runId !== expectedRunId) throw new TypeError("runController.runId must match the bounded task runId.");
  } catch (error) {
    return deepFreeze({
      decision: "bounded_task_invalid",
      route: "human_review_required",
      failure: runtimeFailure(
        "planning",
        "invalid_input",
        "bounded_task_input_invalid",
        error instanceof Error ? error.message : "runBoundedTask input is invalid."
      ),
      receipt: null,
      plannerResult: null,
      verifierResult: null,
      applyResult: null,
      summary
    });
  }

  const resolvedRunId = input.runId ?? `run:${input.taskId}:${input.objectiveHash.slice(-12)}`;
  const resolvedExecutionBudget = input.executionBudget ?? DEFAULT_EXECUTION_BUDGET;
  budgetTracker = new InMemoryBudgetTracker(resolvedExecutionBudget);
  controller = input.runController ?? new InMemoryRunController(resolvedRunId);
  const budgetTimeout = setTimeout(() => {
    try {
      budgetTracker?.assertRuntimeWithinBudget();
    } catch (error) {
      if (error instanceof BudgetExceededError) {
        controller?.abort({
          code: "RUN_BUDGET_EXCEEDED",
          budgetType: error.budgetType,
          limit: error.limit,
          consumed: error.consumed
        });
      }
    }
  }, resolvedExecutionBudget.maxRuntimeMs + 1);
  controller.registerCleanup(() => clearTimeout(budgetTimeout), { name: "execution-budget-timeout" });
  if (input.timeoutMs !== undefined) {
    const timeout = setTimeout(() => {
      controller?.abort({ code: "RUN_TIMEOUT_EXCEEDED", timeoutMs: input.timeoutMs as number });
    }, input.timeoutMs);
    controller.registerCleanup(() => clearTimeout(timeout), { name: "run-timeout" });
  }
  if (input.abortSignal !== undefined) {
    const abortFromExternalSignal = () => controller?.abort({ code: "RUN_CANCELLED_BY_USER" });
    if (input.abortSignal.aborted) abortFromExternalSignal();
    else input.abortSignal.addEventListener("abort", abortFromExternalSignal, { once: true });
    controller.registerCleanup(
      () => input.abortSignal?.removeEventListener("abort", abortFromExternalSignal),
      { name: "external-abort-listener" }
    );
  }
  try {
    controller.throwIfAborted();
  } catch (error) {
    if (!(error instanceof RunAbortedError)) throw error;
    abortedBeforeWorkspace = true;
  }

  workspaceStore = input.workspaceStore ?? new InMemoryWorkspaceStore();
  const now = new Date().toISOString();
  const workspaceId = input.workspaceId ?? `workspace:${input.taskId}:${input.objectiveHash.slice(-12)}`;
  workspace = await workspaceStore.create({
    schemaVersion: "bounded.workspace/v1",
    workspaceId,
    runId: resolvedRunId,
    taskId: input.taskId,
    repository: { repositoryId: input.repositoryPath, commitSha: "unresolved", rootPath: input.repositoryPath },
    taskContract: {
      taskId: input.taskId,
      objectiveHash: input.objectiveHash,
      allowedChangeFiles: [...input.allowedChangeFiles],
      forbiddenFiles: [...(input.forbiddenFiles ?? [])]
    },
    roleViews: [{
      roleId: "coder", agentId: "coder", readablePaths: [...input.allowedChangeFiles],
      allowedChangePaths: [...input.allowedChangeFiles], forbiddenPaths: [...(input.forbiddenFiles ?? [])],
      visibleEvidenceIds: [], writableRegions: ["patchDraft"], lockedRegions: []
    }],
    evidence: [], mutations: [], observations: [], verificationResults: [], remaskRequests: [], governanceDecisions: [],
    executionBudget: budgetTracker.snapshot(),
    ...(input.adaptiveExpansion === undefined
      ? {}
      : { workspaceManifest: input.adaptiveExpansion.workspaceManifest }),
    status: "created", revision: 0, createdAt: now, updatedAt: now
  });
  eventTraceId = input.eventTraceId ?? `runtime-trace:${randomUUID()}`;
  const baseEventBus = input.eventBus ?? new InMemoryRuntimeEventBus();
  const controllerAwareEventBus: RuntimeEventBus = {
    publish: async (event) => {
      try {
        await baseEventBus.publish(event);
      } catch (error) {
        if (error instanceof RuntimeEventCriticalSubscriberError) {
          controller?.abort({
            code: "RUN_CRITICAL_EVENT_SUBSCRIBER_FAILED",
            eventId: error.eventId,
            subscriberName: error.subscriberName
          });
          await controller?.cleanup();
        }
        throw error;
      }
    },
    subscribe: (handler, options) => baseEventBus.subscribe(handler, options)
  };
  eventEmitter = new RunEventEmitter(
    controllerAwareEventBus,
    {
      runId: workspace.runId,
      taskId: workspace.taskId,
      workspaceId: workspace.workspaceId,
      traceId: eventTraceId
    },
    () => workspace?.revision
  );
  await eventEmitter.emit("run.started", { status: "started" }, { workspaceRevision: workspace.revision });
  await eventEmitter.emit("workspace.created", { status: "created" }, { workspaceRevision: workspace.revision });
  if (abortedBeforeWorkspace) {
    const aborted = await terminateIfAborted("planning");
    if (aborted !== null) return aborted;
  }
  const initialStatus = workspace.status;
  workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, { type: "status.changed", status: "running" });
  await eventEmitter.emit("workspace.status_changed", {
    from: initialStatus,
    to: workspace.status
  }, { workspaceRevision: workspace.revision });
  for (const [index, evidence] of (input.initialEvidence ?? []).entries()) {
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, {
      type: "evidence.added",
      evidence: { id: `initial-evidence:${index}`, kind: "initial_evidence", value: evidence, createdAt: new Date().toISOString() }
    });
  }

  const beforeAgent = await terminateIfAborted("planning");
  if (beforeAgent !== null) return beforeAgent;
  const iterationBudget = await enforceBudget("planning", "agentIterations", (tracker) => {
    tracker.consumeIteration();
  });
  if (iterationBudget !== null) return iterationBudget;
  summary.plannerCalled = true;
  await eventEmitter.emit("agent.started", {
    agentId: "coder",
    roleId: "coder",
    attempt: 1
  }, { agentId: "coder", roleId: "coder" });
  let plannerResult: PlannerMinimalityBoundCoderFlowResult<WorkspaceMutation>;
  try {
    const budgetedInput: RunPlannerMinimalityBoundCoderFlowInput<WorkspaceMutation> = {
      ...input,
      plannerMinimalityProvider: async (context) => {
        await enforceBudgetOrAbort("toolCalls", (tracker) => tracker.consumeToolCall());
        return input.plannerMinimalityProvider(context);
      },
      contextRequestProvider: async (context) => {
        await enforceBudgetOrAbort("contextExpansionRounds", (tracker) => {
          tracker.consumeContextExpansion();
          tracker.consumeToolCall();
        });
        return input.contextRequestProvider(context);
      },
      coderProvider: async (context) => {
        await enforceBudgetOrAbort("toolCalls", (tracker) => tracker.consumeToolCall());
        return input.coderProvider(context);
      }
    };
    plannerResult = await raceWithRunAbort(runPlannerMinimalityBoundCoderFlow(budgetedInput), controller);
  } catch (error) {
    if (!(error instanceof RunAbortedError)) throw error;
    const aborted = await terminateIfAborted("planning");
    if (aborted !== null) return aborted;
    throw error;
  }
  latestPlannerResult = plannerResult;
  const adaptiveResult = plannerResult.taskSeedResult?.repoResult?.adaptiveResult;
  const additionalContextTokens = adaptiveResult?.traces.reduce(
    (total, trace) => total + trace.estimatedTokens,
    0
  ) ?? 0;
  if (additionalContextTokens > 0) {
    const tokenBudget = await enforceBudget("coding", "additionalContextTokens", (tracker) => {
      tracker.consumeAdditionalContextTokens(additionalContextTokens);
    });
    if (tokenBudget !== null) return tokenBudget;
  }
  const iterationEndBudget = await enforceBudget("coding", "agentIterations", () => {});
  if (iterationEndBudget !== null) return iterationEndBudget;
  summary.coderCalled = plannerResult.summary.coderProviderCallCount > 0;
  stages.push(stageReceipt("planning", plannerResult.decision, plannerResult.route, {
    proposalHash: plannerResult.proposal?.proposalHash ?? null,
    issues: plannerResult.issues
  }));
  if (plannerResult.minimalityResult !== null) {
    stages.push(stageReceipt("minimality", plannerResult.minimalityResult.decision, plannerResult.minimalityResult.route, {
      receiptHash: plannerResult.minimalityResult.receipt?.receiptHash ?? null,
      baselineHash: plannerResult.minimalityResult.baseline?.baselineHash ?? null
    }));
  }

  const coderResult = plannerResult.taskSeedResult?.repoResult?.adaptiveResult?.coderResult;
  if (
    plannerResult.decision !== "planner_minimality_task_completed" ||
    plannerResult.route !== "coder_executed" ||
    plannerResult.executionBinding === null ||
    coderResult?.providerOutput === null ||
    coderResult?.providerOutput === undefined
  ) {
    summary.stageReceiptCount = stages.length;
    await eventEmitter.emit("agent.completed", {
      agentId: "coder",
      roleId: "coder",
      attempt: 1,
      success: false
    }, { agentId: "coder", roleId: "coder" });
    await recordGovernance(plannerResult.decision, stoppedRoute(plannerResult), "Planner/minimality flow stopped before a mutation was proposed.", "needs_human_review");
    return finalize({
      decision: plannerResult.decision === "planner_minimality_task_invalid" ? "bounded_task_invalid" : "bounded_task_stopped",
      route: stoppedRoute(plannerResult),
      failure: plannerFailure(plannerResult),
      receipt: null,
      plannerResult,
      verifierResult: null,
      applyResult: null,
      summary,
      ...workspaceFields()
    }, plannerResult.decision === "planner_minimality_task_invalid" ? "run.failed" : "run.blocked");
  }

  const beforeMutation = await terminateIfAborted("coding");
  if (beforeMutation !== null) return beforeMutation;
  let mutation = coderResult.providerOutput;
  let changedFileCount = new Set(
    mutation.touchedFiles.map(canonicalizeRepositoryRelativePath)
  ).size;
  const mutationBudget = await enforceBudget("coding", "changedFiles", (tracker) => {
    tracker.consumeChangedFiles(changedFileCount);
    tracker.consumeChangedLines(mutationChangedLineCount(mutation));
  });
  if (mutationBudget !== null) return mutationBudget;
  let mutationRecord = toWorkspaceMutation(mutation);
  let mutationCommitted = false;
  const commitMutation = async () => {
    if (mutationCommitted) return;
    const currentWorkspace = workspace!;
    workspace = await workspaceStore.update(currentWorkspace.workspaceId, currentWorkspace.revision, {
      type: "mutation.proposed", mutation: mutationRecord
    });
    mutationCommitted = true;
    await eventEmitter.emit("mutation.proposed", {
      mutationId: mutationRecord.id,
      changedPaths: [...mutation.touchedFiles],
      sourceAgentId: "coder"
    }, { workspaceRevision: workspace.revision, agentId: "coder", roleId: "coder" });
  };
  if ((input.adaptiveExpansion?.maxRetries ?? 0) === 0) await commitMutation();
  await eventEmitter.emit("agent.completed", {
    agentId: "coder",
    roleId: "coder",
    attempt: 1,
    success: true
  }, { agentId: "coder", roleId: "coder" });
  stages.push(stageReceipt("coding", coderResult.decision, coderResult.route, mutation));

  if (input.shadowObservation !== undefined) {
    const beforeObserver = await terminateIfAborted("verification");
    if (beforeObserver !== null) return beforeObserver;
    const observationRecord = toWorkspaceObservation(input.shadowObservation);
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, {
      type: "observation.recorded", observation: observationRecord
    });
    for (const finding of input.shadowObservation.findings) {
      await eventEmitter.emit("observer.finding_recorded", {
        findingId: `${observationRecord.id}:${finding.code}`,
        category: finding.code,
        severity: finding.severity,
        relatedMutationId: mutationRecord.id,
        evidenceIds: [...finding.evidenceEventIds]
      }, { workspaceRevision: workspace.revision, agentId: "shadow-observer", roleId: "observer" });
    }
  }

  const beforeVerifier = await terminateIfAborted("verification");
  if (beforeVerifier !== null) return beforeVerifier;
  const verifierBudget = await enforceBudget("verification", "agentIterations", (tracker) => {
    tracker.consumeIteration();
    tracker.consumeToolCall();
  });
  if (verifierBudget !== null) return verifierBudget;
  summary.verifierCalled = true;
  await eventEmitter.emit("agent.started", {
    agentId: "verifier",
    roleId: "verifier",
    attempt: 1
  }, { agentId: "verifier", roleId: "verifier" });
  let verifierResult: AdaptiveVerifierResult;
  try {
    const verify = input.verifierExecutor ?? (async (value: VerifyPatchDraftMutationV2Input) =>
      verifyPatchDraftMutationV2(value));
    verifierResult = await raceWithRunAbort(verify({
      repositoryPath: input.repositoryPath,
      mutation,
      allowedFiles: input.allowedChangeFiles,
      forbiddenFiles: input.forbiddenFiles ?? [],
      requireExistingTouchedFiles: true,
      attempt: 1,
      ...(input.adaptiveExpansion === undefined
        ? {}
        : { workspaceManifest: input.adaptiveExpansion.workspaceManifest })
    }), controller);
  } catch (error) {
    if (!(error instanceof RunAbortedError)) throw error;
    const aborted = await terminateIfAborted("verification");
    if (aborted !== null) return aborted;
    throw error;
  }
  latestVerifierResult = verifierResult;
  const verifierIterationEndBudget = await enforceBudget("verification", "agentIterations", () => {});
  if (verifierIterationEndBudget !== null) return verifierIterationEndBudget;
  stages.push(stageReceipt("verification", verifierResult.decision, verifierResult.decision, {
    version: verifierResult.version,
    issues: verifierResult.issues,
    finding: verifierResult.finding
  }));
  const expansionFindings = verifierResult.expansionFindings ?? [];
  let finalVerifierAttempt: 1 | 2 = 1;
  let initialVerifierCompletionEmitted = false;
  if (
    input.adaptiveExpansion !== undefined &&
    (input.adaptiveExpansion.maxRetries ?? 0) === 1 &&
    expansionFindings.length > 0
  ) {
    await eventEmitter.emit("agent.completed", {
      agentId: "verifier",
      roleId: "verifier",
      attempt: 1,
      success: false
    }, { agentId: "verifier", roleId: "verifier" });
    initialVerifierCompletionEmitted = true;
    adaptiveMetadata = {
      ...adaptiveMetadata,
      attempted: true,
      previousManifestHash: input.adaptiveExpansion.workspaceManifest.manifestHash
    };
    const expansionAbort = await terminateIfAborted("verification");
    if (expansionAbort !== null) return expansionAbort;
    const expansionRuntimeBudget = await enforceBudget(
      "verification",
      "contextExpansionRounds",
      (tracker) => tracker.consumeContextExpansion()
    );
    if (expansionRuntimeBudget !== null) return expansionRuntimeBudget;
    const expansionRequest: ExpansionRequest = {
      repository: input.adaptiveExpansion.repository,
      workspaceManifest: input.adaptiveExpansion.workspaceManifest,
      verifierFindings: [...expansionFindings],
      resolver: input.adaptiveExpansion.resolver,
      authority: input.adaptiveExpansion.authority,
      expansionBudget: input.adaptiveExpansion.expansionBudget,
      eventEmitter,
      workspaceRevision: workspace.revision,
      commitManifest: async (manifest) => {
        controller.throwIfAborted();
        const currentWorkspace = workspace!;
        workspace = await workspaceStore.update(currentWorkspace.workspaceId, currentWorkspace.revision, {
          type: "workspace.expanded",
          workspaceManifest: manifest
        });
        return { workspaceRevision: workspace.revision };
      }
    };
    let expansionResult;
    try {
      expansionResult = await raceWithRunAbort(
        input.adaptiveExpansion.coordinator.expand(expansionRequest),
        controller
      );
    } catch (error) {
      if (error instanceof RunAbortedError) {
        const aborted = await terminateIfAborted("verification");
        if (aborted !== null) return aborted;
      }
      throw error;
    }
    adaptiveMetadata = {
      ...adaptiveMetadata,
      completed: expansionResult.status === "expanded",
      expansionId: expansionResult.expansionId,
      finalManifestHash: expansionResult.manifest?.manifestHash,
      addedFiles: expansionResult.benchmark?.addedFiles.length ?? 0,
      addedSymbols: expansionResult.benchmark?.addedSymbols.length ?? 0,
      diagnosticCodes: expansionResult.diagnostics.map((value) => value.code)
    };
    if (expansionResult.status === "expanded" && expansionResult.manifest !== null) {
      resolvedExpansionFindings = [...expansionFindings];
      const beforeRetry = await terminateIfAborted("coding");
      if (beforeRetry !== null) return beforeRetry;
      const retryBudget = await enforceBudget("coding", "agentIterations", (tracker) => {
        tracker.consumeIteration();
      });
      if (retryBudget !== null) return retryBudget;
      await eventEmitter.emit("agent.started", {
        agentId: "coder",
        roleId: "coder",
        attempt: 2
      }, { agentId: "coder", roleId: "coder" });
      const retryInput: RunPlannerMinimalityBoundCoderFlowInput<WorkspaceMutation> = {
        ...input,
        taskContext: {
          originalTaskContext: input.taskContext,
          adaptiveWorkspaceManifest: expansionResult.manifest
        },
        plannerMinimalityProvider: async (context) => {
          await enforceBudgetOrAbort("toolCalls", (tracker) => tracker.consumeToolCall());
          return input.plannerMinimalityProvider(context);
        },
        contextRequestProvider: async (context) => {
          await enforceBudgetOrAbort("contextExpansionRounds", (tracker) => {
            tracker.consumeContextExpansion();
            tracker.consumeToolCall();
          });
          return input.contextRequestProvider(context);
        },
        coderProvider: async (context) => {
          await enforceBudgetOrAbort("toolCalls", (tracker) => tracker.consumeToolCall());
          return input.coderProvider(context);
        }
      };
      const retryPlannerResult = await raceWithRunAbort(
        runPlannerMinimalityBoundCoderFlow(retryInput),
        controller
      );
      const retryCoderResult = retryPlannerResult.taskSeedResult?.repoResult?.adaptiveResult?.coderResult;
      if (
        retryPlannerResult.decision !== "planner_minimality_task_completed" ||
        retryPlannerResult.route !== "coder_executed" ||
        retryPlannerResult.executionBinding === null ||
        retryCoderResult?.providerOutput === null ||
        retryCoderResult?.providerOutput === undefined
      ) {
        plannerResult = retryPlannerResult;
        latestPlannerResult = retryPlannerResult;
      } else {
        plannerResult = retryPlannerResult;
        latestPlannerResult = retryPlannerResult;
        mutation = retryCoderResult.providerOutput;
        mutationRecord = toWorkspaceMutation(mutation);
        changedFileCount = new Set(mutation.touchedFiles.map(canonicalizeRepositoryRelativePath)).size;
        const retryMutationBudget = await enforceBudget("coding", "changedFiles", (tracker) => {
          tracker.consumeChangedFiles(changedFileCount);
          tracker.consumeChangedLines(mutationChangedLineCount(mutation));
        });
        if (retryMutationBudget !== null) return retryMutationBudget;
        adaptiveMetadata = { ...adaptiveMetadata, retryCount: 1 };
        await eventEmitter.emit("agent.completed", {
          agentId: "coder",
          roleId: "coder",
          attempt: 2,
          success: true
        }, { agentId: "coder", roleId: "coder" });
        const retryVerifierBudget = await enforceBudget("verification", "agentIterations", (tracker) => {
          tracker.consumeIteration();
          tracker.consumeToolCall();
        });
        if (retryVerifierBudget !== null) return retryVerifierBudget;
        await eventEmitter.emit("agent.started", {
          agentId: "verifier",
          roleId: "verifier",
          attempt: 2
        }, { agentId: "verifier", roleId: "verifier" });
        verifierResult = await raceWithRunAbort((input.verifierExecutor ?? (
          async (value: VerifyPatchDraftMutationV2Input) => verifyPatchDraftMutationV2(value)
        ))({
          repositoryPath: input.repositoryPath,
          mutation,
          allowedFiles: input.allowedChangeFiles,
          forbiddenFiles: input.forbiddenFiles ?? [],
          requireExistingTouchedFiles: true,
          attempt: 2,
          workspaceManifest: expansionResult.manifest
        }), controller);
        finalVerifierAttempt = 2;
        latestVerifierResult = verifierResult;
        stages.push(stageReceipt("verification", verifierResult.decision, verifierResult.decision, {
          version: verifierResult.version,
          issues: verifierResult.issues,
          finding: verifierResult.finding,
          attempt: 2
        }));
      }
    }
  }
  if (plannerResult.executionBinding === null) {
    await recordGovernance(
      "adaptive_retry_failed",
      "human_review_required",
      "Adaptive retry did not produce a bound mutation.",
      "needs_human_review"
    );
    summary.stageReceiptCount = stages.length;
    return finalize({
      decision: "bounded_task_stopped",
      route: "human_review_required",
      failure: runtimeFailure(
        "coding",
        "human_review_required",
        "adaptive_retry_not_completed",
        "Adaptive retry did not produce a bound mutation."
      ),
      receipt: null,
      plannerResult,
      verifierResult,
      applyResult: null,
      summary,
      ...workspaceFields()
    }, "run.blocked");
  }
  if (!(adaptiveMetadata.attempted && !adaptiveMetadata.completed)) {
    await commitMutation();
  }
  const verificationRecord = toWorkspaceVerification(verifierResult);
  workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, {
    type: "verification.recorded", verification: verificationRecord
  });
  if (verifierResult.decision !== "approve") {
    await eventEmitter.emit("mutation.rejected", {
      mutationId: mutationRecord.id,
      reasonCodes: verifierResult.issues.map((issue) => issue.ruleId),
      rejectedBy: "verifier"
    }, { workspaceRevision: workspace.revision, agentId: "verifier", roleId: "verifier" });
  }
  await eventEmitter.emit("verifier.completed", {
    verificationId: verificationRecord.id,
    result: verifierResult.decision,
    ruleIds: verifierResult.issues.map((issue) => issue.ruleId),
    severitySummary: {
      error: verifierResult.issues.filter((issue) => issue.severity === "error").length,
      review: verifierResult.issues.filter((issue) => issue.severity === "review").length
    },
    relatedMutationId: mutationRecord.id
  }, { workspaceRevision: workspace.revision, agentId: "verifier", roleId: "verifier" });
  if (!initialVerifierCompletionEmitted || finalVerifierAttempt === 2) {
    await eventEmitter.emit("agent.completed", {
      agentId: "verifier",
      roleId: "verifier",
      attempt: finalVerifierAttempt,
      success: verifierResult.decision === "approve"
    }, { agentId: "verifier", roleId: "verifier" });
  }

  if (input.governanceDecision?.decision === "terminate") {
    await recordGovernance(
      "terminate",
      "human_review_required",
      "Governance terminated the run.",
      "terminated"
    );
    controller.abort({
      code: "RUN_TERMINATED_BY_GOVERNANCE",
      ...(input.governanceDecision.decisionId === undefined ? {} : { decisionId: input.governanceDecision.decisionId }),
      ...(input.governanceDecision.reasonCodes === undefined ? {} : { reasonCodes: [...input.governanceDecision.reasonCodes] })
    });
    const terminated = await terminateIfAborted("verification");
    if (terminated !== null) return terminated;
  }

  if (input.remaskRecord !== undefined) {
    const beforeRemask = await terminateIfAborted("verification");
    if (beforeRemask !== null) return beforeRemask;
    const remaskBudget = await enforceBudget("verification", "remaskRounds", (tracker) => {
      tracker.consumeRemask();
    });
    if (remaskBudget !== null) return remaskBudget;
    const remaskValue = typeof input.remaskRecord === "object" && input.remaskRecord !== null
      ? input.remaskRecord as Record<string, unknown>
      : {};
    const reasonCodes = Array.isArray(remaskValue.reasonCodes)
      ? remaskValue.reasonCodes.filter((value): value is string => typeof value === "string" && value.length > 0)
      : [];
    const affectedRegions = Array.isArray(remaskValue.affectedRegions)
      ? remaskValue.affectedRegions.filter((value): value is string => typeof value === "string" && value.length > 0)
      : [];
    const attempt = Number.isSafeInteger(remaskValue.attempt) && (remaskValue.attempt as number) > 0
      ? remaskValue.attempt as number
      : 1;
    const remaskRecord = toWorkspaceRemask(input.remaskRecord);
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, {
      type: "remask.requested", remask: remaskRecord
    });
    await eventEmitter.emit("remask.requested", {
      remaskId: remaskRecord.id,
      reasonCodes: reasonCodes.length === 0 ? ["remask_recorded"] : reasonCodes,
      affectedRegions,
      sourceVerificationId: verificationRecord.id,
      attempt
    }, { workspaceRevision: workspace.revision, agentId: "remask", roleId: "remask" });
    await eventEmitter.emit("remask.completed", {
      remaskId: remaskRecord.id,
      success: true,
      attempt,
      relatedMutationId: mutationRecord.id
    }, { workspaceRevision: workspace.revision, agentId: "remask", roleId: "remask" });
  }

  if (verifierResult.decision !== "approve") {
    await recordGovernance(verifierResult.decision, verifierResult.decision === "reject" ? "human_review_required" : "replan_required", "Verifier did not approve the proposed mutation.", "needs_human_review");
    if (
      verifierResult.decision === "needs_review" &&
      !(adaptiveMetadata.attempted && !adaptiveMetadata.completed)
    ) {
      try {
        await buildDraftPrArtifact(mutation, verifierResult, "needs_human_review");
      } catch {
        // The builder already emitted a stable rejection event; the existing
        // human-review result remains fail-closed and carries no artifact.
      }
    } else if (input.draftPrArtifact !== undefined) {
      const finalManifest = workspace.workspaceManifest ?? input.draftPrArtifact.initialWorkspaceManifest;
      await eventEmitter.emit("artifact.draft_pr_rejected", {
        runId: workspace.runId,
        repositoryId: input.draftPrArtifact.repository.repositoryId,
        commitSha: input.draftPrArtifact.repository.commitSha,
        changedFileCount: mutation.touchedFiles.length,
        verifierStatus: "failed",
        governanceOutcome: "needs_human_review",
        workspaceManifestHash: finalManifest.manifestHash,
        failureCode: adaptiveMetadata.attempted && !adaptiveMetadata.completed
          ? "DRAFT_PR_ARTIFACT_NOT_ELIGIBLE"
          : "DRAFT_PR_FINAL_VERIFICATION_REQUIRED"
      }, { workspaceRevision: workspace.revision });
    }
    summary.stageReceiptCount = stages.length;
    return finalize({
      decision: verifierResult.decision === "reject" ? "bounded_task_invalid" : "bounded_task_stopped",
      route: verifierResult.decision === "reject" ? "human_review_required" : "replan_required",
      failure: runtimeFailure(
        "verification",
        verifierResult.decision === "reject" ? "policy_blocked" : "replan_required",
        verifierFailureCode(verifierResult),
        verifierResult.issues[0]?.message ?? "Deterministic verifier v2 did not approve the coder mutation.",
        {
          decision: verifierResult.decision,
          verifierVersion: verifierResult.version,
          ...(verifierResult.issues[0] === undefined ? {} : { ruleId: verifierResult.issues[0].ruleId })
        }
      ),
      receipt: null,
      plannerResult,
      verifierResult,
      applyResult: null,
      summary,
      ...workspaceFields()
    }, "run.blocked");
  }

  const plannerExecutionBindingHash = plannerResult.executionBinding.bindingHash;
  const coderMutationHash = hashCanonicalJson(mutation);
  const verifierFindingHash = hashCanonicalJson(verifierResult.finding);

  if (input.applyExecutor === undefined) {
    const beforeArtifact = await terminateIfAborted("validation");
    if (beforeArtifact !== null) return beforeArtifact;
    const finalBudget = await enforceBudget("validation", "runtime", () => {});
    if (finalBudget !== null) return finalBudget;
    const receipt = buildReceipt({
      taskId: input.taskId,
      objectiveHash: input.objectiveHash,
      outcome: "verified_draft_ready",
      plannerExecutionBindingHash,
      coderMutationHash,
      verifierFindingHash,
      applyReceiptHash: null,
      stages
    });
    summary.stageReceiptCount = stages.length;
    await recordGovernance("governance_passed", "verified_draft_ready", "Verifier approved the bounded draft.", "verified");
    const afterGovernance = await terminateIfAborted("validation");
    if (afterGovernance !== null) return afterGovernance;
    const artifactBoundary = await terminateIfAborted("validation");
    if (artifactBoundary !== null) return artifactBoundary;
    const cleanupFailure = await terminateOnCriticalCleanupFailure("validation");
    if (cleanupFailure !== null) return cleanupFailure;
    try {
      await buildDraftPrArtifact(mutation, verifierResult, "approved");
    } catch (error) {
      const aborted = await terminateIfAborted("validation");
      if (aborted !== null) return aborted;
      await recordGovernance(
        "draft_pr_artifact_rejected",
        "human_review_required",
        "Draft PR artifact failed validation.",
        "needs_human_review"
      );
      summary.stageReceiptCount = stages.length;
      return finalize({
        decision: "bounded_task_stopped",
        route: "human_review_required",
        failure: runtimeFailure(
          "validation",
          "human_review_required",
          error instanceof DraftPrArtifactError
            ? error.code
            : "DRAFT_PR_SERIALIZATION_FAILED",
          "Draft PR artifact was rejected before publication."
        ),
        receipt: null,
        plannerResult,
        verifierResult,
        applyResult: null,
        summary,
        ...workspaceFields()
      }, "run.blocked");
    }
    await eventEmitter.emit("artifact.created", {
      artifactId: receipt.receiptHash,
      artifactType: BOUNDED_TASK_RECEIPT_VERSION,
      artifactHash: receipt.receiptHash
    }, { workspaceRevision: workspace.revision });
    const beforeCompleted = workspace.status;
    workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, { type: "status.changed", status: "completed" });
    await eventEmitter.emit("workspace.status_changed", {
      from: beforeCompleted,
      to: workspace.status
    }, { workspaceRevision: workspace.revision });
    return finalize({
      decision: "bounded_task_completed",
      route: "verified_draft_ready",
      failure: null,
      receipt,
      plannerResult,
      verifierResult,
      applyResult: null,
      summary,
      ...workspaceFields()
    }, "run.completed");
  }

  const beforeApply = await terminateIfAborted("apply");
  if (beforeApply !== null) return beforeApply;
  const applyBudget = await enforceBudget("apply", "toolCalls", (tracker) => {
    tracker.consumeToolCall();
  });
  if (applyBudget !== null) return applyBudget;
  summary.applyCalled = true;
  let applyResult: BoundedTaskApplyExecutorResult;
  try {
    applyResult = await raceWithRunAbort(input.applyExecutor({
      taskId: input.taskId,
      objectiveHash: input.objectiveHash,
      mutation,
      plannerExecutionBindingHash,
      verifierFindingHash,
      signal: controller.signal
    }), controller);
    latestApplyResult = applyResult;
  } catch (error) {
    if (error instanceof RunAbortedError) {
      const aborted = await terminateIfAborted("apply");
      if (aborted !== null) return aborted;
    }
    summary.stageReceiptCount = stages.length;
    await recordGovernance("governance_escalation_required", "recovery_required", "Apply executor failed.", "needs_human_review");
    return finalize({
      decision: "bounded_task_stopped",
      route: "recovery_required",
      failure: runtimeFailure(
        "apply",
        "recovery_required",
        "bounded_task_apply_executor_failed",
        error instanceof Error ? error.message : "Apply executor failed."
      ),
      receipt: null,
      plannerResult,
      verifierResult,
      applyResult: null,
      summary,
      ...workspaceFields()
    }, "run.failed");
  }

  stages.push(stageReceipt("apply", applyResult.decision, applyResult.route, applyResult));
  if (
    applyResult.decision !== "apply_completed" ||
    applyResult.route !== "contract_approved" ||
    applyResult.receiptHash === null ||
    !HASH.test(applyResult.receiptHash)
  ) {
    summary.stageReceiptCount = stages.length;
    const recovery = applyResult.decision === "apply_recovery_required" || applyResult.route === "recovery_required";
    await recordGovernance("governance_escalation_required", recovery ? "recovery_required" : applyResult.route, "Apply executor did not complete with an approved receipt.", "needs_human_review");
    return finalize({
      decision: applyResult.decision === "apply_invalid" ? "bounded_task_invalid" : "bounded_task_stopped",
      route: recovery
        ? "recovery_required"
        : applyResult.route === "replan_required"
          ? "replan_required"
          : "human_review_required",
      failure: runtimeFailure(
        "apply",
        recovery ? "recovery_required" : applyResult.decision === "apply_invalid" ? "invalid_input" : "policy_blocked",
        "bounded_task_apply_not_completed",
        "Apply executor did not produce a current approved receipt.",
        { decision: applyResult.decision, route: applyResult.route }
      ),
      receipt: null,
      plannerResult,
      verifierResult,
      applyResult,
      summary,
      ...workspaceFields()
    }, recovery || applyResult.decision === "apply_invalid" ? "run.failed" : "run.blocked");
  }

  stages.push(stageReceipt("validation", "validation_completed", "contract_approved", {
    applyReceiptHash: applyResult.receiptHash
  }));
  const receipt = buildReceipt({
    taskId: input.taskId,
    objectiveHash: input.objectiveHash,
    outcome: "applied_and_validated",
    plannerExecutionBindingHash,
    coderMutationHash,
    verifierFindingHash,
    applyReceiptHash: applyResult.receiptHash,
    stages
  });
  summary.stageReceiptCount = stages.length;
  await recordGovernance("governance_passed", "contract_approved", "Apply and validation completed with an approved receipt.", "verified");
  const afterGovernance = await terminateIfAborted("validation");
  if (afterGovernance !== null) return afterGovernance;
  const beforeArtifact = await terminateIfAborted("validation");
  if (beforeArtifact !== null) return beforeArtifact;
  const finalBudget = await enforceBudget("validation", "runtime", () => {});
  if (finalBudget !== null) return finalBudget;
  const cleanupFailure = await terminateOnCriticalCleanupFailure("validation");
  if (cleanupFailure !== null) return cleanupFailure;
  try {
    await buildDraftPrArtifact(mutation, verifierResult, "approved");
  } catch (error) {
    const aborted = await terminateIfAborted("validation");
    if (aborted !== null) return aborted;
    await recordGovernance(
      "draft_pr_artifact_rejected",
      "human_review_required",
      "Draft PR artifact failed validation.",
      "needs_human_review"
    );
    summary.stageReceiptCount = stages.length;
    return finalize({
      decision: "bounded_task_stopped",
      route: "human_review_required",
      failure: runtimeFailure(
        "validation",
        "human_review_required",
        error instanceof DraftPrArtifactError
          ? error.code
          : "DRAFT_PR_SERIALIZATION_FAILED",
        "Draft PR artifact was rejected before publication."
      ),
      receipt: null,
      plannerResult,
      verifierResult,
      applyResult,
      summary,
      ...workspaceFields()
    }, "run.blocked");
  }
  await eventEmitter.emit("artifact.created", {
    artifactId: receipt.receiptHash,
    artifactType: BOUNDED_TASK_RECEIPT_VERSION,
    artifactHash: receipt.receiptHash
  }, { workspaceRevision: workspace.revision });
  const beforeCompleted = workspace.status;
  workspace = await workspaceStore.update(workspace.workspaceId, workspace.revision, { type: "status.changed", status: "completed" });
  await eventEmitter.emit("workspace.status_changed", {
    from: beforeCompleted,
    to: workspace.status
  }, { workspaceRevision: workspace.revision });
  return finalize({
    decision: "bounded_task_completed",
    route: "contract_approved",
    failure: null,
    receipt,
    plannerResult,
    verifierResult,
    applyResult,
    summary,
    ...workspaceFields()
  }, "run.completed");
}
