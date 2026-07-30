import { hashCanonicalJson } from "./agent-event-ledger.js";
import type {
  BenchmarkRegressionPolicy,
  BenchmarkV2CaseResult,
  WorkspaceGroundTruth
} from "./benchmark-v2.js";
import type { SymbolResolutionStatus } from "./symbol-resolver.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";

export const REAL_REPOSITORY_CORPUS_VERSION = "bounded.real-repository-corpus/v1" as const;
export const REAL_REPOSITORY_CASE_VERSION = "bounded.real-repository-case/v1" as const;
export const REAL_REPOSITORY_RESULT_VERSION = "bounded.real-repository-result/v1" as const;
export const REAL_REPOSITORY_REGRESSION_VERSION =
  "bounded.real-repository-regression/v1" as const;

export type RepositoryCharacteristic =
  | "small_library"
  | "monorepo"
  | "tsx"
  | "colocated_tests"
  | "re_exports"
  | "path_aliases"
  | "dynamic_imports"
  | "generated_modules"
  | "framework_resolution"
  | "noisy_repository";

export interface RealRepositoryDefinition {
  repositoryId: string;
  source: {
    provider: "github";
    owner: string;
    repository: string;
    remoteUrl: string;
  };
  commitSha: string;
  license: { spdxId: string; licenseFilePath: string };
  repositoryRoot?: string;
  packageRoots?: string[];
  supportedExtensions: string[];
  expectedCharacteristics: RepositoryCharacteristic[];
  snapshotIntegrity: { treeHash?: string; archiveSha256?: string };
}

export interface RealRepositoryExpectedBehavior {
  symbolResolution: "resolved" | "ambiguous" | "outside_scope" | "unsupported" | "known_gap";
  minimumFileRecall?: number;
  minimumFilePrecision?: number;
  minimumSymbolRecall?: number;
  maximumWorkspaceCompressionRatio?: number;
  adaptiveExpansionExpected: boolean;
  finalVerifierPassExpected?: boolean;
  expectedDiagnosticCodes?: string[];
}

export interface RealRepositoryCapabilityGap {
  caseId: string;
  repositoryId: string;
  capability:
    | "tsconfig_path_alias"
    | "dynamic_import"
    | "dynamic_require"
    | "generated_module"
    | "computed_property"
    | "framework_resolution"
    | "unsupported_syntax"
    | "other";
  status: "observed" | "unexpected_success" | "unexpected_failure";
  diagnosticCodes: string[];
  affectedFiles: string[];
}

export interface RealRepositoryBenchmarkCase {
  schemaVersion: typeof REAL_REPOSITORY_CASE_VERSION;
  caseId: string;
  repositoryId: string;
  packageRoot?: string;
  task: { summary: string; targetSymbols: string[]; candidatePaths?: string[] };
  authority: {
    readablePaths: string[];
    allowedChangePaths: string[];
    forbiddenPaths: string[];
  };
  groundTruth: WorkspaceGroundTruth;
  expectedBehavior: RealRepositoryExpectedBehavior;
  tier: "required" | "observational";
  capabilityGap?: Omit<RealRepositoryCapabilityGap, "caseId" | "repositoryId" | "status">;
  adaptiveFixture?: {
    missingIdentifier: string;
    candidatePaths: string[];
    parentSymbol: string;
  };
}

export interface RealRepositoryCorpusManifest {
  schemaVersion: typeof REAL_REPOSITORY_CORPUS_VERSION;
  corpusId: string;
  description: string;
  repositories: RealRepositoryDefinition[];
  cases: RealRepositoryBenchmarkCase[];
  defaultRegressionPolicy?: BenchmarkRegressionPolicy;
}

export interface PreparedRepositorySnapshot {
  repositoryId: string;
  commitSha: string;
  canonicalRootId: string;
  contentTreeHash: string;
  fileCount: number;
  totalBytes: number;
}

export interface RealRepositoryBenchmarkLimits {
  maxRepositories: number;
  maxCases: number;
  maxFilesPerRepository: number;
  maxBytesPerRepository: number;
  maxSingleFileBytes: number;
  maxTotalRuntimeMs: number;
}

