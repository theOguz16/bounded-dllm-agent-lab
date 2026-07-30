import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  access,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import type {
  CanonicalMutationSet,
  DraftPrPublishResult
} from "../../integrations/src/index.js";
import {
  canonicalizeJson,
  hashCanonicalJson
} from "../../product-runtime/src/agent-event-ledger.js";
import {
  DeterministicDraftPrArtifactValidator,
  type DraftPrArtifactPackage
} from "../../product-runtime/src/draft-pr-artifact.js";
import {
  ELiteWorkspaceBuilder,
  type ELiteWorkspaceManifest,
  type WorkspaceBuilder
} from "../../product-runtime/src/e-lite-workspace-builder.js";
import {
  DEFAULT_EXECUTION_BUDGET,
  validateExecutionBudget,
  type ExecutionBudget
} from "../../product-runtime/src/execution-budget.js";
import type { RunBoundedTaskResult } from "../../product-runtime/src/run-bounded-task.js";
import {
  TypeScriptJavaScriptSymbolResolver,
  type SymbolResolutionResult,
  type SymbolResolver
} from "../../product-runtime/src/symbol-resolver.js";
import { canonicalizeRepositoryRelativePath } from "../../product-runtime/src/runtime-contract-foundation.js";

export const OPERATOR_WORKFLOW_REQUEST_VERSION = "bounded.operator-workflow-request/v1" as const;
export const OPERATOR_INSPECT_RESULT_VERSION = "bounded.operator-inspect-result/v1" as const;
export const OPERATOR_EXECUTE_RESULT_VERSION = "bounded.operator-execute-result/v1" as const;
export const OPERATOR_PUBLICATION_RESULT_VERSION = "bounded.operator-publication-result/v1" as const;
export const OPERATOR_RUN_STATE_VERSION = "bounded.operator-run-state/v1" as const;

export type OperatorWorkflowPhase =
  | "inspect"
  | "workspace"
  | "execution"
  | "verification"
  | "governance"
  | "artifact"
  | "publication_preflight"
  | "publication";

export interface OperatorWorkflowPhaseResult {
  phase: OperatorWorkflowPhase;
  status: "not_started" | "completed" | "rejected" | "failed" | "aborted" | "skipped";
  diagnosticCodes: string[];
  artifactReferences?: string[];
}

export interface OperatorDiagnostic {
  code: string;
  severity: "info" | "warning" | "error";
  phase: OperatorWorkflowPhase;
  message: string;
  remediation?: string;
}

export interface OperatorWorkflowRequest {
  schemaVersion: typeof OPERATOR_WORKFLOW_REQUEST_VERSION;
  repository: {
    localPath: string;
    repositoryId: string;
    expectedCommitSha: string;
  };
  task: {
    taskId: string;
    summary: string;
    targetSymbols: string[];
    candidatePaths?: string[];
  };
  authority: {
    readablePaths: string[];
    allowedChangePaths: string[];
    forbiddenPaths: string[];
  };
  executionBudget: ExecutionBudget;
  outputDirectory: string;
  executor?: {
    adapterId: string;
    modelId?: string;
    maxInputBytes?: number;
    maxOutputBytes?: number;
    endpointType?: "serverless" | "custom_openai_compatible";
    baseUrlFromEnvironment?: "RUNPOD_BASE_URL";
    structuredOutputMode?: "json_schema" | "json_object";
    requestTimeoutMs?: number;
    maxOutputTokens?: number;
  };
  configuration?: {
    adaptiveExpansion?: { enabled: boolean; maxRetries: 0 | 1 };
    artifact?: { enabled: boolean };
    publication?: { adapterId: string; enabled: boolean };
  };
}

export interface OperatorInspectResult {
  schemaVersion: typeof OPERATOR_INSPECT_RESULT_VERSION;
  status: "ready" | "needs_input" | "rejected" | "failed";
  repository: { repositoryId: string; commitSha: string; clean: boolean };
  symbolResolution: SymbolResolutionResult;
  workspacePreview?: {
    manifestHash: string;
    selectedFiles: string[];
    selectedSymbols: string[];
    selectedTests: string[];
    compressionRatio: number | null;
  };
  authority: {
    valid: boolean;
    readablePathCount: number;
    allowedChangePathCount: number;
    forbiddenPathCount: number;
  };
  executionBudget: ExecutionBudget;
  phases: OperatorWorkflowPhaseResult[];
  diagnostics: OperatorDiagnostic[];
}

export interface OperatorExecuteResult {
  schemaVersion: typeof OPERATOR_EXECUTE_RESULT_VERSION;
  status: "completed" | "needs_human_review" | "rejected" | "failed" | "aborted";
  runDirectoryId?: string;
  artifactId?: string;
  nextAction: string;
  phases: OperatorWorkflowPhaseResult[];
  diagnostics: OperatorDiagnostic[];
}

export interface OperatorPublicationPreviewRequest {
  runDirectory: string;
  repositoryLocalPath: string;
  repository: { owner: string; name: string; remoteName?: string };
  configuration: Record<string, unknown>;
  adapterId: string;
  abortSignal?: AbortSignal;
}

export interface OperatorPublishRequest extends OperatorPublicationPreviewRequest {
  execute: boolean;
  confirmArtifactId?: string;
  confirmHumanReview?: boolean;
}

export interface OperatorPublishResult {
  schemaVersion: typeof OPERATOR_PUBLICATION_RESULT_VERSION;
  status: "validated" | "published" | "already_published" | "rejected" | "failed" | "aborted";
  runDirectoryId?: string;
  artifactId?: string;
  publication?: DraftPrPublishResult;
  phases: OperatorWorkflowPhaseResult[];
  diagnostics: OperatorDiagnostic[];
}

