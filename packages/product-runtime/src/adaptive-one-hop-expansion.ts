import path from "node:path";

import { hashCanonicalJson } from "./agent-event-ledger.js";
import type {
  ELiteWorkspaceManifest,
  WorkspaceEvidenceEdge,
  WorkspaceSelectionReasonCode,
  WorkspaceSelectionReceipt
} from "./e-lite-workspace-builder.js";
import type {
  RepositorySnapshot,
  ResolvedSymbol,
  SymbolResolver,
  SymbolResolverScope
} from "./symbol-resolver.js";
import type { RunEventEmitter } from "./runtime-events.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";

export const VERIFIER_EXPANSION_FINDING_VERSION = "bounded.verifier-expansion-finding/v1" as const;
export const ADAPTIVE_EXPANSION_VERSION = "bounded.adaptive-one-hop-expansion/v1" as const;

export type VerifierExpansionFindingKind =
  | "missing_symbol"
  | "missing_declaration"
  | "missing_direct_dependency"
  | "missing_referenced_test";

export type VerifierExpansionFindingCode =
  | "MISSING_SYMBOL"
  | "MISSING_DECLARATION"
  | "MISSING_DIRECT_DEPENDENCY"
  | "MISSING_REFERENCING_TEST";

export interface VerifierExpansionFinding {
  schemaVersion: typeof VERIFIER_EXPANSION_FINDING_VERSION;
  findingId: string;
  source: "verifier";
  repositoryId: string;
  commitSha: string;
  currentManifestHash: string;
  verifierFindingCode: VerifierExpansionFindingCode;
  missingIdentifier: string;
  findingEvidence: unknown;
  kind: VerifierExpansionFindingKind;
  parentSymbolId: string;
  symbolName?: string;
  candidatePaths?: string[];
  evidenceHash: string;
}

export interface ExpansionBudget {
  maxExpansionRounds: number;
  maxAddedFiles: number;
  maxAddedSymbols: number;
}

export interface ExpansionAuthority {
  readablePaths: string[];
  forbiddenPaths: string[];
}

export type ExpansionReasonCode =
  | "MISSING_DECLARATION"
  | "MISSING_DIRECT_DEPENDENCY"
  | "MISSING_TEST"
  | "VERIFIER_REQUIRED";

export interface ExpansionReceipt {
  receiptId: string;
  expansionId: string;
  addedFile: string;
  addedSymbolIds: string[];
  expandedBecause: ExpansionReasonCode;
  parentReceipt: string;
  depth: 1;
  triggerFinding: string;
  receiptHash: string;
}

export interface ExpandedWorkspaceManifest extends ELiteWorkspaceManifest {
  previousManifestHash: string;
  expansionId: string;
  expansionRound: number;
  expansionReceipts: ExpansionReceipt[];
}

export interface ExpansionRequest {
  repository: RepositorySnapshot;
  workspaceManifest: ELiteWorkspaceManifest | ExpandedWorkspaceManifest;
  verifierFindings: VerifierExpansionFinding[];
  resolver: SymbolResolver;
  authority: ExpansionAuthority;
  expansionBudget: ExpansionBudget;
  eventEmitter?: RunEventEmitter;
  workspaceRevision?: number;
  commitManifest?: (
    manifest: ExpandedWorkspaceManifest
  ) => Promise<{ workspaceRevision: number }>;
}

export interface ExpansionDiagnostic {
  code:
    | "EXPANSION_BUDGET_EXCEEDED"
    | "EXPANSION_MULTI_HOP_BLOCKED"
    | "EXPANSION_FORBIDDEN_PATH"
    | "EXPANSION_NOT_REQUIRED"
    | "EXPANSION_ALREADY_PRESENT"
    | "EXPANSION_INVALID_PROVENANCE"
    | "EXPANSION_INVALID_REQUEST";
  severity: "warning" | "error";
  message: string;
}

export interface ExpansionResult {
  status: "expanded" | "rejected" | "not_required";
  manifest: ExpandedWorkspaceManifest | null;
  previousManifestHash: string;
  expansionId: string;
  receipts: ExpansionReceipt[];
  diagnostics: ExpansionDiagnostic[];
  benchmark: {
    expansionRounds: number;
    addedFiles: string[];
    addedSymbols: string[];
    initialCompression: number;
    finalCompression: number;
    expansionReasons: ExpansionReasonCode[];
  } | null;
}

export interface AdaptiveExpansionCoordinator {
  expand(request: ExpansionRequest): Promise<ExpansionResult>;
}