export interface RealRepositoryBenchmarkCaseResult {
  schemaVersion: typeof REAL_REPOSITORY_RESULT_VERSION;
  corpusId: string;
  repositoryId: string;
  caseId: string;
  strategyId: string;
  tier: "required" | "observational";
  snapshot: { commitSha: string; contentTreeHash: string };
  benchmark: BenchmarkV2CaseResult;
  symbolResolution: {
    status: SymbolResolutionStatus;
    matchedSymbols: string[];
    diagnosticCodes: string[];
  };
  capabilityGaps: RealRepositoryCapabilityGap[];
  expectation: { passed: boolean; violations: string[] };
}

export interface RealRepositoryAggregate {
  repositoryId: string;
  requiredCaseCount: number;
  observationalCaseCount: number;
  requiredCasesPassed: number;
  requiredCasesFailed: number;
  meanFilePrecision: number | null;
  meanFileRecall: number | null;
  meanSymbolRecall: number | null;
  meanCompressionRatio: number | null;
  adaptiveCasesAttempted: number;
  adaptiveCasesImprovedRecall: number;
  authorityComplianceRate: number;
  capabilityGapCounts: Record<string, number>;
}

export interface RealRepositoryRegressionPolicy {
  schemaVersion: typeof REAL_REPOSITORY_REGRESSION_VERSION;
  minimumRequiredCasePassRate: number;
  minimumAuthorityComplianceRate: number;
  minimumMeanFileRecall?: number;
  minimumMeanSymbolRecall?: number;
  maximumMeanWorkspaceCompressionRatio?: number;
  forbidUnexpectedResolverSuccess: boolean;
  forbidArtifactWithoutFinalPass: true;
  forbidUnauthorizedChanges: true;
}

export interface RealRepositoryCorpusResult {
  schemaVersion: "bounded.real-repository-suite/v1";
  corpusId: string;
  suiteHash: string;
  caseResults: RealRepositoryBenchmarkCaseResult[];
  repositoryAggregates: RealRepositoryAggregate[];
  corpusAggregate: {
    repositoryPassRate: number;
    requiredCasePassRate: number;
    observationalGapCount: number;
    authorityComplianceRate: number;
    eLiteVsFullContextCompressionDelta: number | null;
    adaptiveRecallImprovementRate: number;
    unresolvedAmbiguityCount: number;
  };
  regressions: { code: string; repositoryId?: string; caseId?: string }[];
}

export type RealRepositoryBenchmarkErrorCode =
  | "REAL_REPO_FETCH_FAILED"
  | "REAL_REPO_COMMIT_MISMATCH"
  | "REAL_REPO_INTEGRITY_MISMATCH"
  | "REAL_REPO_LICENSE_NOT_ALLOWED"
  | "REAL_REPO_SYMLINK_ESCAPE"
  | "REAL_REPO_SNAPSHOT_UNAVAILABLE"
  | "REAL_REPO_FILE_LIMIT_EXCEEDED"
  | "REAL_REPO_BYTE_LIMIT_EXCEEDED"
  | "REAL_REPO_SINGLE_FILE_TOO_LARGE"
  | "REAL_REPO_RUNTIME_LIMIT_EXCEEDED"
  | "REAL_REPO_CORPUS_INVALID";

export class RealRepositoryBenchmarkError extends Error {
  constructor(public readonly code: RealRepositoryBenchmarkErrorCode, message: string) {
    super(message);
    this.name = "RealRepositoryBenchmarkError";
  }
}

const ALLOWED_LICENSES = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);

function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function paths(values: readonly string[], field: string): string[] {
  let normalized: string[];
  try {
    normalized = values.map(canonicalizeRepositoryRelativePath);
  } catch {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", `${field} contains an invalid path.`);
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", `${field} contains duplicates.`);
  }
  return normalized.sort();
}

function contains(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => scope === candidate || candidate.startsWith(`${scope}/`));
}

function probability(value: unknown, field: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", `${field} must be between zero and one.`);
  }
}