export type OperatorPublicationPreviewResult = OperatorPublishResult;

export interface OperatorRunStateManifest {
  schemaVersion: typeof OPERATOR_RUN_STATE_VERSION;
  runDirectoryId: string;
  requestHash: string;
  repositoryId: string;
  commitSha: string;
  completedPhases: OperatorWorkflowPhase[];
  outputFiles: { path: string; sha256: string }[];
  terminalStatus: "completed" | "needs_human_review" | "rejected" | "failed" | "aborted";
}

export interface OperatorExecutionAdapter {
  preflightConfiguration?(request: OperatorWorkflowRequest): Promise<{
    ready: boolean;
    diagnosticCodes: string[];
  }>;
  execute(input: {
    request: OperatorWorkflowRequest;
    inspectResult: OperatorInspectResult;
    workspaceManifest: ELiteWorkspaceManifest;
    abortSignal?: AbortSignal;
  }): Promise<{
    runResult: RunBoundedTaskResult;
    mutationSet: CanonicalMutationSet;
    runtimeEvents?: unknown[];
  }>;
}

export interface OperatorPublicationAdapter {
  publish(input: {
    artifact: DraftPrArtifactPackage;
    mutation: CanonicalMutationSet;
    repositoryLocalPath: string;
    repository: { owner: string; name: string; remoteName?: string };
    sourceRepository: { repositoryId: string; commitSha: string };
    configuration: Record<string, unknown>;
    mode: "dry_run" | "execute";
    abortSignal?: AbortSignal;
  }): Promise<DraftPrPublishResult>;
}

export interface BoundedOperatorWorkflow {
  inspect(request: OperatorWorkflowRequest): Promise<OperatorInspectResult>;
  execute(
    request: OperatorWorkflowRequest,
    abortSignal?: AbortSignal,
    options?: { executeProvider?: boolean }
  ): Promise<OperatorExecuteResult>;
  preparePublication(request: OperatorPublicationPreviewRequest): Promise<OperatorPublishResult>;
  publish(request: OperatorPublishRequest): Promise<OperatorPublishResult>;
}

export type OperatorWorkflowDependencies = {
  resolver?: SymbolResolver;
  workspaceBuilder?: WorkspaceBuilder;
  executionAdapters?: Readonly<Record<string, OperatorExecutionAdapter>>;
  publicationAdapters?: Readonly<Record<string, OperatorPublicationAdapter>>;
};

const exec = promisify(execFile);
const FULL_SHA = /^[0-9a-f]{40}$/;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;
const SECRET_KEY = /(?:token|secret|password|authorization|private.?key|credential)/i;
const SAFE_BUDGET_KEYS = new Set([
  "maxOutputTokens", "inputTokenLimit", "outputTokenLimit"
]);
const REQUEST_KEYS = new Set([
  "schemaVersion", "repository", "task", "authority", "executionBudget",
  "outputDirectory", "configuration", "executor"
]);

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function freezeClone<T>(value: T): T {
  return deepFreeze(structuredClone(value));
}

function diagnostic(
  code: string,
  phase: OperatorWorkflowPhase,
  severity: OperatorDiagnostic["severity"] = "error",
  remediation?: string
): OperatorDiagnostic {
  return deepFreeze({ code, phase, severity, message: code, ...(remediation ? { remediation } : {}) });
}

function phase(
  name: OperatorWorkflowPhase,
  status: OperatorWorkflowPhaseResult["status"],
  codes: string[] = [],
  artifactReferences?: string[]
): OperatorWorkflowPhaseResult {
  return deepFreeze({
    phase: name,
    status,
    diagnosticCodes: [...new Set(codes)].sort(),
    ...(artifactReferences ? { artifactReferences: [...artifactReferences].sort() } : {})
  });
}

function normalizeScope(value: string): string {
  return canonicalizeRepositoryRelativePath(value.replace(/\/\*\*$/, ""));
}

function containsScope(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

function hasSecretKey(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasSecretKey);
  return Object.entries(value).some(([key, child]) =>
    (!SAFE_BUDGET_KEYS.has(key) && SECRET_KEY.test(key)) || hasSecretKey(child)
  );
}

