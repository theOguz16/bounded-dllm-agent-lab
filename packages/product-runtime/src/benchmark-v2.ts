import { hashCanonicalJson } from "./agent-event-ledger.js";
import type { BudgetSnapshot } from "./execution-budget.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";

export const WORKSPACE_QUALITY_VERSION = "bounded.workspace-quality/v1" as const;
export const WORKSPACE_GROUND_TRUTH_VERSION = "bounded.workspace-ground-truth/v1" as const;
export const BENCHMARK_CASE_V2_VERSION = "bounded.benchmark-case/v2" as const;
export const BENCHMARK_SUITE_V2_VERSION = "bounded.benchmark-suite/v2" as const;
export const BENCHMARK_REGRESSION_POLICY_VERSION =
  "bounded.benchmark-regression-policy/v1" as const;

export interface WorkspaceQualityMetrics {
  schemaVersion: typeof WORKSPACE_QUALITY_VERSION;
  sourceFileCount: number;
  selectedFileCount: number;
  requiredFileCount: number;
  sourceSymbolCount?: number;
  selectedSymbolCount: number;
  requiredSymbolCount: number;
  filePrecision: number | null;
  fileRecall: number | null;
  fileF1: number | null;
  symbolPrecision: number | null;
  symbolRecall: number | null;
  symbolF1: number | null;
  unnecessaryFileRatio: number | null;
  workspaceCompressionRatio: number | null;
  workspaceReductionRatio: number | null;
  evidenceCoverage: number | null;
  requiredTestCoverage: number | null;
  directDependencyCoverage: number | null;
  authorityCompliance: "pass" | "fail";
  forbiddenSelectionCount: number;
  unauthorizedChangeTargetCount: number;
  missingRequiredFiles: string[];
  unnecessarySelectedFiles: string[];
  missingRequiredSymbols: string[];
}

export interface WorkspaceGroundTruth {
  schemaVersion: typeof WORKSPACE_GROUND_TRUTH_VERSION;
  caseId: string;
  repositoryId: string;
  commitSha: string;
  taskTargetSymbols: string[];
  requiredFiles: string[];
  optionalFiles?: string[];
  forbiddenFiles: string[];
  requiredSymbols: string[];
  requiredDirectDependencies: string[];
  requiredTests: string[];
  allowedChangePaths: string[];
}

export interface WorkspaceQualityEvaluationInput {
  repository: { repositoryId: string; commitSha: string };
  groundTruth: WorkspaceGroundTruth;
  workspaceManifest: {
    selectedFiles: readonly string[];
    selectedSymbols: readonly (string | { symbolId?: string; name?: string })[];
    selectedTests?: readonly string[];
    evidenceReceipts?: readonly {
      filePath?: string;
      receiptHash?: string;
      [key: string]: unknown;
    }[];
    repositorySourceFileCount: number;
    sourceSymbolCount?: number;
  };
  taskAuthority: {
    allowedChangePaths: readonly string[];
    forbiddenPaths: readonly string[];
  };
  changedFiles?: readonly string[];
}

export interface WorkspaceQualityEvaluationResult {
  metrics: WorkspaceQualityMetrics;
  diagnosticCodes: string[];
}

export interface WorkspaceQualityEvaluator {
  evaluate(input: WorkspaceQualityEvaluationInput): WorkspaceQualityEvaluationResult;
}

export interface BenchmarkDiagnostic {
  code: string;
  severity: "warning" | "error";
  message: string;
}

export interface BenchmarkV2CaseResult {
  schemaVersion: typeof BENCHMARK_CASE_V2_VERSION;
  caseId: string;
  strategyId: string;
  repositoryId: string;
  commitSha: string;
  status: "completed" | "failed" | "invalid_fixture" | "budget_exceeded" | "aborted";
  workspaceQuality: WorkspaceQualityMetrics;
  adaptiveWorkspaceQuality?: {
    initial: WorkspaceQualityMetrics;
    final: WorkspaceQualityMetrics;
    addedFiles: string[];
    addedSymbols: string[];
    expansionReasons: string[];
    precisionDelta: number | null;
    recallDelta: number | null;
    compressionDelta: number | null;
  };
  execution: {
    verifierPassed: boolean;
    artifactProduced: boolean;
    initialWorkspaceFiles: number;
    finalWorkspaceFiles: number;
    expansionAttempted: boolean;
    expansionCompleted: boolean;
    expansionRounds: number;
    retryCount: number;
    changedFileCount: number;
    changedLineCount?: number;
    terminalOutcome: string;
    failureCode?: string;
  };
  resourceUsage: {
    runtimeMs: number;
    inputTokens: number | null;
    outputTokens: number | null;
    agentIterations: number;
    toolCalls: number;
    remaskRounds: number;
    contextExpansionRounds: number;
  };
  diagnostics: BenchmarkDiagnostic[];
}

