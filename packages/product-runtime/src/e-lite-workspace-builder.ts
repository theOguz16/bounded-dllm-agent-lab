import { readdir, realpath } from "node:fs/promises";
import path from "node:path";

import { hashCanonicalJson } from "./agent-event-ledger.js";
import {
  BudgetExceededError,
  InMemoryBudgetTracker,
  validateExecutionBudget,
  type ExecutionBudget
} from "./execution-budget.js";
import type { BoundedTaskContract } from "./governed-workspace.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";
import type {
  RepositorySnapshot,
  ResolvedSymbol,
  SymbolQuery,
  SymbolResolutionDiagnostic,
  SymbolResolver
} from "./symbol-resolver.js";

export const E_LITE_WORKSPACE_MANIFEST_VERSION = "bounded.e-lite-workspace/v1" as const;
export const E_LITE_WORKSPACE_BUILDER_VERSION = "bounded.e-lite-workspace-builder/v1" as const;

export type WorkspaceSelectionReasonCode =
  | "TASK_TARGET"
  | "DECLARATION"
  | "DIRECT_DEPENDENCY"
  | "REFERENCING_TEST"
  | "REQUIRED_CONFIG"
  | "SHARED_TYPE";

export interface WorkspaceBuilderBudget {
  maxFiles: number;
  maxSymbols: number;
  maxEvidenceEdges: number;
}

export interface WorkspaceBuildAuthority {
  readablePaths: string[];
  forbiddenPaths: string[];
}

export interface WorkspaceBuildRequest {
  repository: RepositorySnapshot;
  taskContract: BoundedTaskContract;
  symbolQuery: SymbolQuery;
  resolver: SymbolResolver;
  authority: WorkspaceBuildAuthority;
  executionBudget: ExecutionBudget;
  workspaceBudget: WorkspaceBuilderBudget;
}

export interface WorkspaceSelectionReceipt {
  receiptId: string;
  filePath: string;
  reasonCode: Exclude<WorkspaceSelectionReasonCode, "TASK_TARGET">;
  parentSelection: string;
  selectionDepth: 0 | 1;
  symbolIds: string[];
  receiptHash: string;
}

export interface WorkspaceEvidenceEdge {
  edgeId: string;
  from: string;
  to: string;
  reasonCode: WorkspaceSelectionReasonCode;
  selectionDepth: 0 | 1;
}

export interface WorkspaceExcludedCandidate {
  candidate: string;
  reasonCode: string;
}

export interface ELiteWorkspaceManifest {
  schemaVersion: typeof E_LITE_WORKSPACE_MANIFEST_VERSION;
  builderVersion: typeof E_LITE_WORKSPACE_BUILDER_VERSION;
  repositoryId: string;
  commitSha: string;
  taskId: string;
  objectiveHash: string;
  targetSymbol: ResolvedSymbol;
  selectedFiles: string[];
  selectedSymbols: ResolvedSymbol[];
  selectedTests: string[];
  workspaceSummary: {
    files: string[];
    symbols: string[];
    dependencyChain: string[];
    tests: string[];
  };
  evidenceReceipts: WorkspaceSelectionReceipt[];
  evidenceGraph: WorkspaceEvidenceEdge[];
  excludedCandidates: WorkspaceExcludedCandidate[];
  diagnostics: SymbolResolutionDiagnostic[];
  authority: {
    readablePaths: string[];
    forbiddenPaths: string[];
    changeAuthoritySource: "task_contract";
    taskAllowedChangeFilesHash: string;
  };
  budget: WorkspaceBuilderBudget;
  executionBudgetHash: string;
  repositorySourceFileCount: number;
  workspaceCompressionRatio: number;
  manifestHash: string;
}