type ExpansionCandidate = {
  filePath: string;
  symbols: ResolvedSymbol[];
  reason: ExpansionReasonCode;
  selectionReason: Exclude<WorkspaceSelectionReasonCode, "TASK_TARGET">;
  findingId: string;
  parentSymbolId: string;
  parentReceipt: string;
};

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

type VerifierExpansionFindingInput = Omit<
  VerifierExpansionFinding,
  "schemaVersion" | "source" | "evidenceHash" | "kind" | "symbolName"
>;

function kindForCode(code: VerifierExpansionFindingCode): VerifierExpansionFindingKind {
  if (code === "MISSING_SYMBOL") return "missing_symbol";
  if (code === "MISSING_DECLARATION") return "missing_declaration";
  if (code === "MISSING_DIRECT_DEPENDENCY") return "missing_direct_dependency";
  return "missing_referenced_test";
}

function findingCore(input: VerifierExpansionFindingInput) {
  const kind = kindForCode(input.verifierFindingCode);
  return {
    schemaVersion: VERIFIER_EXPANSION_FINDING_VERSION,
    findingId: input.findingId,
    source: "verifier" as const,
    repositoryId: input.repositoryId,
    commitSha: input.commitSha,
    currentManifestHash: input.currentManifestHash,
    verifierFindingCode: input.verifierFindingCode,
    missingIdentifier: input.missingIdentifier,
    findingEvidence: input.findingEvidence,
    kind,
    parentSymbolId: input.parentSymbolId,
    ...(kind === "missing_referenced_test" ? {} : { symbolName: input.missingIdentifier }),
    ...(input.candidatePaths === undefined
      ? {}
      : {
          candidatePaths: [...new Set(
            input.candidatePaths.map(canonicalizeRepositoryRelativePath)
          )].sort()
        })
  };
}

export function createVerifierExpansionFinding(
  input: VerifierExpansionFindingInput
): VerifierExpansionFinding {
  if (
    typeof input.findingId !== "string" ||
    input.findingId.length === 0 ||
    typeof input.parentSymbolId !== "string" || input.parentSymbolId.length === 0 ||
    typeof input.repositoryId !== "string" || input.repositoryId.length === 0 ||
    typeof input.commitSha !== "string" || input.commitSha.length === 0 ||
    typeof input.currentManifestHash !== "string" || input.currentManifestHash.length === 0 ||
    typeof input.missingIdentifier !== "string" || input.missingIdentifier.length === 0
  ) {
    throw new TypeError("Verifier expansion finding identity is invalid.");
  }
  if (![
    "MISSING_SYMBOL",
    "MISSING_DECLARATION",
    "MISSING_DIRECT_DEPENDENCY",
    "MISSING_REFERENCING_TEST"
  ].includes(input.verifierFindingCode)) {
    throw new TypeError("Verifier expansion finding code is invalid.");
  }
  const core = findingCore(input);
  return deepFreeze({ ...core, evidenceHash: hashCanonicalJson(core) });
}

export function validateVerifierExpansionFinding(
  value: VerifierExpansionFinding,
  binding?: Readonly<{
    repositoryId: string;
    commitSha: string;
    currentManifestHash: string;
  }>
): boolean {
  try {
    if (
      value.schemaVersion !== VERIFIER_EXPANSION_FINDING_VERSION ||
      value.source !== "verifier"
    ) {
      return false;
    }
    if (![
      "MISSING_SYMBOL",
      "MISSING_DECLARATION",
      "MISSING_DIRECT_DEPENDENCY",
      "MISSING_REFERENCING_TEST"
    ].includes(value.verifierFindingCode)) return false;
    if (
      binding !== undefined &&
      (value.repositoryId !== binding.repositoryId ||
        value.commitSha !== binding.commitSha ||
        value.currentManifestHash !== binding.currentManifestHash)
    ) {
      return false;
    }
    const {
      schemaVersion: _schemaVersion,
      source: _source,
      evidenceHash,
      kind: _kind,
      symbolName: _symbolName,
      ...input
    } = value;
    return evidenceHash === hashCanonicalJson(findingCore(input));
  } catch {
    return false;
  }
}

