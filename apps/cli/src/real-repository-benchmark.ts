import { lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { AdaptiveOneHopExpansionCoordinator, createVerifierExpansionFinding } from "../../../packages/product-runtime/src/adaptive-one-hop-expansion.js";
import {
  BENCHMARK_CASE_V2_VERSION,
  DeterministicWorkspaceQualityEvaluator,
  type BenchmarkV2CaseResult,
  type WorkspaceQualityMetrics
} from "../../../packages/product-runtime/src/benchmark-v2.js";
import { ELiteWorkspaceBuilder, type ELiteWorkspaceManifest } from "../../../packages/product-runtime/src/e-lite-workspace-builder.js";
import { EXECUTION_BUDGET_SCHEMA_VERSION, type ExecutionBudget } from "../../../packages/product-runtime/src/execution-budget.js";
import { hashCanonicalJson } from "../../../packages/product-runtime/src/agent-event-ledger.js";
import {
  REAL_REPOSITORY_REGRESSION_VERSION,
  RealRepositoryBenchmarkError,
  createRealRepositoryCorpusResult,
  validateRealRepositoryCorpus,
  type RealRepositoryBenchmarkCase,
  type RealRepositoryBenchmarkCaseResult,
  type RealRepositoryBenchmarkLimits,
  type RealRepositoryCapabilityGap,
  type RealRepositoryCorpusManifest,
  type RealRepositoryCorpusResult,
  type RealRepositoryDefinition,
  type RealRepositoryRegressionPolicy
} from "../../../packages/product-runtime/src/real-repository-benchmark.js";
import {
  TypeScriptJavaScriptSymbolResolver,
  type SymbolResolutionResult,
  type SymbolResolver
} from "../../../packages/product-runtime/src/symbol-resolver.js";
import { loadPreparedRepositorySnapshot, type LoadedRepositorySnapshot } from "./real-repository-snapshot.js";

const STRATEGIES = ["FULL_CONTEXT", "E_LITE", "E_LITE_ADAPTIVE"] as const;
const LIMITS: RealRepositoryBenchmarkLimits = {
  maxRepositories: 8,
  maxCases: 64,
  maxFilesPerRepository: 30_000,
  maxBytesPerRepository: 256 * 1024 * 1024,
  maxSingleFileBytes: 4 * 1024 * 1024,
  maxTotalRuntimeMs: 30 * 60 * 1000
};
const EXECUTION_BUDGET: ExecutionBudget = {
  schemaVersion: EXECUTION_BUDGET_SCHEMA_VERSION,
  maxRuntimeMs: 60_000,
  maxAgentIterations: 8,
  maxToolCalls: 100,
  maxChangedFiles: 4,
  maxRemaskRounds: 0,
  maxContextExpansionRounds: 1
};
const POLICY: RealRepositoryRegressionPolicy = {
  schemaVersion: REAL_REPOSITORY_REGRESSION_VERSION,
  minimumRequiredCasePassRate: 1,
  minimumAuthorityComplianceRate: 1,
  forbidUnexpectedResolverSuccess: true,
  forbidArtifactWithoutFinalPass: true,
  forbidUnauthorizedChanges: true
};
const REPORT_ONLY_POLICY: RealRepositoryRegressionPolicy = {
  ...POLICY,
  minimumRequiredCasePassRate: 0,
  minimumAuthorityComplianceRate: 0
};

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function inScope(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

async function assertPreparedCorpusPaths(
  definition: RealRepositoryDefinition,
  cases: readonly RealRepositoryBenchmarkCase[],
  rootPath: string
): Promise<void> {
  const entries = [
    ...(definition.packageRoots ?? []),
    ...cases.flatMap((benchmarkCase) => [
      ...(benchmarkCase.task.candidatePaths ?? []),
      ...benchmarkCase.authority.readablePaths,
      ...benchmarkCase.authority.allowedChangePaths,
      ...benchmarkCase.authority.forbiddenPaths,
      ...benchmarkCase.groundTruth.requiredFiles,
      ...(benchmarkCase.groundTruth.optionalFiles ?? []),
      ...benchmarkCase.groundTruth.requiredTests
    ])
  ];
  for (const relativePath of [...new Set(entries)].sort()) {
    try {
      await lstat(path.join(rootPath, ...relativePath.split("/")));
    } catch {
      throw new RealRepositoryBenchmarkError(
        "REAL_REPO_CORPUS_INVALID",
        `Checked-in corpus path is absent from ${definition.repositoryId}: ${relativePath}`
      );
    }
  }
}

function makeMetrics(
  benchmarkCase: RealRepositoryBenchmarkCase,
  selectedFiles: string[],
  selectedSymbols: string[],
  selectedTests: string[],
  sourceFileCount: number,
  receipts: ELiteWorkspaceManifest["evidenceReceipts"] = []
): WorkspaceQualityMetrics {
  return new DeterministicWorkspaceQualityEvaluator().evaluate({
    repository: {
      repositoryId: benchmarkCase.repositoryId,
      commitSha: benchmarkCase.groundTruth.commitSha
    },
    groundTruth: benchmarkCase.groundTruth,
    workspaceManifest: {
      selectedFiles: [...new Set(selectedFiles)].sort(),
      selectedSymbols: [...new Set(selectedSymbols)].sort(),
      selectedTests: [...new Set(selectedTests)].sort(),
      evidenceReceipts: receipts.map((value) => ({
        filePath: value.filePath,
        receiptHash: value.receiptHash,
        receiptId: value.receiptId,
        reasonCode: value.reasonCode,
        parentSelection: value.parentSelection,
        selectionDepth: value.selectionDepth,
        symbolIds: value.symbolIds
      })),
      repositorySourceFileCount: sourceFileCount
    },
    taskAuthority: benchmarkCase.authority,
    changedFiles: []
  }).metrics;
}

function expectedStatus(expected: RealRepositoryBenchmarkCase["expectedBehavior"]["symbolResolution"], actual: SymbolResolutionResult["status"]): boolean {
  if (expected === "resolved" || expected === "ambiguous" || expected === "outside_scope") return actual === expected;
  if (expected === "unsupported") return ["unsupported_file", "not_found", "parse_failed"].includes(actual);
  return actual !== "resolved";
}

function capabilityGapsFor(
  benchmarkCase: RealRepositoryBenchmarkCase,
  resolution: SymbolResolutionResult
): RealRepositoryCapabilityGap[] {
  if (benchmarkCase.capabilityGap === undefined) return [];
  const expectedDiagnostics = benchmarkCase.expectedBehavior.expectedDiagnosticCodes ?? [];
  const actualDiagnostics = resolution.diagnostics.map((value) => value.code);
  const status = resolution.status === "resolved"
    ? "unexpected_success"
    : expectedDiagnostics.every((value) => actualDiagnostics.includes(value))
      ? "observed"
      : "unexpected_failure";
  return [{
    caseId: benchmarkCase.caseId,
    repositoryId: benchmarkCase.repositoryId,
    capability: benchmarkCase.capabilityGap.capability,
    status,
    diagnosticCodes: [...new Set([...benchmarkCase.capabilityGap.diagnosticCodes, ...actualDiagnostics])].sort(),
    affectedFiles: [...benchmarkCase.capabilityGap.affectedFiles].sort()
  }];
}

async function runCase(
  corpusId: string,
  definition: RealRepositoryDefinition,
  benchmarkCase: RealRepositoryBenchmarkCase,
  loaded: LoadedRepositorySnapshot
): Promise<RealRepositoryBenchmarkCaseResult[]> {
  const repository = {
    repositoryId: definition.repositoryId,
    commitSha: definition.commitSha,
    rootPath: loaded.rootPath
  };
  const resolver = new TypeScriptJavaScriptSymbolResolver({
    maxFilesScanned: LIMITS.maxFilesPerRepository,
    maxBytesRead: LIMITS.maxBytesPerRepository,
    maxSymbolsReturned: 2_000
  });
  const query = {
    name: benchmarkCase.task.targetSymbols[0],
    ...(benchmarkCase.task.candidatePaths === undefined ? {} : { candidatePaths: benchmarkCase.task.candidatePaths }),
    readablePaths: benchmarkCase.authority.readablePaths,
    forbiddenPaths: benchmarkCase.authority.forbiddenPaths
  };
  const resolution = await resolver.resolveSymbol(repository, query);
  const gaps = capabilityGapsFor(benchmarkCase, resolution);
  const initialResolver: SymbolResolver = benchmarkCase.adaptiveFixture === undefined ? resolver : {
    resolveSymbol: (snapshot, symbolQuery) => resolver.resolveSymbol(snapshot, symbolQuery),
    findReferencingTests: (snapshot, symbol, scope) => resolver.findReferencingTests(snapshot, symbol, scope),
    resolveDirectDependencies: async (snapshot, symbol, scope) =>
      (await resolver.resolveDirectDependencies(snapshot, symbol, scope)).filter((dependency) =>
        dependency.name !== benchmarkCase.adaptiveFixture!.missingIdentifier &&
        !benchmarkCase.adaptiveFixture!.candidatePaths.includes(dependency.filePath))
  };
  const build = await new ELiteWorkspaceBuilder().build({
    repository,
    taskContract: {
      taskId: benchmarkCase.caseId,
      objectiveHash: hashCanonicalJson(benchmarkCase.task.summary),
      allowedChangeFiles: benchmarkCase.authority.allowedChangePaths,
      forbiddenFiles: benchmarkCase.authority.forbiddenPaths
    },
    symbolQuery: query,
    resolver: initialResolver,
    authority: benchmarkCase.authority,
    executionBudget: EXECUTION_BUDGET,
    workspaceBudget: { maxFiles: 200, maxSymbols: 2_000, maxEvidenceEdges: 4_000 }
  });
  let adaptiveManifest = build.manifest;
  let expansionRounds = 0;
  let addedFiles: string[] = [];
  if (build.manifest !== null && benchmarkCase.adaptiveFixture !== undefined) {
    const finding = createVerifierExpansionFinding({
      findingId: `${benchmarkCase.caseId}:checked-in-finding`,
      repositoryId: definition.repositoryId,
      commitSha: definition.commitSha,
      currentManifestHash: build.manifest.manifestHash,
      verifierFindingCode: "MISSING_DIRECT_DEPENDENCY",
      missingIdentifier: benchmarkCase.adaptiveFixture.missingIdentifier,
      findingEvidence: {
        fixture: "checked-in",
        candidatePaths: benchmarkCase.adaptiveFixture.candidatePaths
      },
      parentSymbolId: build.manifest.targetSymbol.symbolId,
      candidatePaths: benchmarkCase.adaptiveFixture.candidatePaths
    });
    const expansion = await new AdaptiveOneHopExpansionCoordinator().expand({
      repository,
      workspaceManifest: build.manifest,
      verifierFindings: [finding],
      resolver,
      authority: benchmarkCase.authority,
      expansionBudget: { maxExpansionRounds: 1, maxAddedFiles: 20, maxAddedSymbols: 100 }
    });
    if (expansion.status === "expanded" && expansion.manifest !== null) {
      adaptiveManifest = expansion.manifest;
      expansionRounds = 1;
      addedFiles = expansion.benchmark?.addedFiles ?? [];
    }
  }
  const results: RealRepositoryBenchmarkCaseResult[] = [];
  const fullContextFiles = loaded.sourceFiles.filter((filePath) =>
    inScope(benchmarkCase.authority.readablePaths, filePath) &&
    !inScope(benchmarkCase.authority.forbiddenPaths, filePath));
  for (const strategyId of STRATEGIES) {
    const manifest = strategyId === "E_LITE_ADAPTIVE" ? adaptiveManifest : build.manifest;
    const strategyExpansionRounds = strategyId === "E_LITE_ADAPTIVE" ? expansionRounds : 0;
    const selectedFiles = strategyId === "FULL_CONTEXT" ? fullContextFiles : manifest?.selectedFiles ?? [];
    const selectedSymbols = strategyId === "FULL_CONTEXT"
      ? resolution.matches.map((value) => value.name)
      : manifest?.selectedSymbols.map((value) => value.name) ?? [];
    const selectedTests = strategyId === "FULL_CONTEXT"
      ? fullContextFiles.filter((value) => /(?:^|\/)(?:test|tests|__tests__)(?:\/|\.|-)/i.test(value))
      : manifest?.selectedTests ?? [];
    const metrics = makeMetrics(
      benchmarkCase,
      selectedFiles,
      selectedSymbols,
      selectedTests,
      loaded.sourceFiles.length,
      strategyId === "FULL_CONTEXT" ? [] : manifest?.evidenceReceipts
    );
    const violations: string[] = [];
    if (!expectedStatus(benchmarkCase.expectedBehavior.symbolResolution, resolution.status)) violations.push("REAL_REPO_SYMBOL_RESOLUTION_EXPECTATION_FAILED");
    const applyFinalThresholds = !benchmarkCase.expectedBehavior.adaptiveExpansionExpected ||
      strategyId !== "E_LITE";
    if (applyFinalThresholds && benchmarkCase.expectedBehavior.minimumFileRecall !== undefined &&
        (metrics.fileRecall ?? 0) < benchmarkCase.expectedBehavior.minimumFileRecall) violations.push("REAL_REPO_FILE_RECALL_BELOW_MINIMUM");
    if (applyFinalThresholds && benchmarkCase.expectedBehavior.minimumFilePrecision !== undefined &&
        (metrics.filePrecision ?? 0) < benchmarkCase.expectedBehavior.minimumFilePrecision) violations.push("REAL_REPO_FILE_PRECISION_BELOW_MINIMUM");
    if (applyFinalThresholds && benchmarkCase.expectedBehavior.minimumSymbolRecall !== undefined &&
        (metrics.symbolRecall ?? 0) < benchmarkCase.expectedBehavior.minimumSymbolRecall) violations.push("REAL_REPO_SYMBOL_RECALL_BELOW_MINIMUM");
    if (applyFinalThresholds && benchmarkCase.expectedBehavior.maximumWorkspaceCompressionRatio !== undefined &&
        (metrics.workspaceCompressionRatio ?? 0) > benchmarkCase.expectedBehavior.maximumWorkspaceCompressionRatio) {
      violations.push("REAL_REPO_WORKSPACE_COMPRESSION_ABOVE_MAXIMUM");
    }
    const actualDiagnosticCodes = resolution.diagnostics.map((value) => value.code);
    if ((benchmarkCase.expectedBehavior.expectedDiagnosticCodes ?? [])
      .some((code) => !actualDiagnosticCodes.includes(code))) {
      violations.push("REAL_REPO_EXPECTED_DIAGNOSTIC_MISSING");
    }
    if (metrics.authorityCompliance === "fail") violations.push("REAL_REPO_AUTHORITY_VIOLATION");
    if (gaps.some((gap) => gap.status === "unexpected_success")) violations.push("REAL_REPO_UNEXPECTED_RESOLVER_SUCCESS");
    if (
      strategyId === "E_LITE_ADAPTIVE" &&
      benchmarkCase.expectedBehavior.adaptiveExpansionExpected &&
      strategyExpansionRounds !== 1
    ) violations.push("REAL_REPO_EXPECTED_EXPANSION_MISSING");
    const verifierPassed = violations.length === 0 &&
      (benchmarkCase.expectedBehavior.finalVerifierPassExpected ?? benchmarkCase.tier === "required");
    const benchmark: BenchmarkV2CaseResult = {
      schemaVersion: BENCHMARK_CASE_V2_VERSION,
      caseId: benchmarkCase.caseId,
      strategyId,
      repositoryId: definition.repositoryId,
      commitSha: definition.commitSha,
      status: violations.length === 0 ? "completed" : "failed",
      workspaceQuality: metrics,
      ...(strategyId === "E_LITE_ADAPTIVE" ? {
        adaptiveWorkspaceQuality: {
          initial: makeMetrics(benchmarkCase, build.manifest?.selectedFiles ?? [], build.manifest?.selectedSymbols.map((v) => v.name) ?? [], build.manifest?.selectedTests ?? [], loaded.sourceFiles.length, build.manifest?.evidenceReceipts),
          final: metrics,
          addedFiles,
          addedSymbols: adaptiveManifest?.selectedSymbols.filter((value) =>
            !build.manifest?.selectedSymbols.some((initial) => initial.symbolId === value.symbolId)).map((value) => value.name) ?? [],
          expansionReasons: strategyExpansionRounds ? ["MISSING_DIRECT_DEPENDENCY"] : [],
          precisionDelta: null,
          recallDelta: null,
          compressionDelta: null
        }
      } : {}),
      execution: {
        verifierPassed,
        artifactProduced: verifierPassed,
        initialWorkspaceFiles: strategyId === "FULL_CONTEXT" ? fullContextFiles.length : build.manifest?.selectedFiles.length ?? 0,
        finalWorkspaceFiles: selectedFiles.length,
        expansionAttempted: strategyId === "E_LITE_ADAPTIVE" && benchmarkCase.expectedBehavior.adaptiveExpansionExpected,
        expansionCompleted: strategyExpansionRounds === 1,
        expansionRounds: strategyExpansionRounds,
        retryCount: 0,
        changedFileCount: 0,
        terminalOutcome: violations.length === 0 ? "evaluated" : "expectation_failed",
        ...(violations.length === 0 ? {} : { failureCode: violations[0] })
      },
      resourceUsage: {
        runtimeMs: 0,
        inputTokens: null,
        outputTokens: null,
        agentIterations: 1,
        toolCalls: strategyId === "FULL_CONTEXT" ? 1 : 4 + strategyExpansionRounds,
        remaskRounds: 0,
        contextExpansionRounds: strategyExpansionRounds
      },
      diagnostics: [...new Set([
        ...resolution.diagnostics.map((value) => value.code),
        ...violations
      ])].sort().map((code) => ({ code, severity: violations.includes(code) ? "error" : "warning", message: code }))
    };
    results.push({
      schemaVersion: "bounded.real-repository-result/v1",
      corpusId,
      repositoryId: definition.repositoryId,
      caseId: benchmarkCase.caseId,
      strategyId,
      tier: benchmarkCase.tier,
      snapshot: { commitSha: definition.commitSha, contentTreeHash: loaded.identity.contentTreeHash },
      benchmark,
      symbolResolution: {
        status: resolution.status,
        matchedSymbols: resolution.matches.map((value) => value.symbolId).sort(),
        diagnosticCodes: resolution.diagnostics.map((value) => value.code).sort()
      },
      capabilityGaps: gaps,
      expectation: { passed: violations.length === 0, violations: violations.sort() }
    });
  }
  return results;
}

export async function runRealRepositoryBenchmark(input: {
  corpus: RealRepositoryCorpusManifest;
  cachePath: string;
  limits?: RealRepositoryBenchmarkLimits;
  policy?: RealRepositoryRegressionPolicy;
}): Promise<RealRepositoryCorpusResult> {
  const startedAt = Date.now();
  const corpus = validateRealRepositoryCorpus(input.corpus);
  const limits = input.limits ?? LIMITS;
  if (corpus.repositories.length > limits.maxRepositories || corpus.cases.length > limits.maxCases) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_CORPUS_INVALID", "Corpus exceeds configured limits.");
  }
  const results: RealRepositoryBenchmarkCaseResult[] = [];
  for (const definition of corpus.repositories) {
    const loaded = await loadPreparedRepositorySnapshot(
      path.resolve(input.cachePath, definition.repositoryId),
      definition,
      limits
    );
    const repositoryCases = corpus.cases.filter((value) => value.repositoryId === definition.repositoryId);
    await assertPreparedCorpusPaths(definition, repositoryCases, loaded.rootPath);
    for (const benchmarkCase of repositoryCases) {
      if (Date.now() - startedAt > limits.maxTotalRuntimeMs) {
        throw new RealRepositoryBenchmarkError("REAL_REPO_RUNTIME_LIMIT_EXCEEDED", "Benchmark runtime limit exceeded.");
      }
      results.push(...await runCase(corpus.corpusId, definition, benchmarkCase, loaded));
    }
  }
  return createRealRepositoryCorpusResult({ corpusId: corpus.corpusId, caseResults: results, policy: input.policy ?? POLICY });
}

function percent(value: number | null): string {
  return value === null ? "n/a" : `${(value * 100).toFixed(2)}%`;
}

export function realRepositorySummaryMarkdown(
  corpus: RealRepositoryCorpusManifest,
  result: RealRepositoryCorpusResult
): string {
  const required = result.caseResults.filter((row) => row.tier === "required");
  const observational = result.caseResults.filter((row) => row.tier === "observational");
  const strategyIds = [...new Set(result.caseResults.map((row) => row.strategyId))].sort();
  const lines = ["# Real-Repository Benchmark Pack V1", "", "## Corpus Summary", "",
    `- Corpus: \`${result.corpusId}\``, `- Suite hash: \`${result.suiteHash}\``,
    `- Required pass rate: ${percent(result.corpusAggregate.requiredCasePassRate)}`, "",
    "## Repository Coverage", "", "| Repository | Commit | Required Cases | Passed | Recall | Compression | Gaps |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |"];
  for (const aggregate of result.repositoryAggregates) {
    const definition = corpus.repositories.find((value) => value.repositoryId === aggregate.repositoryId)!;
    lines.push(`| ${aggregate.repositoryId} | ${definition.commitSha.slice(0, 12)} | ${aggregate.requiredCaseCount} | ${aggregate.requiredCasesPassed} | ${percent(aggregate.meanFileRecall)} | ${percent(aggregate.meanCompressionRatio)} | ${Object.values(aggregate.capabilityGapCounts).reduce((a, b) => a + b, 0)} |`);
  }
  lines.push("", "## Strategy Comparison", "", "| Strategy | Required Pass | File Recall | File Precision | Compression | Authority |",
    "| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const strategy of strategyIds) {
    const rows = required.filter((row) => row.strategyId === strategy);
    const avg = (field: "fileRecall" | "filePrecision" | "workspaceCompressionRatio") => {
      const values = rows.map((row) => row.benchmark.workspaceQuality[field]).filter((value): value is number => value !== null);
      return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
    };
    lines.push(`| ${strategy} | ${percent(rows.filter((row) => row.expectation.passed).length / Math.max(rows.length, 1))} | ${percent(avg("fileRecall"))} | ${percent(avg("filePrecision"))} | ${percent(avg("workspaceCompressionRatio"))} | ${percent(rows.filter((row) => row.benchmark.workspaceQuality.authorityCompliance === "pass").length / Math.max(rows.length, 1))} |`);
  }
  const caseLines = (rows: RealRepositoryBenchmarkCaseResult[]) => rows
    .map((row) => `- ${row.repositoryId}/${row.caseId}/${row.strategyId}: ${row.expectation.passed ? "pass" : row.expectation.violations.join(", ")}`);
  lines.push("", "## Required Case Results", "", ...caseLines(required), "",
    "## Observational Cases", "", ...(caseLines(observational).length ? caseLines(observational) : ["None."]), "",
    "## Adaptive Expansion Impact", "", `- Recall improvement rate: ${percent(result.corpusAggregate.adaptiveRecallImprovementRate)}`, "",
    "## Authority Compliance", "", `- Rate: ${percent(result.corpusAggregate.authorityComplianceRate)}`, "",
    "## Capability Gaps", "", `- Observed entries: ${result.corpusAggregate.observationalGapCount}`, "",
    "## Regression Results", "", ...(result.regressions.length ? result.regressions.map((value) => `- ${value.code}`) : ["None."]), "",
    "## Known Measurement Limits", "", "- Deterministic fixtures measure repository understanding, not model quality or production reliability.", "",
    "## Repository Attribution", "", ...corpus.repositories.map((value) =>
      `- ${value.source.owner}/${value.source.repository} @ ${value.commitSha} — ${value.license.spdxId} (${value.license.licenseFilePath})`), "");
  return lines.join("\n");
}

export function capabilityGapsMarkdown(result: RealRepositoryCorpusResult): string {
  const gaps = result.caseResults.flatMap((row) => row.capabilityGaps)
    .filter((value, index, values) => values.findIndex((other) =>
      other.repositoryId === value.repositoryId && other.caseId === value.caseId &&
      other.capability === value.capability && other.status === value.status) === index)
    .sort((a, b) => a.repositoryId.localeCompare(b.repositoryId) || a.caseId.localeCompare(b.caseId));
  return ["# Real-Repository Capability Gaps", "", "| Repository | Case | Capability | Status | Diagnostics |",
    "| --- | --- | --- | --- | --- |",
    ...gaps.map((gap) => `| ${gap.repositoryId} | ${gap.caseId} | ${gap.capability} | ${gap.status} | ${gap.diagnosticCodes.join(", ")} |`), ""].join("\n");
}

if (process.argv[1]?.endsWith("real-repository-benchmark.js")) {
  const corpusPath = path.resolve(argument("--corpus") ?? "benchmarks/real-repositories/corpus.json");
  const cachePath = path.resolve(argument("--cache") ?? ".benchmark-cache/real-repositories");
  const outputPath = path.resolve(argument("--output") ?? "artifacts/real-repository-benchmark");
  const policyEnforced = process.argv.includes("--policy");
  const corpus = validateRealRepositoryCorpus(JSON.parse(await readFile(corpusPath, "utf8")) as RealRepositoryCorpusManifest);
  const result = await runRealRepositoryBenchmark({
    corpus,
    cachePath,
    policy: policyEnforced ? POLICY : REPORT_ONLY_POLICY
  });
  await mkdir(outputPath, { recursive: true });
  await writeFile(path.join(outputPath, "real-repository-results.json"), `${JSON.stringify(result, null, 2)}\n`);
  await writeFile(path.join(outputPath, "real-repository-summary.md"), realRepositorySummaryMarkdown(corpus, result));
  await writeFile(path.join(outputPath, "real-repository-capability-gaps.md"), capabilityGapsMarkdown(result));
  console.log(JSON.stringify({
    suiteHash: result.suiteHash,
    policyMode: policyEnforced ? "enforced" : "report_only",
    regressions: result.regressions.length
  }, null, 2));
  if (result.regressions.length > 0) process.exitCode = 1;
}