export interface WorkspaceBuildDiagnostic {
  code:
    | "WORKSPACE_TARGET_NOT_FOUND"
    | "WORKSPACE_AMBIGUOUS_SYMBOL"
    | "WORKSPACE_BUDGET_EXCEEDED"
    | "WORKSPACE_OUTSIDE_SCOPE"
    | "WORKSPACE_SELECTION_EMPTY"
    | "WORKSPACE_BUILD_INVALID";
  severity: "warning" | "error";
  message: string;
}

export interface WorkspaceBuildResult {
  status: "built" | "not_built";
  manifest: ELiteWorkspaceManifest | null;
  diagnostics: WorkspaceBuildDiagnostic[];
}

export interface WorkspaceBuilder {
  build(request: WorkspaceBuildRequest): Promise<WorkspaceBuildResult>;
}

type CandidateSelection = {
  filePath: string;
  reasonCode: Exclude<WorkspaceSelectionReasonCode, "TASK_TARGET">;
  parentSelection: string;
  selectionDepth: 0 | 1;
  symbolIds: string[];
};

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"]);
const IGNORED_DIRECTORIES = new Set([".git", "node_modules", "dist", "build", "coverage", "reports"]);
const REASON_PRIORITY: Readonly<Record<CandidateSelection["reasonCode"], number>> = Object.freeze({
  DECLARATION: 1,
  DIRECT_DEPENDENCY: 2,
  REFERENCING_TEST: 3,
  REQUIRED_CONFIG: 4,
  SHARED_TYPE: 5
});

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function cloneFreeze<T>(value: T): T {
  return deepFreeze(structuredClone(value));
}

function finish(
  status: WorkspaceBuildResult["status"],
  manifest: ELiteWorkspaceManifest | null,
  diagnostics: WorkspaceBuildDiagnostic[]
): WorkspaceBuildResult {
  return cloneFreeze({ status, manifest, diagnostics });
}

function buildDiagnostic(
  code: WorkspaceBuildDiagnostic["code"],
  message: string,
  severity: WorkspaceBuildDiagnostic["severity"] = "error"
): WorkspaceBuildDiagnostic {
  return deepFreeze({ code, severity, message });
}

function validateWorkspaceBudget(budget: WorkspaceBuilderBudget): WorkspaceBuilderBudget {
  if (budget === null || typeof budget !== "object" || Array.isArray(budget)) {
    throw new TypeError("workspaceBudget must be an object.");
  }
  for (const field of ["maxFiles", "maxSymbols", "maxEvidenceEdges"] as const) {
    const value = budget[field];
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new TypeError(`workspaceBudget.${field} must be a positive safe integer.`);
    }
  }
  return cloneFreeze(budget);
}

function normalizePaths(values: readonly string[]): string[] {
  return [...new Set(values.map(canonicalizeRepositoryRelativePath))].sort();
}

function containsPath(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

function intersection(left: readonly string[], right: readonly string[]): string[] {
  const values = new Set<string>();
  for (const leftPath of left) {
    for (const rightPath of right) {
      if (leftPath === rightPath || leftPath.startsWith(`${rightPath}/`)) values.add(leftPath);
      else if (rightPath.startsWith(`${leftPath}/`)) values.add(rightPath);
    }
  }
  return [...values].sort();
}

function selectionReceipt(selection: CandidateSelection): WorkspaceSelectionReceipt {
  const core = {
    filePath: selection.filePath,
    reasonCode: selection.reasonCode,
    parentSelection: selection.parentSelection,
    selectionDepth: selection.selectionDepth,
    symbolIds: [...new Set(selection.symbolIds)].sort()
  };
  const receiptHash = hashCanonicalJson(core);
  return deepFreeze({
    receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash }),
    ...core,
    receiptHash
  });
}

function evidenceEdge(
  from: string,
  to: string,
  reasonCode: WorkspaceSelectionReasonCode,
  selectionDepth: 0 | 1
): WorkspaceEvidenceEdge {
  const core = { from, to, reasonCode, selectionDepth };
  return deepFreeze({ edgeId: hashCanonicalJson(core), ...core });
}