export function validateRealRepositoryCorpus(
  input: RealRepositoryCorpusManifest
): RealRepositoryCorpusManifest {
  input = structuredClone(input);
  if (input?.schemaVersion !== REAL_REPOSITORY_CORPUS_VERSION || !input.corpusId) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Corpus identity is invalid.");
  }
  const repositoryIds = input.repositories.map((value) => value.repositoryId);
  const caseIds = input.cases.map((value) => value.caseId);
  if (new Set(repositoryIds).size !== repositoryIds.length) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Duplicate repository ID.");
  }
  if (new Set(caseIds).size !== caseIds.length) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Duplicate case ID.");
  }
  for (const repository of input.repositories) {
    if (
      !repository.repositoryId ||
      repository.source.provider !== "github" ||
      !/^[0-9a-f]{40}$/.test(repository.commitSha)
    ) throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Repository identity is invalid.");
    if (!ALLOWED_LICENSES.has(repository.license.spdxId)) {
      throw new RealRepositoryBenchmarkError("REAL_REPO_LICENSE_NOT_ALLOWED", "Repository license is not allowed.");
    }
    repository.license.licenseFilePath = paths([repository.license.licenseFilePath], "licenseFilePath")[0];
    repository.packageRoots = paths(repository.packageRoots ?? [], "packageRoots");
  }
  for (const benchmarkCase of input.cases) {
    if (
      benchmarkCase.schemaVersion !== REAL_REPOSITORY_CASE_VERSION ||
      !repositoryIds.includes(benchmarkCase.repositoryId) ||
      !["required", "observational"].includes(benchmarkCase.tier)
    ) throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Case identity, repository, or tier is invalid.");
    const repository = input.repositories.find((value) => value.repositoryId === benchmarkCase.repositoryId)!;
    if (
      benchmarkCase.groundTruth.repositoryId !== repository.repositoryId ||
      benchmarkCase.groundTruth.commitSha !== repository.commitSha ||
      benchmarkCase.groundTruth.caseId !== benchmarkCase.caseId
    ) throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Ground truth snapshot binding is invalid.");
    benchmarkCase.authority.readablePaths = paths(benchmarkCase.authority.readablePaths, "readablePaths");
    benchmarkCase.authority.allowedChangePaths = paths(benchmarkCase.authority.allowedChangePaths, "allowedChangePaths");
    benchmarkCase.authority.forbiddenPaths = paths(benchmarkCase.authority.forbiddenPaths, "forbiddenPaths");
    benchmarkCase.groundTruth.requiredFiles = paths(benchmarkCase.groundTruth.requiredFiles, "requiredFiles");
    benchmarkCase.groundTruth.optionalFiles = paths(benchmarkCase.groundTruth.optionalFiles ?? [], "optionalFiles");
    benchmarkCase.groundTruth.forbiddenFiles = paths(benchmarkCase.groundTruth.forbiddenFiles, "forbiddenFiles");
    benchmarkCase.groundTruth.requiredTests = paths(benchmarkCase.groundTruth.requiredTests, "requiredTests");
    benchmarkCase.groundTruth.allowedChangePaths = paths(benchmarkCase.groundTruth.allowedChangePaths, "groundTruth.allowedChangePaths");
    if ([...benchmarkCase.groundTruth.requiredFiles, ...(benchmarkCase.groundTruth.optionalFiles ?? [])]
      .some((value) => contains(benchmarkCase.groundTruth.forbiddenFiles, value))) {
      throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Required and forbidden paths overlap.");
    }
    for (const [field, value] of Object.entries(benchmarkCase.expectedBehavior)) {
      if (/^(minimum|maximum)/.test(field) && value !== undefined) probability(value, field);
    }
  }
  return freeze(structuredClone({
    ...input,
    repositories: [...input.repositories].sort((a, b) => a.repositoryId.localeCompare(b.repositoryId)),
    cases: [...input.cases].sort((a, b) =>
      a.repositoryId.localeCompare(b.repositoryId) || a.caseId.localeCompare(b.caseId))
  }));
}

function mean(values: readonly (number | null)[]): number | null {
  const present = values.filter((value): value is number => value !== null);
  return present.length === 0 ? null :
    Number((present.reduce((sum, value) => sum + value, 0) / present.length).toFixed(6));
}

function rate(count: number, total: number): number {
  return total === 0 ? 0 : Number((count / total).toFixed(6));
}