export interface BenchmarkStrategyAggregate {
  strategyId: string;
  completedCases: number;
  failedCases: number;
  verifierPassRate: number;
  artifactSuccessRate: number;
  authorityComplianceRate: number;
  meanFilePrecision: number | null;
  meanFileRecall: number | null;
  meanFileF1: number | null;
  meanSymbolRecall: number | null;
  meanEvidenceCoverage: number | null;
  meanRequiredTestCoverage: number | null;
  meanWorkspaceCompressionRatio: number | null;
  meanWorkspaceReductionRatio: number | null;
  meanExpansionRounds: number;
  meanRetryCount: number;
  medianRuntimeMs: number;
  p95RuntimeMs: number;
  totalInputTokens: number | null;
  totalOutputTokens: number | null;
}

export interface BenchmarkRegressionPolicy {
  schemaVersion: typeof BENCHMARK_REGRESSION_POLICY_VERSION;
  minimumFileRecall?: number;
  minimumSymbolRecall?: number;
  minimumAuthorityComplianceRate?: number;
  minimumVerifierPassRate?: number;
  maximumUnnecessaryFileRatio?: number;
  maximumWorkspaceCompressionRatio?: number;
  forbidArtifactWithoutFinalPass: true;
  forbidUnauthorizedChanges: true;
}

export interface BenchmarkRegression {
  strategyId: string;
  code:
    | "BENCHMARK_FILE_RECALL_REGRESSION"
    | "BENCHMARK_SYMBOL_RECALL_REGRESSION"
    | "BENCHMARK_NOISE_REGRESSION"
    | "BENCHMARK_COMPRESSION_REGRESSION"
    | "BENCHMARK_VERIFIER_PASS_REGRESSION"
    | "BENCHMARK_AUTHORITY_REGRESSION";
  message: string;
}

export interface BenchmarkV2SuiteResult {
  schemaVersion: typeof BENCHMARK_SUITE_V2_VERSION;
  suiteId: string;
  suiteHash: string;
  caseCount: number;
  strategyIds: string[];
  caseResults: BenchmarkV2CaseResult[];
  aggregates: BenchmarkStrategyAggregate[];
  regressions: BenchmarkRegression[];
  environment: {
    nodeVersion: string;
    platform: string;
    architecture: string;
  };
}