export function validateOperatorWorkflowRequest(input: unknown): OperatorWorkflowRequest {
  if (input === null || typeof input !== "object" || Array.isArray(input)) throw new TypeError("OPERATOR_CONFIG_INVALID");
  const raw = input as Record<string, unknown>;
  if (Object.keys(raw).some((key) => !REQUEST_KEYS.has(key)) || hasSecretKey(raw)) {
    throw new TypeError("OPERATOR_CONFIG_INVALID");
  }
  const request = structuredClone(input) as OperatorWorkflowRequest;
  if (
    request.schemaVersion !== OPERATOR_WORKFLOW_REQUEST_VERSION ||
    !SAFE_ID.test(request.repository?.repositoryId ?? "") ||
    !FULL_SHA.test(request.repository?.expectedCommitSha ?? "") ||
    typeof request.repository?.localPath !== "string" ||
    typeof request.outputDirectory !== "string" ||
    !SAFE_ID.test(request.task?.taskId ?? "") ||
    typeof request.task?.summary !== "string" ||
    request.task.summary.trim().length === 0 ||
    !Array.isArray(request.task.targetSymbols) ||
    request.task.targetSymbols.length === 0 ||
    request.task.targetSymbols.some((value) => typeof value !== "string" || value.length === 0)
  ) {
    throw new TypeError("OPERATOR_CONFIG_INVALID");
  }
  validateExecutionBudget(request.executionBudget);
  request.authority.readablePaths = [...new Set(request.authority.readablePaths.map(normalizeScope))].sort();
  request.authority.allowedChangePaths = [...new Set(request.authority.allowedChangePaths.map(normalizeScope))].sort();
  request.authority.forbiddenPaths = [...new Set(request.authority.forbiddenPaths.map(normalizeScope))].sort();
  request.task.candidatePaths = request.task.candidatePaths === undefined
    ? undefined
    : [...new Set(request.task.candidatePaths.map(canonicalizeRepositoryRelativePath))].sort();
  if (
    request.authority.readablePaths.length === 0 ||
    request.authority.allowedChangePaths.length === 0 ||
    request.authority.allowedChangePaths.some((entry) =>
      !containsScope(request.authority.readablePaths, entry) ||
      containsScope(request.authority.forbiddenPaths, entry)
    )
  ) {
    throw new TypeError("OPERATOR_CONFIG_INVALID");
  }
  if (
    request.configuration?.adaptiveExpansion !== undefined &&
    (typeof request.configuration.adaptiveExpansion.enabled !== "boolean" ||
      ![0, 1].includes(request.configuration.adaptiveExpansion.maxRetries))
  ) {
    throw new TypeError("OPERATOR_CONFIG_INVALID");
  }
  if (
    request.executor !== undefined &&
    (
      Object.keys(request.executor).some((key) =>
        ![
          "adapterId", "modelId", "maxInputBytes", "maxOutputBytes",
          "endpointType", "baseUrlFromEnvironment", "structuredOutputMode",
          "requestTimeoutMs", "maxOutputTokens"
        ].includes(key)
      ) ||
      !SAFE_ID.test(request.executor.adapterId ?? "") ||
      (request.executor.modelId !== undefined &&
        (typeof request.executor.modelId !== "string" || request.executor.modelId.trim().length === 0)) ||
      (request.executor.maxInputBytes !== undefined &&
        (!Number.isSafeInteger(request.executor.maxInputBytes) || request.executor.maxInputBytes <= 0)) ||
      (request.executor.maxOutputBytes !== undefined &&
        (!Number.isSafeInteger(request.executor.maxOutputBytes) || request.executor.maxOutputBytes <= 0)) ||
      (request.executor.adapterId === "production-coding-executor" &&
        (typeof request.executor.modelId !== "string" || request.executor.modelId.trim().length === 0)) ||
      (request.executor.adapterId === "runpod-coding-executor" &&
        (
          typeof request.executor.modelId !== "string" ||
          request.executor.modelId.trim().length === 0 ||
          !["serverless", "custom_openai_compatible"].includes(
            request.executor.endpointType ?? ""
          ) ||
          !["json_schema", "json_object"].includes(
            request.executor.structuredOutputMode ?? ""
          ) ||
          !Number.isSafeInteger(request.executor.requestTimeoutMs) ||
          request.executor.requestTimeoutMs! < 1 ||
          request.executor.requestTimeoutMs! > request.executionBudget.maxRuntimeMs ||
          !Number.isSafeInteger(request.executor.maxOutputTokens) ||
          request.executor.maxOutputTokens! < 1 ||
          (request.executor.endpointType === "custom_openai_compatible" &&
            request.executor.baseUrlFromEnvironment !== "RUNPOD_BASE_URL") ||
          (request.executor.endpointType === "serverless" &&
            request.executor.baseUrlFromEnvironment !== undefined)
        ))
    )
  ) {
    throw new TypeError("OPERATOR_CONFIG_INVALID");
  }
  return freezeClone(request);
}

function sanitizedRequest(request: OperatorWorkflowRequest): unknown {
  return {
    ...request,
    repository: {
      repositoryId: request.repository.repositoryId,
      expectedCommitSha: request.repository.expectedCommitSha
    },
    outputDirectory: "."
  };
}

async function git(localPath: string, args: string[]): Promise<string> {
  const result = await exec("git", args, {
    cwd: localPath,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" }
  });
  return result.stdout.trim();
}