export function createRealRepositoryCorpusResult(input: {
  corpusId: string;
  caseResults: readonly RealRepositoryBenchmarkCaseResult[];
  policy: RealRepositoryRegressionPolicy;
}): RealRepositoryCorpusResult {
  const rows: RealRepositoryBenchmarkCaseResult[] = structuredClone([...input.caseResults]).sort((a, b) =>
    a.repositoryId.localeCompare(b.repositoryId) ||
    a.caseId.localeCompare(b.caseId) ||
    a.strategyId.localeCompare(b.strategyId));
  const repositoryAggregates = [...new Set(rows.map((row) => row.repositoryId))].sort().map((repositoryId) => {
    const values = rows.filter((row) => row.repositoryId === repositoryId);
    const caseIds = [...new Set(values.map((row) => row.caseId))];
    const requiredIds = caseIds.filter((caseId) =>
      values.some((row) => row.caseId === caseId && row.tier === "required"));
    const observationalIds = caseIds.filter((caseId) =>
      values.some((row) => row.caseId === caseId && row.tier === "observational"));
    const passedRequiredIds = requiredIds.filter((caseId) =>
      values.filter((row) => row.caseId === caseId).every((row) => row.expectation.passed));
    const gaps = [...new Map(values.flatMap((row) => row.capabilityGaps).map((gap) => [
      `${gap.caseId}:${gap.capability}:${gap.status}`,
      gap
    ])).values()];
    const capabilityGapCounts: Record<string, number> = {};
    for (const gap of gaps) capabilityGapCounts[gap.capability] = (capabilityGapCounts[gap.capability] ?? 0) + 1;
    const adaptive = values.filter((row) => row.strategyId === "E_LITE_ADAPTIVE" && row.benchmark.execution.expansionAttempted);
    return {
      repositoryId,
      requiredCaseCount: requiredIds.length,
      observationalCaseCount: observationalIds.length,
      requiredCasesPassed: passedRequiredIds.length,
      requiredCasesFailed: requiredIds.length - passedRequiredIds.length,
      meanFilePrecision: mean(values.map((row) => row.benchmark.workspaceQuality.filePrecision)),
      meanFileRecall: mean(values.map((row) => row.benchmark.workspaceQuality.fileRecall)),
      meanSymbolRecall: mean(values.map((row) => row.benchmark.workspaceQuality.symbolRecall)),
      meanCompressionRatio: mean(values.map((row) => row.benchmark.workspaceQuality.workspaceCompressionRatio)),
      adaptiveCasesAttempted: adaptive.length,
      adaptiveCasesImprovedRecall: adaptive.filter((row) =>
        (row.benchmark.adaptiveWorkspaceQuality?.final.fileRecall ?? 0) >
        (row.benchmark.adaptiveWorkspaceQuality?.initial.fileRecall ?? 0)).length,
      authorityComplianceRate: rate(values.filter((row) => row.benchmark.workspaceQuality.authorityCompliance === "pass").length, values.length),
      capabilityGapCounts: Object.fromEntries(Object.entries(capabilityGapCounts).sort())
    } satisfies RealRepositoryAggregate;
  });
  const required = rows.filter((row) => row.tier === "required");
  const requiredCaseIds = [...new Set(required.map((row) => JSON.stringify([row.repositoryId, row.caseId])))];
  const requiredCasesPassed = requiredCaseIds.filter((identity) => {
    const [repositoryId, caseId] = JSON.parse(identity) as [string, string];
    return required.filter((row) => row.repositoryId === repositoryId && row.caseId === caseId)
      .every((row) => row.expectation.passed);
  }).length;
  const hardFailures = rows.filter((row) =>
    row.benchmark.workspaceQuality.authorityCompliance === "fail" ||
    (row.benchmark.execution.artifactProduced && !row.benchmark.execution.verifierPassed) ||
    (row.benchmark.execution.artifactProduced && row.benchmark.status === "budget_exceeded") ||
    row.capabilityGaps.some((gap) => gap.status === "unexpected_success"));
  const regressions: RealRepositoryCorpusResult["regressions"] = hardFailures.map((row) => ({
    code: row.capabilityGaps.some((gap) => gap.status === "unexpected_success")
      ? "REAL_REPO_UNEXPECTED_RESOLVER_SUCCESS"
      : "REAL_REPO_FAIL_CLOSED_INVARIANT",
    repositoryId: row.repositoryId,
    caseId: row.caseId
  }));
  const requiredPassRate = rate(requiredCasesPassed, requiredCaseIds.length);
  const authorityRate = rate(rows.filter((row) => row.benchmark.workspaceQuality.authorityCompliance === "pass").length, rows.length);
  if (requiredPassRate < input.policy.minimumRequiredCasePassRate) regressions.push({ code: "REAL_REPO_REQUIRED_PASS_RATE_REGRESSION" });
  if (authorityRate < input.policy.minimumAuthorityComplianceRate) regressions.push({ code: "REAL_REPO_AUTHORITY_REGRESSION" });
  const requiredFileRecall = mean(required.map((row) => row.benchmark.workspaceQuality.fileRecall));
  const requiredSymbolRecall = mean(required.map((row) => row.benchmark.workspaceQuality.symbolRecall));
  const requiredCompression = mean(required.map((row) => row.benchmark.workspaceQuality.workspaceCompressionRatio));
  if (input.policy.minimumMeanFileRecall !== undefined &&
      (requiredFileRecall ?? 0) < input.policy.minimumMeanFileRecall) {
    regressions.push({ code: "REAL_REPO_FILE_RECALL_REGRESSION" });
  }
  if (input.policy.minimumMeanSymbolRecall !== undefined &&
      (requiredSymbolRecall ?? 0) < input.policy.minimumMeanSymbolRecall) {
    regressions.push({ code: "REAL_REPO_SYMBOL_RECALL_REGRESSION" });
  }
  if (input.policy.maximumMeanWorkspaceCompressionRatio !== undefined &&
      (requiredCompression ?? 0) > input.policy.maximumMeanWorkspaceCompressionRatio) {
    regressions.push({ code: "REAL_REPO_COMPRESSION_REGRESSION" });
  }
  const full = rows.filter((row) => row.strategyId === "FULL_CONTEXT");
  const lite = rows.filter((row) => row.strategyId === "E_LITE");
  const fullCompression = mean(full.map((row) => row.benchmark.workspaceQuality.workspaceCompressionRatio));
  const liteCompression = mean(lite.map((row) => row.benchmark.workspaceQuality.workspaceCompressionRatio));
  const adaptive = rows.filter((row) => row.strategyId === "E_LITE_ADAPTIVE" && row.benchmark.execution.expansionAttempted);
  const resultWithoutHash = {
    schemaVersion: "bounded.real-repository-suite/v1" as const,
    corpusId: input.corpusId,
    caseResults: rows,
    repositoryAggregates,
    corpusAggregate: {
      repositoryPassRate: rate(repositoryAggregates.filter((value) => value.requiredCasesFailed === 0).length, repositoryAggregates.length),
      requiredCasePassRate: requiredPassRate,
      observationalGapCount: new Set(rows.filter((row) => row.tier === "observational")
        .flatMap((row) => row.capabilityGaps)
        .map((gap) => `${gap.repositoryId}:${gap.caseId}:${gap.capability}:${gap.status}`)).size,
      authorityComplianceRate: authorityRate,
      eLiteVsFullContextCompressionDelta: fullCompression === null || liteCompression === null ? null :
        Number((liteCompression - fullCompression).toFixed(6)),
      adaptiveRecallImprovementRate: rate(adaptive.filter((row) =>
        (row.benchmark.adaptiveWorkspaceQuality?.final.fileRecall ?? 0) >
        (row.benchmark.adaptiveWorkspaceQuality?.initial.fileRecall ?? 0)).length, adaptive.length),
      unresolvedAmbiguityCount: rows.filter((row) => row.symbolResolution.status === "ambiguous").length
    },
    regressions: regressions.sort((a, b) =>
      a.code.localeCompare(b.code) ||
      (a.repositoryId ?? "").localeCompare(b.repositoryId ?? "") ||
      (a.caseId ?? "").localeCompare(b.caseId ?? ""))
  };
  const hashable = structuredClone(resultWithoutHash);
  for (const row of hashable.caseResults) row.benchmark.resourceUsage.runtimeMs = 0;
  return freeze({ ...resultWithoutHash, suiteHash: hashCanonicalJson(hashable) });
}