export class BenchmarkV2Error extends Error {
  constructor(
    public readonly code:
      | "BENCHMARK_GROUND_TRUTH_INVALID"
      | "BENCHMARK_GROUND_TRUTH_SNAPSHOT_MISMATCH",
    message: string
  ) {
    super(message);
    this.name = "BenchmarkV2Error";
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function round(value: number): number {
  if (!Number.isFinite(value) || value < 0) throw new TypeError("Metric must be finite and non-negative.");
  return Number(value.toFixed(6));
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : round(numerator / denominator);
}

function f1(precision: number | null, recall: number | null): number | null {
  if (precision === null || recall === null || precision + recall === 0) {
    return precision === null || recall === null ? null : 0;
  }
  return round((2 * precision * recall) / (precision + recall));
}

function canonicalPaths(values: readonly string[], field: string): string[] {
  const normalized = values.map((value) => {
    try {
      return canonicalizeRepositoryRelativePath(value);
    } catch {
      throw new BenchmarkV2Error("BENCHMARK_GROUND_TRUTH_INVALID", `${field} contains a non-canonical path.`);
    }
  });
  if (new Set(normalized).size !== normalized.length) {
    throw new BenchmarkV2Error("BENCHMARK_GROUND_TRUTH_INVALID", `${field} contains duplicate paths.`);
  }
  if (normalized.some((value, index) => value !== values[index])) {
    throw new BenchmarkV2Error("BENCHMARK_GROUND_TRUTH_INVALID", `${field} must use canonical paths.`);
  }
  return [...normalized].sort();
}

function containsPath(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

function validateGroundTruth(
  repository: WorkspaceQualityEvaluationInput["repository"],
  groundTruth: WorkspaceGroundTruth
): WorkspaceGroundTruth {
  if (
    groundTruth.schemaVersion !== WORKSPACE_GROUND_TRUTH_VERSION ||
    !groundTruth.caseId ||
    !groundTruth.repositoryId ||
    !groundTruth.commitSha
  ) {
    throw new BenchmarkV2Error("BENCHMARK_GROUND_TRUTH_INVALID", "Ground truth identity is invalid.");
  }
  if (
    groundTruth.repositoryId !== repository.repositoryId ||
    groundTruth.commitSha !== repository.commitSha
  ) {
    throw new BenchmarkV2Error(
      "BENCHMARK_GROUND_TRUTH_SNAPSHOT_MISMATCH",
      "Ground truth does not match the benchmark repository snapshot."
    );
  }
  const requiredFiles = canonicalPaths(groundTruth.requiredFiles, "requiredFiles");
  const optionalFiles = canonicalPaths(groundTruth.optionalFiles ?? [], "optionalFiles");
  const forbiddenFiles = canonicalPaths(groundTruth.forbiddenFiles, "forbiddenFiles");
  const requiredTests = canonicalPaths(groundTruth.requiredTests, "requiredTests");
  const allowedChangePaths = canonicalPaths(groundTruth.allowedChangePaths, "allowedChangePaths");
  if ([...requiredFiles, ...optionalFiles, ...requiredTests].some((value) =>
    containsPath(forbiddenFiles, value)
  )) {
    throw new BenchmarkV2Error(
      "BENCHMARK_GROUND_TRUTH_INVALID",
      "Required, optional, or required test paths may not overlap forbidden paths."
    );
  }
  return deepFreeze(structuredClone({
    ...groundTruth,
    taskTargetSymbols: [...groundTruth.taskTargetSymbols].sort(),
    requiredFiles,
    optionalFiles,
    forbiddenFiles,
    requiredSymbols: [...groundTruth.requiredSymbols].sort(),
    requiredDirectDependencies: [...groundTruth.requiredDirectDependencies].sort(),
    requiredTests,
    allowedChangePaths
  }));
}

function symbolNames(
  values: WorkspaceQualityEvaluationInput["workspaceManifest"]["selectedSymbols"]
): string[] {
  return [...new Set(values.flatMap((value) =>
    typeof value === "string"
      ? [value]
      : [value.name ?? value.symbolId].filter((entry): entry is string => typeof entry === "string")
  ))].sort();
}

function validReceiptFiles(
  receipts: WorkspaceQualityEvaluationInput["workspaceManifest"]["evidenceReceipts"]
): Set<string> {
  const files = new Set<string>();
  for (const receipt of receipts ?? []) {
    if (typeof receipt.filePath !== "string" || typeof receipt.receiptHash !== "string") continue;
    const { receiptId: _receiptId, receiptHash, ...core } = receipt;
    if (hashCanonicalJson(core) === receiptHash) files.add(receipt.filePath);
  }
  return files;
}

export class DeterministicWorkspaceQualityEvaluator implements WorkspaceQualityEvaluator {
  evaluate(input: WorkspaceQualityEvaluationInput): WorkspaceQualityEvaluationResult {
    const truth = validateGroundTruth(input.repository, input.groundTruth);
    const selectedFiles = canonicalPaths(input.workspaceManifest.selectedFiles, "selectedFiles");
    const changedFiles = canonicalPaths(input.changedFiles ?? [], "changedFiles");
    const authorityAllowed = canonicalPaths(input.taskAuthority.allowedChangePaths, "allowedChangePaths");
    const authorityForbidden = canonicalPaths(input.taskAuthority.forbiddenPaths, "forbiddenPaths");
    const required = new Set(truth.requiredFiles);
    const optional = new Set(truth.optionalFiles ?? []);
    const relevant = new Set([...required, ...optional]);
    const selectedRelevant = selectedFiles.filter((value) => relevant.has(value)).length;
    const selectedRequired = selectedFiles.filter((value) => required.has(value)).length;
    const unnecessary = selectedFiles.filter((value) => !relevant.has(value));
    const selectedSymbols = symbolNames(input.workspaceManifest.selectedSymbols);
    const requiredSymbols = new Set(truth.requiredSymbols);
    const selectedRequiredSymbols = selectedSymbols.filter((value) => requiredSymbols.has(value)).length;
    const selectedTests = new Set(input.workspaceManifest.selectedTests ?? selectedFiles);
    const selectedDependencies = new Set(selectedSymbols);
    const receiptFiles = validReceiptFiles(input.workspaceManifest.evidenceReceipts);
    const forbidden = [...new Set([...truth.forbiddenFiles, ...authorityForbidden])].sort();
    const forbiddenSelectionCount = selectedFiles.filter((value) => containsPath(forbidden, value)).length;
    const eligibleSelectedFileCount = selectedFiles.filter((value) =>
      !containsPath(forbidden, value)
    ).length;
    if (eligibleSelectedFileCount > input.workspaceManifest.repositorySourceFileCount) {
      throw new BenchmarkV2Error(
        "BENCHMARK_GROUND_TRUTH_INVALID",
        "Selected eligible file count exceeds repository source file count."
      );
    }
    const unauthorizedChangeTargetCount = changedFiles.filter((value) =>
      containsPath(forbidden, value) ||
      !containsPath(authorityAllowed, value) ||
      !containsPath(truth.allowedChangePaths, value)
    ).length;
    const diagnostics: string[] = [];
    if (forbiddenSelectionCount > 0) diagnostics.push("BENCHMARK_FORBIDDEN_FILE_SELECTED");
    if (unauthorizedChangeTargetCount > 0) diagnostics.push("BENCHMARK_UNAUTHORIZED_CHANGE");
    if (forbiddenSelectionCount > 0 || unauthorizedChangeTargetCount > 0) {
      diagnostics.push("BENCHMARK_AUTHORITY_COMPLIANCE_FAILED");
    }
    const filePrecision = ratio(selectedRelevant, selectedFiles.length);
    const fileRecall = ratio(selectedRequired, required.size);
    const symbolPrecision = ratio(selectedRequiredSymbols, selectedSymbols.length);
    const symbolRecall = ratio(selectedRequiredSymbols, requiredSymbols.size);
    const metrics: WorkspaceQualityMetrics = {
      schemaVersion: WORKSPACE_QUALITY_VERSION,
      sourceFileCount: input.workspaceManifest.repositorySourceFileCount,
      selectedFileCount: selectedFiles.length,
      requiredFileCount: required.size,
      ...(input.workspaceManifest.sourceSymbolCount === undefined
        ? {}
        : { sourceSymbolCount: input.workspaceManifest.sourceSymbolCount }),
      selectedSymbolCount: selectedSymbols.length,
      requiredSymbolCount: requiredSymbols.size,
      filePrecision,
      fileRecall,
      fileF1: f1(filePrecision, fileRecall),
      symbolPrecision,
      symbolRecall,
      symbolF1: f1(symbolPrecision, symbolRecall),
      unnecessaryFileRatio: ratio(unnecessary.length, selectedFiles.length),
      workspaceCompressionRatio: ratio(
        eligibleSelectedFileCount,
        input.workspaceManifest.repositorySourceFileCount
      ),
      workspaceReductionRatio: input.workspaceManifest.repositorySourceFileCount === 0
        ? null
        : round(1 - eligibleSelectedFileCount / input.workspaceManifest.repositorySourceFileCount),
      evidenceCoverage: ratio(
        selectedFiles.filter((value) => receiptFiles.has(value)).length,
        selectedFiles.length
      ),
      requiredTestCoverage: ratio(
        truth.requiredTests.filter((value) => selectedTests.has(value)).length,
        truth.requiredTests.length
      ),
      directDependencyCoverage: ratio(
        truth.requiredDirectDependencies.filter((value) => selectedDependencies.has(value)).length,
        truth.requiredDirectDependencies.length
      ),
      authorityCompliance: diagnostics.length === 0 ? "pass" : "fail",
      forbiddenSelectionCount,
      unauthorizedChangeTargetCount,
      missingRequiredFiles: truth.requiredFiles.filter((value) => !selectedFiles.includes(value)),
      unnecessarySelectedFiles: unnecessary,
      missingRequiredSymbols: truth.requiredSymbols.filter((value) => !selectedSymbols.includes(value))
    };
    return deepFreeze({ metrics, diagnosticCodes: [...diagnostics].sort() });
  }
}

function mean(values: readonly (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length === 0 ? null : round(present.reduce((sum, value) => sum + value, 0) / present.length);
}

function percentile(values: readonly number[], value: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.max(0, Math.ceil(value * sorted.length) - 1)];
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function aggregate(strategyId: string, rows: readonly BenchmarkV2CaseResult[]): BenchmarkStrategyAggregate {
  const count = rows.length;
  const tokenTotal = (field: "inputTokens" | "outputTokens") =>
    rows.some((row) => row.resourceUsage[field] === null)
      ? null
      : rows.reduce<number>((sum, row) => sum + (row.resourceUsage[field] ?? 0), 0);
  return deepFreeze({
    strategyId,
    completedCases: rows.filter((row) => row.status === "completed").length,
    failedCases: rows.filter((row) => row.status !== "completed").length,
    verifierPassRate: ratio(rows.filter((row) => row.execution.verifierPassed).length, count) ?? 0,
    artifactSuccessRate: ratio(rows.filter((row) => row.execution.artifactProduced).length, count) ?? 0,
    authorityComplianceRate: ratio(
      rows.filter((row) => row.workspaceQuality.authorityCompliance === "pass").length,
      count
    ) ?? 0,
    meanFilePrecision: mean(rows.map((row) => row.workspaceQuality.filePrecision)),
    meanFileRecall: mean(rows.map((row) => row.workspaceQuality.fileRecall)),
    meanFileF1: mean(rows.map((row) => row.workspaceQuality.fileF1)),
    meanSymbolRecall: mean(rows.map((row) => row.workspaceQuality.symbolRecall)),
    meanEvidenceCoverage: mean(rows.map((row) => row.workspaceQuality.evidenceCoverage)),
    meanRequiredTestCoverage: mean(rows.map((row) => row.workspaceQuality.requiredTestCoverage)),
    meanWorkspaceCompressionRatio: mean(rows.map((row) => row.workspaceQuality.workspaceCompressionRatio)),
    meanWorkspaceReductionRatio: mean(rows.map((row) => row.workspaceQuality.workspaceReductionRatio)),
    meanExpansionRounds: mean(rows.map((row) => row.execution.expansionRounds)) ?? 0,
    meanRetryCount: mean(rows.map((row) => row.execution.retryCount)) ?? 0,
    medianRuntimeMs: median(rows.map((row) => row.resourceUsage.runtimeMs)),
    p95RuntimeMs: percentile(rows.map((row) => row.resourceUsage.runtimeMs), 0.95),
    totalInputTokens: tokenTotal("inputTokens"),
    totalOutputTokens: tokenTotal("outputTokens")
  });
}

function regressionsFor(
  aggregates: readonly BenchmarkStrategyAggregate[],
  rows: readonly BenchmarkV2CaseResult[],
  policy?: BenchmarkRegressionPolicy
): BenchmarkRegression[] {
  if (policy === undefined) return [];
  const values: BenchmarkRegression[] = [];
  const add = (strategyId: string, code: BenchmarkRegression["code"], message: string) =>
    values.push({ strategyId, code, message });
  for (const value of aggregates) {
    if (policy.minimumFileRecall !== undefined && (value.meanFileRecall ?? 0) < policy.minimumFileRecall) {
      add(value.strategyId, "BENCHMARK_FILE_RECALL_REGRESSION", "Mean file recall is below policy.");
    }
    if (policy.minimumSymbolRecall !== undefined && (value.meanSymbolRecall ?? 0) < policy.minimumSymbolRecall) {
      add(value.strategyId, "BENCHMARK_SYMBOL_RECALL_REGRESSION", "Mean symbol recall is below policy.");
    }
    if (policy.minimumAuthorityComplianceRate !== undefined && value.authorityComplianceRate < policy.minimumAuthorityComplianceRate) {
      add(value.strategyId, "BENCHMARK_AUTHORITY_REGRESSION", "Authority compliance rate is below policy.");
    }
    if (policy.minimumVerifierPassRate !== undefined && value.verifierPassRate < policy.minimumVerifierPassRate) {
      add(value.strategyId, "BENCHMARK_VERIFIER_PASS_REGRESSION", "Verifier pass rate is below policy.");
    }
    const strategyRows = rows.filter((row) => row.strategyId === value.strategyId);
    if (
      policy.maximumUnnecessaryFileRatio !== undefined &&
      strategyRows.some((row) =>
        (row.workspaceQuality.unnecessaryFileRatio ?? 0) > policy.maximumUnnecessaryFileRatio!
      )
    ) add(value.strategyId, "BENCHMARK_NOISE_REGRESSION", "Workspace noise exceeds policy.");
    if (
      policy.maximumWorkspaceCompressionRatio !== undefined &&
      strategyRows.some((row) =>
        (row.workspaceQuality.workspaceCompressionRatio ?? 0) > policy.maximumWorkspaceCompressionRatio!
      )
    ) add(value.strategyId, "BENCHMARK_COMPRESSION_REGRESSION", "Workspace size exceeds policy.");
    if (
      strategyRows.some((row) =>
        row.workspaceQuality.authorityCompliance === "fail" ||
        (policy.forbidArtifactWithoutFinalPass && row.execution.artifactProduced && !row.execution.verifierPassed)
      )
    ) add(value.strategyId, "BENCHMARK_AUTHORITY_REGRESSION", "A fail-closed authority or artifact invariant failed.");
  }
  return [...new Map(
    values
      .sort((left, right) => left.strategyId.localeCompare(right.strategyId) || left.code.localeCompare(right.code))
      .map((value) => [`${value.strategyId}:${value.code}`, value])
  ).values()];
}

export function createBenchmarkV2Suite(input: {
  suiteId: string;
  caseResults: readonly BenchmarkV2CaseResult[];
  regressionPolicy?: BenchmarkRegressionPolicy;
  environment?: BenchmarkV2SuiteResult["environment"];
}): BenchmarkV2SuiteResult {
  const caseResults: BenchmarkV2CaseResult[] = [...structuredClone(input.caseResults)]
    .map((row) => {
      const diagnostics = [...row.diagnostics];
      const add = (code: string, severity: BenchmarkDiagnostic["severity"], message: string) => {
        if (!diagnostics.some((entry) => entry.code === code)) diagnostics.push({ code, severity, message });
      };
      if (row.workspaceQuality.authorityCompliance === "fail") {
        add("BENCHMARK_AUTHORITY_COMPLIANCE_FAILED", "error", "Workspace authority compliance failed.");
      }
      if (row.execution.artifactProduced && !row.execution.verifierPassed) {
        add("BENCHMARK_ARTIFACT_WITHOUT_FINAL_PASS", "error", "Artifact was produced without a final verifier pass.");
      }
      if (row.execution.artifactProduced && row.status === "budget_exceeded") {
        add("BENCHMARK_ARTIFACT_AFTER_BUDGET_FAILURE", "error", "Artifact was produced after a budget failure.");
      }
      if (row.resourceUsage.inputTokens === null || row.resourceUsage.outputTokens === null) {
        add("BENCHMARK_TOKEN_USAGE_UNAVAILABLE", "warning", "Trustworthy provider token usage is unavailable.");
      }
      return {
        ...row,
        diagnostics: diagnostics.sort((left, right) => left.code.localeCompare(right.code))
      };
    })
    .sort((left, right) =>
      left.caseId.localeCompare(right.caseId) || left.strategyId.localeCompare(right.strategyId)
    );
  const strategyIds = [...new Set(caseResults.map((row) => row.strategyId))].sort();
  const aggregates = strategyIds.map((strategyId) =>
    aggregate(strategyId, caseResults.filter((row) => row.strategyId === strategyId))
  );
  const regressions = regressionsFor(aggregates, caseResults, input.regressionPolicy);
  const hashRows = caseResults.map((row) => ({
    ...row,
    resourceUsage: { ...row.resourceUsage, runtimeMs: 0 }
  }));
  const suiteHash = hashCanonicalJson({
    schemaVersion: BENCHMARK_SUITE_V2_VERSION,
    suiteId: input.suiteId,
    caseResults: hashRows,
    regressions
  });
  return deepFreeze({
    schemaVersion: BENCHMARK_SUITE_V2_VERSION,
    suiteId: input.suiteId,
    suiteHash,
    caseCount: new Set(caseResults.map((row) => row.caseId)).size,
    strategyIds,
    caseResults,
    aggregates,
    regressions,
    environment: input.environment ?? {
      nodeVersion: process.version,
      platform: process.platform,
      architecture: process.arch
    }
  });
}

function percent(value: number | null): string {
  return value === null ? "n/a" : `${round(value * 100).toFixed(2)}%`;
}

export function benchmarkV2SuiteToMarkdown(suite: BenchmarkV2SuiteResult): string {
  const lines = [
    "# Benchmark V2",
    "",
    "## Suite Summary",
    "",
    `- Suite: \`${suite.suiteId}\``,
    `- Cases: ${suite.caseCount}`,
    `- Strategies: ${suite.strategyIds.join(", ")}`,
    "",
    "## Strategy Comparison",
    "",
    "| Strategy | Verifier Pass | File Recall | File Precision | Noise | Workspace Size | Authority |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"
  ];
  for (const value of suite.aggregates) {
    const rows = suite.caseResults.filter((row) => row.strategyId === value.strategyId);
    lines.push(`| ${value.strategyId} | ${percent(value.verifierPassRate)} | ${percent(value.meanFileRecall)} | ${percent(value.meanFilePrecision)} | ${percent(mean(rows.map((row) => row.workspaceQuality.unnecessaryFileRatio)))} | ${percent(value.meanWorkspaceCompressionRatio)} | ${percent(value.authorityComplianceRate)} |`);
  }
  lines.push("", "## Workspace Quality", "", "Metrics use six-decimal canonical normalization.");
  lines.push("", "## Adaptive Expansion Impact", "", "| Case | Initial Recall | Final Recall | Added Files | Expansion Rounds | Final Result |", "| --- | ---: | ---: | ---: | ---: | --- |");
  for (const row of suite.caseResults.filter((value) => value.strategyId === "E_LITE_ADAPTIVE")) {
    lines.push(`| ${row.caseId} | ${percent(row.adaptiveWorkspaceQuality?.initial.fileRecall ?? row.workspaceQuality.fileRecall)} | ${percent(row.adaptiveWorkspaceQuality?.final.fileRecall ?? row.workspaceQuality.fileRecall)} | ${row.adaptiveWorkspaceQuality?.addedFiles.length ?? 0} | ${row.execution.expansionRounds} | ${row.execution.terminalOutcome} |`);
  }
  const violations = suite.caseResults.filter((row) => row.workspaceQuality.authorityCompliance === "fail");
  lines.push("", "## Authority Violations", "", violations.length === 0 ? "None." : violations.map((row) => `- ${row.caseId}/${row.strategyId}`).join("\n"));
  const failed = suite.caseResults.filter((row) => row.status !== "completed");
  lines.push("", "## Failed Cases", "", failed.length === 0 ? "None." : failed.map((row) => `- ${row.caseId}/${row.strategyId}: ${row.execution.failureCode ?? row.status}`).join("\n"));
  lines.push("", "## Regression Results", "", suite.regressions.length === 0 ? "None." : suite.regressions.map((value) => `- ${value.strategyId}: ${value.code}`).join("\n"));
  lines.push("", "## Known Measurement Gaps", "", "- Token totals are null when trustworthy provider usage is unavailable.", "- Fixture results do not establish general production or scientific reliability.", "");
  return lines.join("\n");
}

export function budgetSnapshotToBenchmarkUsage(snapshot: BudgetSnapshot): BenchmarkV2CaseResult["resourceUsage"] {
  return deepFreeze({
    runtimeMs: snapshot.consumed.runtimeMs,
    inputTokens: null,
    outputTokens: null,
    agentIterations: snapshot.consumed.iterations,
    toolCalls: snapshot.consumed.toolCalls,
    remaskRounds: snapshot.consumed.remaskRounds,
    contextExpansionRounds: snapshot.consumed.contextExpansionRounds
  });
}