function reasonForDependency(
  symbol: ResolvedSymbol
): "DIRECT_DEPENDENCY" | "REQUIRED_CONFIG" | "SHARED_TYPE" {
  if (/(?:^|[.-])config(?:[.-]|$)/i.test(path.posix.basename(symbol.filePath))) {
    return "REQUIRED_CONFIG";
  }
  return symbol.kind === "interface" || symbol.kind === "type"
    ? "SHARED_TYPE"
    : "DIRECT_DEPENDENCY";
}

function safeRatio(selected: number, total: number): number {
  if (total === 0) return 0;
  return Number((selected / total).toFixed(6));
}

async function countRepositorySourceFiles(repository: RepositorySnapshot): Promise<number> {
  const root = await realpath(repository.rootPath);
  let count = 0;
  const visit = async (relativeDirectory: string): Promise<void> => {
    const absolute = path.join(root, ...relativeDirectory.split("/").filter(Boolean));
    const entries = await readdir(absolute, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          await visit(relativeDirectory === "" ? entry.name : `${relativeDirectory}/${entry.name}`);
        }
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        count += 1;
      }
    }
  };
  await visit("");
  return count;
}

export class ELiteWorkspaceBuilder implements WorkspaceBuilder {
  async build(request: WorkspaceBuildRequest): Promise<WorkspaceBuildResult> {
    let workspaceBudget: WorkspaceBuilderBudget;
    let readablePaths: string[];
    let forbiddenPaths: string[];
    let taskAllowedChangeFiles: string[];
    try {
      if (request === null || typeof request !== "object" || Array.isArray(request)) {
        throw new TypeError("workspace build request must be an object.");
      }
      if (
        typeof request.resolver?.resolveSymbol !== "function" ||
        typeof request.resolver.resolveDirectDependencies !== "function" ||
        typeof request.resolver.findReferencingTests !== "function"
      ) {
        throw new TypeError("resolver is invalid.");
      }
      if (
        typeof request.taskContract?.taskId !== "string" ||
        request.taskContract.taskId.length === 0 ||
        typeof request.taskContract.objectiveHash !== "string" ||
        request.taskContract.objectiveHash.length === 0
      ) {
        throw new TypeError("taskContract is invalid.");
      }
      validateExecutionBudget(request.executionBudget);
      workspaceBudget = validateWorkspaceBudget(request.workspaceBudget);
      taskAllowedChangeFiles = normalizePaths(request.taskContract.allowedChangeFiles);
      const authorityReadable = normalizePaths(request.authority.readablePaths);
      const queryReadable = normalizePaths(request.symbolQuery.readablePaths);
      readablePaths = intersection(authorityReadable, queryReadable);
      forbiddenPaths = normalizePaths([
        ...request.authority.forbiddenPaths,
        ...request.symbolQuery.forbiddenPaths,
        ...request.taskContract.forbiddenFiles
      ]);
      if (readablePaths.length === 0) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_OUTSIDE_SCOPE", "Task and resolver read authority do not overlap.")
        ]);
      }
    } catch {
      return finish("not_built", null, [
        buildDiagnostic("WORKSPACE_BUILD_INVALID", "Workspace build request is invalid.")
      ]);
    }

    const executionTracker = new InMemoryBudgetTracker(request.executionBudget);
    const useResolver = async <T>(operation: () => Promise<T>): Promise<T> => {
      executionTracker.assertRuntimeWithinBudget();
      executionTracker.consumeToolCall();
      const value = await operation();
      executionTracker.assertRuntimeWithinBudget();
      return value;
    };

    try {
      const effectiveQuery: SymbolQuery = {
        ...request.symbolQuery,
        readablePaths,
        forbiddenPaths
      };
      const resolution = await useResolver(() =>
        request.resolver.resolveSymbol(request.repository, effectiveQuery)
      );
      if (
        resolution.diagnostics.some((entry) =>
          entry.code === "SYMBOL_RESOLVER_BUDGET_EXCEEDED" ||
          entry.code.endsWith("_BUDGET_EXCEEDED")
        )
      ) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_BUDGET_EXCEEDED", "Symbol resolution budget was exceeded.")
        ]);
      }
      if (resolution.status === "ambiguous") {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_AMBIGUOUS_SYMBOL", "Task target symbol is ambiguous.")
        ]);
      }
      if (resolution.status === "outside_scope") {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_OUTSIDE_SCOPE", "Task target symbol is outside the authorized read scope.")
        ]);
      }
      if (resolution.status !== "resolved" || resolution.matches.length !== 1) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_TARGET_NOT_FOUND", "Task target symbol could not be resolved.")
        ]);
      }

      const target = resolution.matches[0];
      const scope = { readablePaths, forbiddenPaths };
      const dependencies = await useResolver(() =>
        request.resolver.resolveDirectDependencies(request.repository, target, scope)
      );
      const tests = await useResolver(() =>
        request.resolver.findReferencingTests(request.repository, target, scope)
      );

      const selectedSymbols = [...new Map(
        [target, ...dependencies]
          .sort((left, right) =>
            left.filePath.localeCompare(right.filePath) ||
            left.startLine - right.startLine ||
            left.symbolId.localeCompare(right.symbolId)
          )
          .map((symbol) => [symbol.symbolId, symbol])
      ).values()];
      const selections: CandidateSelection[] = [{
        filePath: target.filePath,
        reasonCode: "DECLARATION",
        parentSelection: target.symbolId,
        selectionDepth: 0,
        symbolIds: [target.symbolId]
      }];
      for (const dependency of dependencies) {
        selections.push({
          filePath: dependency.filePath,
          reasonCode: reasonForDependency(dependency),
          parentSelection: target.symbolId,
          selectionDepth: 1,
          symbolIds: [dependency.symbolId]
        });
      }
      for (const testPath of tests) {
        selections.push({
          filePath: testPath,
          reasonCode: "REFERENCING_TEST",
          parentSelection: target.symbolId,
          selectionDepth: 1,
          symbolIds: []
        });
      }

      const unsafeSelection = selections.some((selection) =>
        !containsPath(readablePaths, selection.filePath) ||
        containsPath(forbiddenPaths, selection.filePath)
      );
      if (unsafeSelection) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_OUTSIDE_SCOPE", "A selected workspace file is outside read authority.")
        ]);
      }

      selections.sort((left, right) =>
        REASON_PRIORITY[left.reasonCode] - REASON_PRIORITY[right.reasonCode] ||
        left.filePath.localeCompare(right.filePath) ||
        left.parentSelection.localeCompare(right.parentSelection)
      );
      const fileSelections = new Map<string, CandidateSelection>();
      for (const selection of selections) {
        const existing = fileSelections.get(selection.filePath);
        if (existing === undefined) {
          fileSelections.set(selection.filePath, {
            ...selection,
            symbolIds: [...selection.symbolIds]
          });
        } else {
          existing.symbolIds = [...new Set([...existing.symbolIds, ...selection.symbolIds])].sort();
        }
      }
      const selectedFiles = [...fileSelections.keys()].sort();
      const selectedTests = [...new Set(tests)].sort();
      if (selectedFiles.length === 0 || selectedSymbols.length === 0) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_SELECTION_EMPTY", "Workspace selection is empty.")
        ]);
      }

      const receipts = [...fileSelections.values()]
        .map(selectionReceipt)
        .sort((left, right) =>
          REASON_PRIORITY[left.reasonCode] - REASON_PRIORITY[right.reasonCode] ||
          left.filePath.localeCompare(right.filePath)
        );
      const edges = [
        evidenceEdge(request.taskContract.taskId, target.symbolId, "TASK_TARGET", 0),
        evidenceEdge(target.symbolId, target.filePath, "DECLARATION", 0),
        ...dependencies.flatMap((dependency) => [
          evidenceEdge(target.symbolId, dependency.symbolId, reasonForDependency(dependency), 1),
          evidenceEdge(dependency.symbolId, dependency.filePath, reasonForDependency(dependency), 1)
        ]),
        ...selectedTests.map((testPath) =>
          evidenceEdge(target.symbolId, testPath, "REFERENCING_TEST", 1)
        )
      ].sort((left, right) =>
        left.selectionDepth - right.selectionDepth ||
        left.reasonCode.localeCompare(right.reasonCode) ||
        left.from.localeCompare(right.from) ||
        left.to.localeCompare(right.to)
      );

      if (
        selectedFiles.length > workspaceBudget.maxFiles ||
        selectedSymbols.length > workspaceBudget.maxSymbols ||
        edges.length > workspaceBudget.maxEvidenceEdges
      ) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_BUDGET_EXCEEDED", "Workspace selection exceeded its deterministic budget.")
        ]);
      }

      const sourceFileCount = await countRepositorySourceFiles(request.repository);
      executionTracker.assertRuntimeWithinBudget();
      const excludedCandidates = (resolution.query.candidatePaths ?? [])
        .filter((candidate) =>
          !selectedFiles.includes(candidate) &&
          containsPath(readablePaths, candidate) &&
          !containsPath(forbiddenPaths, candidate)
        )
        .map((candidate) => ({
          candidate,
          reasonCode: "RESOLUTION_INDIRECTION_ONLY"
        }))
        .sort((left, right) => left.candidate.localeCompare(right.candidate));
      const workspaceSummary = {
        files: selectedFiles,
        symbols: selectedSymbols.map((symbol) => `${symbol.name}@${symbol.filePath}`).sort(),
        dependencyChain: dependencies
          .map((dependency) => `${target.name} -> ${dependency.name}`)
          .sort(),
        tests: selectedTests
      };
      const core = {
        schemaVersion: E_LITE_WORKSPACE_MANIFEST_VERSION,
        builderVersion: E_LITE_WORKSPACE_BUILDER_VERSION,
        repositoryId: request.repository.repositoryId,
        commitSha: request.repository.commitSha,
        taskId: request.taskContract.taskId,
        objectiveHash: request.taskContract.objectiveHash,
        targetSymbol: target,
        selectedFiles,
        selectedSymbols,
        selectedTests,
        workspaceSummary,
        evidenceReceipts: receipts,
        evidenceGraph: edges,
        excludedCandidates,
        diagnostics: [...resolution.diagnostics].sort((left, right) =>
          left.code.localeCompare(right.code) ||
          (left.filePath ?? "").localeCompare(right.filePath ?? "")
        ),
        authority: {
          readablePaths: selectedFiles,
          forbiddenPaths,
          changeAuthoritySource: "task_contract" as const,
          taskAllowedChangeFilesHash: hashCanonicalJson(taskAllowedChangeFiles)
        },
        budget: workspaceBudget,
        executionBudgetHash: hashCanonicalJson(request.executionBudget),
        repositorySourceFileCount: sourceFileCount,
        workspaceCompressionRatio: safeRatio(selectedFiles.length, sourceFileCount)
      };
      const manifest = deepFreeze({ ...core, manifestHash: hashCanonicalJson(core) });
      return finish("built", manifest, []);
    } catch (error) {
      if (error instanceof BudgetExceededError) {
        return finish("not_built", null, [
          buildDiagnostic("WORKSPACE_BUDGET_EXCEEDED", "Execution budget was exceeded while building the workspace.")
        ]);
      }
      return finish("not_built", null, [
        buildDiagnostic("WORKSPACE_BUILD_INVALID", "Workspace construction failed safely.")
      ]);
    }
  }
}