function sha256(content: string): string {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

async function atomicWrite(root: string, relative: string, content: string): Promise<void> {
  const target = path.join(root, ...relative.split("/"));
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.tmp-${randomUUID()}`;
  await writeFile(temporary, content, { encoding: "utf8", flag: "wx" });
  await rename(temporary, target);
}

function stableJson(value: unknown): string {
  return `${canonicalizeJson(value)}\n`;
}

function summaryMarkdown(input: {
  request: OperatorWorkflowRequest;
  inspect: OperatorInspectResult;
  run: RunBoundedTaskResult;
  artifact?: DraftPrArtifactPackage;
  nextAction: string;
}): string {
  const manifest = input.inspect.workspacePreview;
  const changed = input.artifact?.changes.changedFiles.map((entry) => `- ${entry.path}`) ?? ["- None"];
  return [
    "# Operator Run Summary", "",
    "## Task", "", input.request.task.summary, "",
    "## Repository Snapshot", "", `- Repository: ${input.request.repository.repositoryId}`,
    `- Commit: ${input.request.repository.expectedCommitSha}`, "",
    "## Initial Workspace", "",
    `- Files: ${manifest?.selectedFiles.length ?? 0}`,
    `- Symbols: ${manifest?.selectedSymbols.length ?? 0}`,
    `- Tests: ${manifest?.selectedTests.length ?? 0}`, "",
    "## Adaptive Expansion", "",
    `- Enabled: ${input.request.configuration?.adaptiveExpansion?.enabled === true}`,
    `- Completed: ${input.run.adaptiveExpansion?.completed === true}`, "",
    "## Execution Outcome", "", `- Decision: ${input.run.decision}`, `- Route: ${input.run.route}`, "",
    "## Verification", "", `- Status: ${input.run.verifierResult?.decision ?? "unavailable"}`, "",
    "## Governance", "", `- Outcome: ${input.artifact?.governance.outcome ?? input.run.route}`, "",
    "## Execution Budget", "", `- Exceeded: ${input.run.executionBudget?.exceeded === true}`, "",
    "## Changed Files", "", ...changed, "",
    "## Draft PR Artifact", "", `- ID: ${input.artifact?.artifactId ?? "unavailable"}`, "",
    "## Next Operator Action", "", input.nextAction, "",
    "## Diagnostics", "", ...(input.run.failure ? [`- ${input.run.failure.code}`] : ["- None"]), ""
  ].join("\n");
}

export class DefaultBoundedOperatorWorkflow implements BoundedOperatorWorkflow {
  private readonly resolver: SymbolResolver;
  private readonly workspaceBuilder: WorkspaceBuilder;
  private readonly executionAdapters: Readonly<Record<string, OperatorExecutionAdapter>>;
  private readonly publicationAdapters: Readonly<Record<string, OperatorPublicationAdapter>>;

  constructor(dependencies: OperatorWorkflowDependencies = {}) {
    this.resolver = dependencies.resolver ?? new TypeScriptJavaScriptSymbolResolver();
    this.workspaceBuilder = dependencies.workspaceBuilder ?? new ELiteWorkspaceBuilder();
    this.executionAdapters = dependencies.executionAdapters ?? {};
    this.publicationAdapters = dependencies.publicationAdapters ?? {};
  }

  async inspect(rawRequest: OperatorWorkflowRequest): Promise<OperatorInspectResult> {
    let request: OperatorWorkflowRequest;
    try {
      request = validateOperatorWorkflowRequest(rawRequest);
    } catch {
      return deepFreeze({
        schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
        status: "rejected",
        repository: { repositoryId: "", commitSha: "", clean: false },
        symbolResolution: {
          status: "not_found",
          query: { name: "", readablePaths: [], forbiddenPaths: [] },
          matches: [],
          diagnostics: []
        },
        authority: { valid: false, readablePathCount: 0, allowedChangePathCount: 0, forbiddenPathCount: 0 },
        executionBudget: rawRequest?.executionBudget ?? DEFAULT_EXECUTION_BUDGET,
        phases: [phase("inspect", "rejected", ["OPERATOR_CONFIG_INVALID"]), phase("workspace", "skipped")],
        diagnostics: [diagnostic("OPERATOR_CONFIG_INVALID", "inspect")]
      }) as OperatorInspectResult;
    }
    const authority = {
      valid: true,
      readablePathCount: request.authority.readablePaths.length,
      allowedChangePathCount: request.authority.allowedChangePaths.length,
      forbiddenPathCount: request.authority.forbiddenPaths.length
    };
    try {
      const head = await git(request.repository.localPath, ["rev-parse", "HEAD"]);
      const clean = (await git(request.repository.localPath, ["status", "--porcelain=v1", "--untracked-files=all"])) === "";
      if (head !== request.repository.expectedCommitSha) {
        return deepFreeze({
          schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
          status: "rejected",
          repository: { repositoryId: request.repository.repositoryId, commitSha: head, clean },
          symbolResolution: {
            status: "not_found",
            query: { name: request.task.targetSymbols[0], readablePaths: request.authority.readablePaths, forbiddenPaths: request.authority.forbiddenPaths },
            matches: [],
            diagnostics: []
          },
          authority,
          executionBudget: request.executionBudget,
          phases: [phase("inspect", "rejected", ["OPERATOR_COMMIT_MISMATCH"]), phase("workspace", "skipped")],
          diagnostics: [diagnostic("OPERATOR_COMMIT_MISMATCH", "inspect")]
        });
      }
      if (!clean) {
        return deepFreeze({
          schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
          status: "rejected",
          repository: { repositoryId: request.repository.repositoryId, commitSha: head, clean },
          symbolResolution: {
            status: "not_found",
            query: { name: request.task.targetSymbols[0], readablePaths: request.authority.readablePaths, forbiddenPaths: request.authority.forbiddenPaths },
            matches: [],
            diagnostics: []
          },
          authority,
          executionBudget: request.executionBudget,
          phases: [phase("inspect", "rejected", ["OPERATOR_WORKTREE_DIRTY"]), phase("workspace", "skipped")],
          diagnostics: [diagnostic("OPERATOR_WORKTREE_DIRTY", "inspect")]
        });
      }
      const repository = {
        repositoryId: request.repository.repositoryId,
        commitSha: head,
        rootPath: request.repository.localPath
      };
      const resolutions = [];
      for (const name of request.task.targetSymbols) {
        resolutions.push(await this.resolver.resolveSymbol(repository, {
          name,
          candidatePaths: request.task.candidatePaths,
          readablePaths: request.authority.readablePaths,
          forbiddenPaths: request.authority.forbiddenPaths
        }));
      }
      const rejected = resolutions.find((entry) => entry.status !== "resolved");
      if (rejected) {
        const code = rejected.status === "ambiguous"
          ? "OPERATOR_SYMBOL_AMBIGUOUS"
          : rejected.status === "outside_scope"
            ? "OPERATOR_AUTHORITY_VIOLATION"
            : "OPERATOR_SYMBOL_NOT_FOUND";
        return deepFreeze({
          schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
          status: rejected.status === "ambiguous" ? "needs_input" : "rejected",
          repository: { repositoryId: request.repository.repositoryId, commitSha: head, clean },
          symbolResolution: rejected,
          authority,
          executionBudget: request.executionBudget,
          phases: [phase("inspect", "rejected", [code]), phase("workspace", "skipped")],
          diagnostics: [diagnostic(code, "inspect")]
        });
      }
      const primary = resolutions[0];
      const workspace = await this.workspaceBuilder.build({
        repository,
        taskContract: {
          taskId: request.task.taskId,
          objectiveHash: hashCanonicalJson({ summary: request.task.summary }),
          allowedChangeFiles: request.authority.allowedChangePaths,
          forbiddenFiles: request.authority.forbiddenPaths
        },
        symbolQuery: primary.query,
        resolver: this.resolver,
        authority: {
          readablePaths: request.authority.readablePaths,
          forbiddenPaths: request.authority.forbiddenPaths
        },
        executionBudget: request.executionBudget,
        workspaceBudget: {
          maxFiles: Math.max(1, Math.min(1000, request.executionBudget.maxToolCalls * 4 || 1)),
          maxSymbols: 1000,
          maxEvidenceEdges: 4000
        }
      });
      if (workspace.status !== "built" || workspace.manifest === null) {
        return deepFreeze({
          schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
          status: "rejected",
          repository: { repositoryId: request.repository.repositoryId, commitSha: head, clean },
          symbolResolution: primary,
          authority,
          executionBudget: request.executionBudget,
          phases: [phase("inspect", "completed"), phase("workspace", "rejected", ["OPERATOR_WORKSPACE_BUILD_FAILED"])],
          diagnostics: [diagnostic("OPERATOR_WORKSPACE_BUILD_FAILED", "workspace")]
        });
      }
      const adapterId = request.executor?.adapterId ?? "fixture";
      const configurationPreflight = this.executionAdapters[adapterId]?.preflightConfiguration;
      if (configurationPreflight) {
        const checked = await configurationPreflight.call(
          this.executionAdapters[adapterId],
          request
        );
        if (!checked.ready) {
          const codes = [...new Set(checked.diagnosticCodes)].sort();
          return deepFreeze({
            schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
            status: "rejected",
            repository: {
              repositoryId: request.repository.repositoryId,
              commitSha: head,
              clean
            },
            symbolResolution: primary,
            workspacePreview: {
              manifestHash: workspace.manifest.manifestHash,
              selectedFiles: workspace.manifest.selectedFiles,
              selectedSymbols: workspace.manifest.selectedSymbols
                .map((entry) => entry.name)
                .sort(),
              selectedTests: workspace.manifest.selectedTests,
              compressionRatio: workspace.manifest.workspaceCompressionRatio
            },
            authority,
            executionBudget: request.executionBudget,
            phases: [
              phase("inspect", "rejected", codes),
              phase("workspace", "completed", [], ["workspace-manifest.json"])
            ],
            diagnostics: codes.map((code) => diagnostic(code, "inspect"))
          });
        }
      }
      return deepFreeze({
        schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
        status: "ready",
        repository: { repositoryId: request.repository.repositoryId, commitSha: head, clean },
        symbolResolution: primary,
        workspacePreview: {
          manifestHash: workspace.manifest.manifestHash,
          selectedFiles: workspace.manifest.selectedFiles,
          selectedSymbols: workspace.manifest.selectedSymbols.map((entry) => entry.name).sort(),
          selectedTests: workspace.manifest.selectedTests,
          compressionRatio: workspace.manifest.workspaceCompressionRatio
        },
        authority,
        executionBudget: request.executionBudget,
        phases: [phase("inspect", "completed"), phase("workspace", "completed", [], ["workspace-manifest.json"])],
        diagnostics: []
      });
    } catch {
      return deepFreeze({
        schemaVersion: OPERATOR_INSPECT_RESULT_VERSION,
        status: "failed",
        repository: { repositoryId: request.repository.repositoryId, commitSha: request.repository.expectedCommitSha, clean: false },
        symbolResolution: {
          status: "not_found",
          query: { name: request.task.targetSymbols[0], readablePaths: request.authority.readablePaths, forbiddenPaths: request.authority.forbiddenPaths },
          matches: [],
          diagnostics: []
        },
        authority,
        executionBudget: request.executionBudget,
        phases: [phase("inspect", "failed", ["OPERATOR_REPOSITORY_MISMATCH"]), phase("workspace", "skipped")],
        diagnostics: [diagnostic("OPERATOR_REPOSITORY_MISMATCH", "inspect")]
      });
    }
  }

  async execute(
    rawRequest: OperatorWorkflowRequest,
    abortSignal?: AbortSignal,
    options: { executeProvider?: boolean } = {}
  ): Promise<OperatorExecuteResult> {
    let request: OperatorWorkflowRequest;
    try { request = validateOperatorWorkflowRequest(rawRequest); } catch {
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "rejected",
        nextAction: "Fix the operator configuration.",
        phases: [phase("inspect", "rejected", ["OPERATOR_CONFIG_INVALID"])],
        diagnostics: [diagnostic("OPERATOR_CONFIG_INVALID", "inspect")]
      });
    }
    if (abortSignal?.aborted) return this.abortedExecute();
    const inspected = await this.inspect(request);
    if (inspected.status !== "ready" || inspected.workspacePreview === undefined) {
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "rejected",
        nextAction: "Resolve inspect diagnostics before running.",
        phases: [...inspected.phases, phase("execution", "skipped")],
        diagnostics: inspected.diagnostics
      });
    }
    const adapterId = request.executor?.adapterId ?? "fixture";
    if (
      ["production-coding-executor", "runpod-coding-executor"].includes(adapterId) &&
      options.executeProvider !== true
    ) {
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "rejected",
        nextAction: "Repeat with explicit provider execution confirmation.",
        phases: [...inspected.phases, phase("execution", "rejected", [
          "OPERATOR_PROVIDER_CONFIRMATION_REQUIRED"
        ])],
        diagnostics: [diagnostic("OPERATOR_PROVIDER_CONFIRMATION_REQUIRED", "execution")]
      });
    }
    const executor = this.executionAdapters[adapterId];
    if (!executor) {
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "failed",
        nextAction: "Configure an available executor adapter.",
        phases: [...inspected.phases, phase("execution", "failed", ["OPERATOR_EXECUTOR_ADAPTER_NOT_FOUND"])],
        diagnostics: [diagnostic("OPERATOR_EXECUTOR_ADAPTER_NOT_FOUND", "execution")]
      });
    }
    const workspaceBuild = await this.workspaceBuilder.build({
      repository: {
        repositoryId: request.repository.repositoryId,
        commitSha: request.repository.expectedCommitSha,
        rootPath: request.repository.localPath
      },
      taskContract: {
        taskId: request.task.taskId,
        objectiveHash: hashCanonicalJson({ summary: request.task.summary }),
        allowedChangeFiles: request.authority.allowedChangePaths,
        forbiddenFiles: request.authority.forbiddenPaths
      },
      symbolQuery: inspected.symbolResolution.query,
      resolver: this.resolver,
      authority: {
        readablePaths: request.authority.readablePaths,
        forbiddenPaths: request.authority.forbiddenPaths
      },
      executionBudget: request.executionBudget,
      workspaceBudget: { maxFiles: 1000, maxSymbols: 1000, maxEvidenceEdges: 4000 }
    });
    if (workspaceBuild.manifest === null) {
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "rejected",
        nextAction: "Resolve workspace diagnostics.",
        phases: [...inspected.phases, phase("execution", "skipped")],
        diagnostics: [diagnostic("OPERATOR_WORKSPACE_BUILD_FAILED", "workspace")]
      });
    }
    let execution: Awaited<ReturnType<OperatorExecutionAdapter["execute"]>>;
    try {
      execution = await executor.execute({
        request,
        inspectResult: inspected,
        workspaceManifest: workspaceBuild.manifest,
        abortSignal
      });
    } catch (error) {
      const executorCode = !abortSignal?.aborted &&
        error !== null &&
        typeof error === "object" &&
        "code" in error &&
        typeof error.code === "string" &&
        (error.code.startsWith("EXECUTOR_") || error.code.startsWith("RUNPOD_"))
        ? error.code
        : null;
      const code = abortSignal?.aborted
        ? "OPERATOR_ABORTED"
        : executorCode ?? "OPERATOR_EXECUTION_FAILED";
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: abortSignal?.aborted ? "aborted" : "failed",
        nextAction: abortSignal?.aborted ? "Run aborted; inspect diagnostics before retry." : "Inspect execution diagnostics.",
        phases: [...inspected.phases, phase("execution", abortSignal?.aborted ? "aborted" : "failed", [
          code
        ])],
        diagnostics: [diagnostic(code, "execution")]
      });
    }
    const run = execution.runResult;
    const artifact = run.draftPrArtifactPackage;
    const artifactValidation = artifact
      ? new DeterministicDraftPrArtifactValidator().validate(artifact)
      : null;
    const terminalStatus: OperatorExecuteResult["status"] =
      run.runControl?.aborted ? "aborted"
      : run.route === "human_review_required" || artifact?.governance.outcome === "needs_human_review"
        ? "needs_human_review"
        : run.decision === "bounded_task_completed" && artifact && artifactValidation?.valid ? "completed"
        : "failed";
    const verificationBlocked = run.verifierResult?.decision === "reject";
    const nextAction =
      terminalStatus === "completed" ? "Ready for publication dry-run."
      : terminalStatus === "needs_human_review" ? "Human review required before publication."
      : terminalStatus === "aborted" ? "Run aborted; review diagnostics before retry."
      : "Publication blocked because no valid artifact is available.";
    const phases = [
      ...inspected.phases,
      phase("execution", terminalStatus === "aborted" ? "aborted"
        : terminalStatus === "completed" || terminalStatus === "needs_human_review" ? "completed" : "failed",
        run.failure ? [run.failure.code] : []),
      phase("verification", run.verifierResult?.decision === "approve" || run.verifierResult?.decision === "needs_review" ? "completed" : "rejected"),
      phase("governance", artifact ? "completed" : "rejected"),
      phase("artifact", artifact && artifactValidation?.valid ? "completed" : "rejected",
        artifactValidation?.valid === false ? ["OPERATOR_ARTIFACT_INVALID"] : artifact ? [] : ["OPERATOR_ARTIFACT_UNAVAILABLE"],
        artifact ? ["draft-pr-artifact.json"] : undefined)
    ];
    const diagnostics = [
      ...(run.failure && terminalStatus !== "needs_human_review"
        ? [diagnostic(
            verificationBlocked ? "OPERATOR_VERIFICATION_BLOCKED" : "OPERATOR_EXECUTION_FAILED",
            verificationBlocked ? "verification" : "execution"
          )]
        : []),
      ...(artifactValidation?.valid === false ? [diagnostic("OPERATOR_ARTIFACT_INVALID", "artifact")] : []),
      ...(!artifact ? [diagnostic("OPERATOR_ARTIFACT_UNAVAILABLE", "artifact")] : [])
    ];
    const outputFiles: Record<string, string> = {
      "request.json": stableJson(sanitizedRequest(request)),
      "inspect-result.json": stableJson(inspected),
      "run-result.json": stableJson(run),
      "workspace-manifest.json": stableJson(workspaceBuild.manifest),
      "mutation-set.json": stableJson(execution.mutationSet),
      ...(artifact ? {
        "draft-pr-artifact.json": stableJson(artifact),
        "draft-pr-body.md": `${artifact.draftPr.body.trim()}\n`
      } : {}),
      ...(execution.runtimeEvents ? {
        "runtime-events.jsonl": execution.runtimeEvents.map((entry) => canonicalizeJson(entry)).join("\n") + "\n"
      } : {}),
      "run-summary.md": summaryMarkdown({ request, inspect: inspected, run, artifact, nextAction })
    };
    const requestHash = hashCanonicalJson(sanitizedRequest(request));
    const runDirectoryId = hashCanonicalJson({
      requestHash,
      repositoryId: request.repository.repositoryId,
      commitSha: request.repository.expectedCommitSha,
      artifactId: artifact?.artifactId ?? null
    });
    const state: OperatorRunStateManifest = {
      schemaVersion: OPERATOR_RUN_STATE_VERSION,
      runDirectoryId,
      requestHash,
      repositoryId: request.repository.repositoryId,
      commitSha: request.repository.expectedCommitSha,
      completedPhases: phases.filter((entry) => entry.status === "completed").map((entry) => entry.phase),
      outputFiles: Object.entries(outputFiles)
        .map(([filePath, content]) => ({ path: filePath, sha256: sha256(content) }))
        .sort((left, right) => left.path.localeCompare(right.path)),
      terminalStatus
    };
    try {
      await this.writeRunDirectory(request.outputDirectory, outputFiles, state);
    } catch (error) {
      const code = error instanceof Error && error.message === "OPERATOR_OUTPUT_EXISTS"
        ? "OPERATOR_OUTPUT_EXISTS"
        : "OPERATOR_OUTPUT_WRITE_FAILED";
      return deepFreeze({
        schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
        status: "failed",
        artifactId: artifact?.artifactId,
        nextAction: "Choose a new output directory.",
        phases: [...phases, phase("artifact", "failed", [code])],
        diagnostics: [diagnostic(code, "artifact")]
      });
    }
    return deepFreeze({
      schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
      status: terminalStatus,
      runDirectoryId,
      artifactId: artifact?.artifactId,
      nextAction,
      phases,
      diagnostics
    });
  }

  async preparePublication(request: OperatorPublicationPreviewRequest): Promise<OperatorPublishResult> {
    return this.publish({ ...request, execute: false });
  }

  async publish(request: OperatorPublishRequest): Promise<OperatorPublishResult> {
    if (request.abortSignal?.aborted) return this.abortedPublish();
    let loaded: Awaited<ReturnType<DefaultBoundedOperatorWorkflow["loadRunDirectory"]>>;
    try {
      loaded = await this.loadRunDirectory(request.runDirectory);
    } catch {
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: "rejected",
        phases: [phase("publication_preflight", "rejected", ["OPERATOR_RUN_OUTPUT_TAMPERED"]), phase("publication", "skipped")],
        diagnostics: [diagnostic("OPERATOR_RUN_OUTPUT_TAMPERED", "publication_preflight")]
      });
    }
    const adapter = this.publicationAdapters[request.adapterId];
    if (!adapter) {
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: "rejected",
        runDirectoryId: loaded.state.runDirectoryId,
        artifactId: loaded.artifact.artifactId,
        phases: [phase("publication_preflight", "rejected", ["OPERATOR_PUBLICATION_ADAPTER_NOT_FOUND"]), phase("publication", "skipped")],
        diagnostics: [diagnostic("OPERATOR_PUBLICATION_ADAPTER_NOT_FOUND", "publication_preflight")]
      });
    }
    const validation = new DeterministicDraftPrArtifactValidator().validate(loaded.artifact);
    if (!validation.valid) {
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: "rejected",
        runDirectoryId: loaded.state.runDirectoryId,
        artifactId: loaded.artifact.artifactId,
        phases: [phase("publication_preflight", "rejected", ["OPERATOR_ARTIFACT_INVALID"]), phase("publication", "skipped")],
        diagnostics: [diagnostic("OPERATOR_ARTIFACT_INVALID", "publication_preflight")]
      });
    }
    if (
      request.execute &&
      request.confirmArtifactId !== loaded.artifact.artifactId
    ) {
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: "rejected",
        runDirectoryId: loaded.state.runDirectoryId,
        artifactId: loaded.artifact.artifactId,
        phases: [phase("publication_preflight", "rejected", ["OPERATOR_ARTIFACT_CONFIRMATION_MISMATCH"]), phase("publication", "skipped")],
        diagnostics: [diagnostic("OPERATOR_ARTIFACT_CONFIRMATION_MISMATCH", "publication_preflight")]
      });
    }
    if (
      request.execute &&
      loaded.artifact.governance.outcome === "needs_human_review" &&
      request.confirmHumanReview !== true
    ) {
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: "rejected",
        runDirectoryId: loaded.state.runDirectoryId,
        artifactId: loaded.artifact.artifactId,
        phases: [phase("publication_preflight", "rejected", ["OPERATOR_HUMAN_REVIEW_CONFIRMATION_REQUIRED"]), phase("publication", "skipped")],
        diagnostics: [diagnostic("OPERATOR_HUMAN_REVIEW_CONFIRMATION_REQUIRED", "publication_preflight")]
      });
    }
    let publication: DraftPrPublishResult;
    try {
      publication = await adapter.publish({
        artifact: loaded.artifact,
        mutation: loaded.mutation,
        repositoryLocalPath: request.repositoryLocalPath,
        repository: request.repository,
        sourceRepository: {
          repositoryId: loaded.state.repositoryId,
          commitSha: loaded.state.commitSha
        },
        configuration: request.configuration,
        mode: request.execute ? "execute" : "dry_run",
        abortSignal: request.abortSignal
      });
    } catch {
      const aborted = request.abortSignal?.aborted === true;
      return deepFreeze({
        schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
        status: aborted ? "aborted" : "failed",
        runDirectoryId: loaded.state.runDirectoryId,
        artifactId: loaded.artifact.artifactId,
        phases: [
          phase("publication_preflight", "completed"),
          phase("publication", aborted ? "aborted" : "failed", [
            aborted ? "OPERATOR_ABORTED" : "OPERATOR_PUBLICATION_REJECTED"
          ])
        ],
        diagnostics: [diagnostic(
          aborted ? "OPERATOR_ABORTED" : "OPERATOR_PUBLICATION_REJECTED",
          "publication"
        )]
      });
    }
    const mappedStatus = publication.status;
    return deepFreeze({
      schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
      status: mappedStatus,
      runDirectoryId: loaded.state.runDirectoryId,
      artifactId: loaded.artifact.artifactId,
      publication,
      phases: [
        phase("publication_preflight",
          publication.status === "rejected" ? "rejected" : publication.status === "aborted" ? "aborted" : "completed",
          publication.diagnostics.filter((entry) => entry.phase === "preflight").map((entry) => entry.code)),
        phase("publication",
          publication.status === "validated" ? "skipped"
          : publication.status === "published" || publication.status === "already_published" ? "completed"
          : publication.status === "aborted" ? "aborted" : "failed",
          publication.diagnostics.map((entry) => entry.code),
          ["draft-pr-publishing-result.json"])
      ],
      diagnostics: publication.diagnostics.map((entry) =>
        diagnostic(
          publication.status === "rejected" ? "OPERATOR_PUBLICATION_REJECTED" : entry.code,
          entry.phase === "preflight" ? "publication_preflight" : "publication",
          entry.severity
        )
      )
    });
  }

  private abortedExecute(): OperatorExecuteResult {
    return deepFreeze({
      schemaVersion: OPERATOR_EXECUTE_RESULT_VERSION,
      status: "aborted",
      nextAction: "Run aborted before execution.",
      phases: [phase("execution", "aborted", ["OPERATOR_ABORTED"])],
      diagnostics: [diagnostic("OPERATOR_ABORTED", "execution")]
    });
  }

  private abortedPublish(): OperatorPublishResult {
    return deepFreeze({
      schemaVersion: OPERATOR_PUBLICATION_RESULT_VERSION,
      status: "aborted",
      phases: [phase("publication_preflight", "aborted", ["OPERATOR_ABORTED"]), phase("publication", "skipped")],
      diagnostics: [diagnostic("OPERATOR_ABORTED", "publication_preflight")]
    });
  }

  private async writeRunDirectory(
    outputDirectory: string,
    files: Record<string, string>,
    state: OperatorRunStateManifest
  ): Promise<void> {
    try {
      await access(outputDirectory);
      throw new Error("OPERATOR_OUTPUT_EXISTS");
    } catch (error) {
      if (error instanceof Error && error.message === "OPERATOR_OUTPUT_EXISTS") throw error;
    }
    const parent = path.dirname(outputDirectory);
    await mkdir(parent, { recursive: true });
    const temporary = path.join(parent, `.operator-${randomUUID()}`);
    await mkdir(temporary, { recursive: false });
    try {
      for (const [relative, content] of Object.entries(files).sort(([left], [right]) => left.localeCompare(right))) {
        await atomicWrite(temporary, relative, content);
      }
      await atomicWrite(temporary, "run-state.json", stableJson(state));
      await rename(temporary, outputDirectory);
    } catch (error) {
      await rm(temporary, { recursive: true, force: true });
      throw error;
    }
  }

  private async loadRunDirectory(runDirectory: string): Promise<{
    state: OperatorRunStateManifest;
    artifact: DraftPrArtifactPackage;
    mutation: CanonicalMutationSet;
  }> {
    const state = JSON.parse(await readFile(path.join(runDirectory, "run-state.json"), "utf8")) as OperatorRunStateManifest;
    if (state.schemaVersion !== OPERATOR_RUN_STATE_VERSION) throw new Error("tampered");
    for (const entry of state.outputFiles) {
      const canonical = canonicalizeRepositoryRelativePath(entry.path);
      if (canonical !== entry.path) throw new Error("tampered");
      const content = await readFile(path.join(runDirectory, ...canonical.split("/")), "utf8");
      if (sha256(content) !== entry.sha256) throw new Error("tampered");
    }
    const request = JSON.parse(await readFile(path.join(runDirectory, "request.json"), "utf8"));
    if (hashCanonicalJson(request) !== state.requestHash) throw new Error("tampered");
    const artifact = JSON.parse(await readFile(path.join(runDirectory, "draft-pr-artifact.json"), "utf8")) as DraftPrArtifactPackage;
    const mutation = JSON.parse(await readFile(path.join(runDirectory, "mutation-set.json"), "utf8")) as CanonicalMutationSet;
    if (
      artifact.repository.repositoryId !== state.repositoryId ||
      artifact.repository.commitSha !== state.commitSha ||
      mutation.mutationSetHash !== artifact.provenance.mutationSetHash
    ) throw new Error("tampered");
    return { state, artifact, mutation };
  }
}