function validateExpansionBudget(budget: ExpansionBudget): ExpansionBudget {
  if (budget === null || typeof budget !== "object" || Array.isArray(budget)) {
    throw new TypeError("expansionBudget must be an object.");
  }
  if (!Number.isSafeInteger(budget.maxExpansionRounds) || budget.maxExpansionRounds < 1) {
    throw new TypeError("maxExpansionRounds must be a positive safe integer.");
  }
  for (const field of ["maxAddedFiles", "maxAddedSymbols"] as const) {
    if (!Number.isSafeInteger(budget[field]) || budget[field] < 0) {
      throw new TypeError(`${field} must be a non-negative safe integer.`);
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

function diagnostic(
  code: ExpansionDiagnostic["code"],
  message: string,
  severity: ExpansionDiagnostic["severity"] = "error"
): ExpansionDiagnostic {
  return deepFreeze({ code, severity, message });
}

function finish(
  status: ExpansionResult["status"],
  previousManifestHash: string,
  expansionId: string,
  manifest: ExpandedWorkspaceManifest | null,
  receipts: ExpansionReceipt[],
  diagnostics: ExpansionDiagnostic[],
  benchmark: ExpansionResult["benchmark"]
): ExpansionResult {
  return cloneFreeze({
    status,
    manifest,
    previousManifestHash,
    expansionId,
    receipts,
    diagnostics,
    benchmark
  });
}

function expansionIdFor(
  manifest: ELiteWorkspaceManifest | ExpandedWorkspaceManifest,
  findings: readonly VerifierExpansionFinding[],
  round: number
): string {
  return hashCanonicalJson({
    expansionVersion: ADAPTIVE_EXPANSION_VERSION,
    previousManifestHash: manifest.manifestHash,
    round,
    findingEvidenceHashes: findings.map((finding) => finding.evidenceHash).sort()
  });
}

function expansionReason(finding: VerifierExpansionFinding): ExpansionReasonCode {
  if (finding.kind === "missing_direct_dependency") return "MISSING_DIRECT_DEPENDENCY";
  if (finding.kind === "missing_referenced_test") return "MISSING_TEST";
  if (finding.kind === "missing_symbol") return "VERIFIER_REQUIRED";
  return "MISSING_DECLARATION";
}

function selectionReason(symbol: ResolvedSymbol): Exclude<WorkspaceSelectionReasonCode, "TASK_TARGET"> {
  if (/(?:^|[.-])config(?:[.-]|$)/i.test(path.posix.basename(symbol.filePath))) {
    return "REQUIRED_CONFIG";
  }
  if (symbol.kind === "interface" || symbol.kind === "type") return "SHARED_TYPE";
  return "DIRECT_DEPENDENCY";
}

function makeSelectionReceipt(
  candidate: ExpansionCandidate
): WorkspaceSelectionReceipt {
  const core = {
    filePath: candidate.filePath,
    reasonCode: candidate.selectionReason,
    parentSelection: candidate.parentSymbolId,
    selectionDepth: 1 as const,
    symbolIds: candidate.symbols.map((symbol) => symbol.symbolId).sort()
  };
  const receiptHash = hashCanonicalJson(core);
  return deepFreeze({
    receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash }),
    ...core,
    receiptHash
  });
}

function makeExpansionReceipt(
  expansionId: string,
  candidate: ExpansionCandidate
): ExpansionReceipt {
  const core = {
    expansionId,
    addedFile: candidate.filePath,
    addedSymbolIds: candidate.symbols.map((symbol) => symbol.symbolId).sort(),
    expandedBecause: candidate.reason,
    parentReceipt: candidate.parentReceipt,
    depth: 1 as const,
    triggerFinding: candidate.findingId
  };
  const receiptHash = hashCanonicalJson(core);
  return deepFreeze({
    receiptId: hashCanonicalJson({ type: "workspace-expansion", receiptHash }),
    ...core,
    receiptHash
  });
}

function makeEdge(
  from: string,
  to: string,
  reasonCode: WorkspaceSelectionReasonCode
): WorkspaceEvidenceEdge {
  const core = { from, to, reasonCode, selectionDepth: 1 as const };
  return deepFreeze({ edgeId: hashCanonicalJson(core), ...core });
}

function uniqueSortedSymbols(symbols: readonly ResolvedSymbol[]): ResolvedSymbol[] {
  return [...new Map(
    [...symbols]
      .sort((left, right) =>
        left.filePath.localeCompare(right.filePath) ||
        left.startLine - right.startLine ||
        left.symbolId.localeCompare(right.symbolId)
      )
      .map((symbol) => [symbol.symbolId, symbol])
  ).values()];
}

export class AdaptiveOneHopExpansionCoordinator implements AdaptiveExpansionCoordinator {
  async expand(request: ExpansionRequest): Promise<ExpansionResult> {
    const previousHash = request?.workspaceManifest?.manifestHash ?? "invalid";
    let findings: VerifierExpansionFinding[];
    let budget: ExpansionBudget;
    let readablePaths: string[];
    let forbiddenPaths: string[];
    let round: number;
    try {
      if (request === null || typeof request !== "object" || Array.isArray(request)) {
        throw new TypeError("expansion request must be an object.");
      }
      if (
        typeof request.resolver?.resolveDirectDependencies !== "function" ||
        typeof request.resolver.findReferencingTests !== "function"
      ) {
        throw new TypeError("resolver is invalid.");
      }
      if (
        request.repository.repositoryId !== request.workspaceManifest.repositoryId ||
        request.repository.commitSha !== request.workspaceManifest.commitSha
      ) {
        throw new TypeError("workspace manifest snapshot binding is stale.");
      }
      budget = validateExpansionBudget(request.expansionBudget);
      readablePaths = normalizePaths(request.authority.readablePaths);
      forbiddenPaths = normalizePaths([
        ...request.workspaceManifest.authority.forbiddenPaths,
        ...request.authority.forbiddenPaths
      ]);
      findings = [...request.verifierFindings]
        .sort((left, right) =>
          left.findingId.localeCompare(right.findingId) ||
          left.evidenceHash.localeCompare(right.evidenceHash)
        );
      round = ("expansionRound" in request.workspaceManifest
        ? request.workspaceManifest.expansionRound
        : 0) + 1;
    } catch {
      return finish(
        "rejected",
        previousHash,
        hashCanonicalJson({ previousHash, invalid: true }),
        null,
        [],
        [diagnostic("EXPANSION_INVALID_REQUEST", "Expansion request is invalid.")],
        null
      );
    }

    const expansionId = expansionIdFor(request.workspaceManifest, findings, round);
    const startedAt = Date.now();
    const emit = async (
      type:
        | "workspace.expansion_started"
        | "workspace.expansion_completed"
        | "workspace.expansion_rejected",
      addedFiles: string[],
      addedSymbols: string[],
      workspaceRevision: number,
      manifestHash: string
    ) => {
      if (request.eventEmitter === undefined) return;
      await request.eventEmitter.emit(type, {
        expansionId,
        trigger: findings.map((finding) => finding.findingId).join(",") || "none",
        addedFiles,
        addedSymbols,
        durationMs: Math.max(0, Date.now() - startedAt),
        budget,
        workspaceRevision,
        manifestHash
      });
    };
    const reject = async (
      status: "rejected" | "not_required",
      value: ExpansionDiagnostic
    ): Promise<ExpansionResult> => {
      await emit(
        "workspace.expansion_rejected",
        [],
        [],
        request.workspaceRevision ?? 0,
        request.workspaceManifest.manifestHash
      );
      return finish(status, previousHash, expansionId, null, [], [value], null);
    };

    await emit(
      "workspace.expansion_started",
      [],
      [],
      request.workspaceRevision ?? 0,
      request.workspaceManifest.manifestHash
    );
    if (findings.length === 0) {
      return reject(
        "not_required",
        diagnostic(
          "EXPANSION_NOT_REQUIRED",
          "Expansion requires valid verifier evidence.",
          "warning"
        )
      );
    }
    if (findings.some((finding) => !validateVerifierExpansionFinding(finding, {
      repositoryId: request.repository.repositoryId,
      commitSha: request.repository.commitSha,
      currentManifestHash: request.workspaceManifest.manifestHash
    }))) {
      return reject(
        "rejected",
        diagnostic(
          "EXPANSION_INVALID_PROVENANCE",
          "Verifier expansion evidence is not bound to the current workspace snapshot."
        )
      );
    }
    if (round > budget.maxExpansionRounds) {
      return reject(
        "rejected",
        diagnostic("EXPANSION_BUDGET_EXCEEDED", "Expansion round budget was exceeded.")
      );
    }
    if (findings.some((finding) => finding.parentSymbolId !== request.workspaceManifest.targetSymbol.symbolId)) {
      return reject(
        "rejected",
        diagnostic("EXPANSION_MULTI_HOP_BLOCKED", "Expansion from a non-target symbol would exceed one hop.")
      );
    }
    for (const finding of findings) {
      for (const candidatePath of finding.candidatePaths ?? []) {
        const canonical = canonicalizeRepositoryRelativePath(candidatePath);
        if (containsPath(forbiddenPaths, canonical) || !containsPath(readablePaths, canonical)) {
          return reject(
            "rejected",
            diagnostic("EXPANSION_FORBIDDEN_PATH", "Verifier requested a path outside expansion read authority.")
          );
        }
      }
    }

    const parentReceipt = request.workspaceManifest.evidenceReceipts.find((receipt) =>
      receipt.symbolIds.includes(request.workspaceManifest.targetSymbol.symbolId)
    );
    if (parentReceipt === undefined) {
      return reject(
        "rejected",
        diagnostic("EXPANSION_NOT_REQUIRED", "Target selection receipt is missing.", "warning")
      );
    }

    const scope: SymbolResolverScope = { readablePaths, forbiddenPaths };
    let directDependencies: ResolvedSymbol[] | null = null;
    let referencingTests: string[] | null = null;
    const candidates: ExpansionCandidate[] = [];
    for (const finding of findings) {
      if (finding.kind === "missing_referenced_test") {
        referencingTests ??= await request.resolver.findReferencingTests(
          request.repository,
          request.workspaceManifest.targetSymbol,
          scope
        );
        const allowedTests = referencingTests.filter((testPath) =>
          finding.candidatePaths === undefined || finding.candidatePaths.includes(testPath)
        );
        for (const testPath of allowedTests) {
          candidates.push({
            filePath: testPath,
            symbols: [],
            reason: expansionReason(finding),
            selectionReason: "REFERENCING_TEST",
            findingId: finding.findingId,
            parentSymbolId: finding.parentSymbolId,
            parentReceipt: parentReceipt.receiptId
          });
        }
        continue;
      }
      directDependencies ??= await request.resolver.resolveDirectDependencies(
        request.repository,
        request.workspaceManifest.targetSymbol,
        scope
      );
      const matches = directDependencies.filter((symbol) =>
        symbol.name === finding.symbolName &&
        (finding.candidatePaths === undefined || finding.candidatePaths.includes(symbol.filePath))
      );
      for (const symbol of matches) {
        candidates.push({
          filePath: symbol.filePath,
          symbols: [symbol],
          reason: expansionReason(finding),
          selectionReason: selectionReason(symbol),
          findingId: finding.findingId,
          parentSymbolId: finding.parentSymbolId,
          parentReceipt: parentReceipt.receiptId
        });
      }
    }

    candidates.sort((left, right) =>
      left.filePath.localeCompare(right.filePath) ||
      left.findingId.localeCompare(right.findingId) ||
      left.reason.localeCompare(right.reason)
    );
    const alreadySelectedFiles = new Set(request.workspaceManifest.selectedFiles);
    const alreadySelectedSymbols = new Set(
      request.workspaceManifest.selectedSymbols.map((symbol) => symbol.symbolId)
    );
    const newCandidates = candidates.filter((candidate) =>
      !alreadySelectedFiles.has(candidate.filePath) ||
      candidate.symbols.some((symbol) => !alreadySelectedSymbols.has(symbol.symbolId))
    );
    if (candidates.length > 0 && newCandidates.length === 0) {
      return reject(
        "not_required",
        diagnostic("EXPANSION_ALREADY_PRESENT", "Verifier-required context is already selected.", "warning")
      );
    }
    if (newCandidates.length === 0) {
      return reject(
        "not_required",
        diagnostic("EXPANSION_NOT_REQUIRED", "Verifier evidence did not identify an eligible one-hop addition.", "warning")
      );
    }

    const byFile = new Map<string, ExpansionCandidate>();
    for (const candidate of newCandidates) {
      const existing = byFile.get(candidate.filePath);
      if (existing === undefined) {
        byFile.set(candidate.filePath, { ...candidate, symbols: [...candidate.symbols] });
      } else {
        existing.symbols = uniqueSortedSymbols([...existing.symbols, ...candidate.symbols]);
      }
    }
    const additions = [...byFile.values()].sort((left, right) => left.filePath.localeCompare(right.filePath));
    const addedFiles = additions
      .map((candidate) => candidate.filePath)
      .filter((filePath) => !alreadySelectedFiles.has(filePath));
    const addedSymbols = uniqueSortedSymbols(
      additions.flatMap((candidate) => candidate.symbols)
        .filter((symbol) => !alreadySelectedSymbols.has(symbol.symbolId))
    );
    if (
      addedFiles.length > budget.maxAddedFiles ||
      addedSymbols.length > budget.maxAddedSymbols
    ) {
      return reject(
        "rejected",
        diagnostic("EXPANSION_BUDGET_EXCEEDED", "Expansion addition budget was exceeded.")
      );
    }

    const expansionReceipts = additions.map((candidate) =>
      makeExpansionReceipt(expansionId, candidate)
    );
    const newSelectionReceipts = additions
      .filter((candidate) => !alreadySelectedFiles.has(candidate.filePath))
      .map(makeSelectionReceipt);
    const newEdges = additions.flatMap((candidate) => {
      if (candidate.symbols.length === 0) {
        return [makeEdge(
          candidate.parentSymbolId,
          candidate.filePath,
          "REFERENCING_TEST"
        )];
      }
      return candidate.symbols.flatMap((symbol) => [
        makeEdge(candidate.parentSymbolId, symbol.symbolId, candidate.selectionReason),
        makeEdge(symbol.symbolId, candidate.filePath, candidate.selectionReason)
      ]);
    });
    const selectedFiles = [...new Set([
      ...request.workspaceManifest.selectedFiles,
      ...addedFiles
    ])].sort();
    const selectedSymbols = uniqueSortedSymbols([
      ...request.workspaceManifest.selectedSymbols,
      ...addedSymbols
    ]);
    const selectedTests = [...new Set([
      ...request.workspaceManifest.selectedTests,
      ...additions
        .filter((candidate) => candidate.selectionReason === "REFERENCING_TEST")
        .map((candidate) => candidate.filePath)
    ])].sort();
    const evidenceReceipts = [...new Map(
      [...request.workspaceManifest.evidenceReceipts, ...newSelectionReceipts]
        .map((receipt) => [receipt.receiptId, receipt])
    ).values()].sort((left, right) => left.filePath.localeCompare(right.filePath));
    const evidenceGraph = [...new Map(
      [...request.workspaceManifest.evidenceGraph, ...newEdges]
        .map((edge) => [edge.edgeId, edge])
    ).values()].sort((left, right) =>
      left.selectionDepth - right.selectionDepth ||
      left.reasonCode.localeCompare(right.reasonCode) ||
      left.from.localeCompare(right.from) ||
      left.to.localeCompare(right.to)
    );
    const dependencyChain = [...new Set([
      ...request.workspaceManifest.workspaceSummary.dependencyChain,
      ...addedSymbols.map((symbol) =>
        `${request.workspaceManifest.targetSymbol.name} -> ${symbol.name}`
      )
    ])].sort();
    const workspaceSummary = {
      files: selectedFiles,
      symbols: selectedSymbols.map((symbol) => `${symbol.name}@${symbol.filePath}`).sort(),
      dependencyChain,
      tests: selectedTests
    };
    const previousCompression = request.workspaceManifest.workspaceCompressionRatio;
    const finalCompression = request.workspaceManifest.repositorySourceFileCount === 0
      ? 0
      : Number((
          selectedFiles.length /
          request.workspaceManifest.repositorySourceFileCount
        ).toFixed(6));
    const {
      manifestHash: _oldManifestHash,
      ...previousManifest
    } = request.workspaceManifest;
    const core = {
      ...previousManifest,
      selectedFiles,
      selectedSymbols,
      selectedTests,
      workspaceSummary,
      evidenceReceipts,
      evidenceGraph,
      authority: {
        ...request.workspaceManifest.authority,
        readablePaths: selectedFiles
      },
      workspaceCompressionRatio: finalCompression,
      previousManifestHash: request.workspaceManifest.manifestHash,
      expansionId,
      expansionRound: round,
      expansionReceipts
    };
    const manifest = deepFreeze({
      ...core,
      manifestHash: hashCanonicalJson(core)
    }) as ExpandedWorkspaceManifest;
    const benchmark = {
      expansionRounds: round,
      addedFiles,
      addedSymbols: addedSymbols.map((symbol) => symbol.name).sort(),
      initialCompression: previousCompression,
      finalCompression,
      expansionReasons: [...new Set(expansionReceipts.map((receipt) => receipt.expandedBecause))].sort()
    };
    const committed = request.commitManifest === undefined
      ? { workspaceRevision: request.workspaceRevision ?? 0 }
      : await request.commitManifest(manifest);
    await emit(
      "workspace.expansion_completed",
      addedFiles,
      addedSymbols.map((symbol) => symbol.name).sort(),
      committed.workspaceRevision,
      manifest.manifestHash
    );
    return finish(
      "expanded",
      previousHash,
      expansionId,
      manifest,
      expansionReceipts,
      [],
      benchmark
    );
  }
}
