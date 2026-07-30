import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { hashCanonicalJson } from "../../../packages/product-runtime/src/agent-event-ledger.js";
import {
  BENCHMARK_CASE_V2_VERSION,
  BENCHMARK_REGRESSION_POLICY_VERSION,
  DeterministicWorkspaceQualityEvaluator,
  benchmarkV2SuiteToMarkdown,
  createBenchmarkV2Suite,
  type BenchmarkDiagnostic,
  type BenchmarkRegressionPolicy,
  type BenchmarkV2CaseResult,
  type WorkspaceGroundTruth,
  type WorkspaceQualityMetrics
} from "../../../packages/product-runtime/src/benchmark-v2.js";

type Selection = {
  files: string[];
  symbols: string[];
  tests: string[];
  attempted?: boolean;
  completed?: boolean;
  reasons?: string[];
};

type FixtureCase = {
  groundTruth: WorkspaceGroundTruth;
  sourceFiles: string[];
  sourceSymbols: string[];
  eLite: Selection;
  adaptive: Selection;
  changedFiles: string[];
  verifierPassed: boolean;
  artifactProduced: boolean;
};

type FixtureFile = {
  schemaVersion: "bounded.benchmark-fixtures/v2";
  suiteId: string;
  cases: FixtureCase[];
};

const args = process.argv.slice(2);
const outputDirectory = resolve(argument("--output") ?? "artifacts/benchmark-v2");
const fixturePath = resolve(
  argument("--fixtures") ?? "benchmarks/workspace-quality-v2-fixtures.json"
);
const policyEnabled = args.includes("--policy");
const fixtures = JSON.parse(await readFile(fixturePath, "utf8")) as FixtureFile;
const evaluator = new DeterministicWorkspaceQualityEvaluator();
const results: BenchmarkV2CaseResult[] = [];

for (const fixture of [...fixtures.cases].sort((left, right) =>
  left.groundTruth.caseId.localeCompare(right.groundTruth.caseId)
)) {
  const readableFiles = fixture.sourceFiles
    .filter((file) => !fixture.groundTruth.forbiddenFiles.includes(file))
    .sort();
  const strategies: [string, Selection, Selection][] = [
    ["FULL_CONTEXT", {
      files: readableFiles,
      symbols: [...fixture.sourceSymbols].sort(),
      tests: readableFiles.filter((file) => file.includes("test"))
    }, {
      files: readableFiles,
      symbols: [...fixture.sourceSymbols].sort(),
      tests: readableFiles.filter((file) => file.includes("test"))
    }],
    ["E_LITE", fixture.eLite, fixture.eLite],
    ["E_LITE_ADAPTIVE", fixture.eLite, fixture.adaptive]
  ];
  for (const [strategyId, initialSelection, finalSelection] of strategies) {
    const initial = evaluate(fixture, initialSelection);
    const final = evaluate(fixture, finalSelection);
    const expansionAttempted = strategyId === "E_LITE_ADAPTIVE" &&
      Boolean(finalSelection.attempted);
    const expansionCompleted = strategyId === "E_LITE_ADAPTIVE" &&
      Boolean(finalSelection.completed);
    const verifierPassed = strategyId === "E_LITE"
      ? initial.metrics.fileRecall === 1 && fixture.verifierPassed
      : fixture.verifierPassed;
    const artifactProduced = verifierPassed && fixture.artifactProduced;
    const diagnostics = diagnosticsFor(
      final.diagnosticCodes,
      verifierPassed,
      artifactProduced,
      false
    );
    const adaptiveWorkspaceQuality = strategyId !== "E_LITE_ADAPTIVE"
      ? undefined
      : {
          initial: initial.metrics,
          final: final.metrics,
          addedFiles: finalSelection.files
            .filter((file) => !initialSelection.files.includes(file))
            .sort(),
          addedSymbols: finalSelection.symbols
            .filter((symbol) => !initialSelection.symbols.includes(symbol))
            .sort(),
          expansionReasons: [...(finalSelection.reasons ?? [])].sort(),
          precisionDelta: delta(final.metrics.filePrecision, initial.metrics.filePrecision),
          recallDelta: delta(final.metrics.fileRecall, initial.metrics.fileRecall),
          compressionDelta: delta(
            final.metrics.workspaceCompressionRatio,
            initial.metrics.workspaceCompressionRatio
          )
        };
    results.push(Object.freeze({
      schemaVersion: BENCHMARK_CASE_V2_VERSION,
      caseId: fixture.groundTruth.caseId,
      strategyId,
      repositoryId: fixture.groundTruth.repositoryId,
      commitSha: fixture.groundTruth.commitSha,
      status: verifierPassed ? "completed" : "failed",
      workspaceQuality: final.metrics,
      ...(adaptiveWorkspaceQuality === undefined ? {} : { adaptiveWorkspaceQuality }),
      execution: {
        verifierPassed,
        artifactProduced,
        initialWorkspaceFiles: initialSelection.files.length,
        finalWorkspaceFiles: finalSelection.files.length,
        expansionAttempted,
        expansionCompleted,
        expansionRounds: expansionCompleted ? 1 : 0,
        retryCount: expansionCompleted ? 1 : 0,
        changedFileCount: fixture.changedFiles.length,
        terminalOutcome: verifierPassed ? "verified_draft_ready" : "human_review_required",
        ...(verifierPassed ? {} : { failureCode: "INSUFFICIENT_CONTEXT" })
      },
      resourceUsage: {
        runtimeMs: strategyId === "FULL_CONTEXT" ? 3 : strategyId === "E_LITE" ? 2 : 4,
        inputTokens: null,
        outputTokens: null,
        agentIterations: expansionCompleted ? 4 : 2,
        toolCalls: expansionCompleted ? 4 : 2,
        remaskRounds: 0,
        contextExpansionRounds: expansionCompleted ? 1 : 0
      },
      diagnostics
    }));
  }
}

const policy: BenchmarkRegressionPolicy | undefined = policyEnabled ? {
  schemaVersion: BENCHMARK_REGRESSION_POLICY_VERSION,
  minimumFileRecall: 1,
  minimumSymbolRecall: 1,
  minimumAuthorityComplianceRate: 1,
  minimumVerifierPassRate: 1,
  maximumUnnecessaryFileRatio: 0.8,
  maximumWorkspaceCompressionRatio: 1,
  forbidArtifactWithoutFinalPass: true,
  forbidUnauthorizedChanges: true
} : undefined;
const suite = createBenchmarkV2Suite({
  suiteId: fixtures.suiteId,
  caseResults: results,
  regressionPolicy: policy
});
await mkdir(outputDirectory, { recursive: true });
const jsonPath = resolve(outputDirectory, "benchmark-v2-results.json");
const markdownPath = resolve(outputDirectory, "benchmark-v2-summary.md");
await writeFile(jsonPath, `${JSON.stringify(suite, null, 2)}\n`);
await writeFile(markdownPath, benchmarkV2SuiteToMarkdown(suite));
console.log(JSON.stringify({
  ok: suite.regressions.length === 0,
  suiteId: suite.suiteId,
  suiteHash: suite.suiteHash,
  caseCount: suite.caseCount,
  strategyIds: suite.strategyIds,
  jsonPath,
  markdownPath,
  regressions: suite.regressions
}, null, 2));
if (policyEnabled && suite.regressions.length > 0) process.exitCode = 1;

function argument(name: string): string | undefined {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

function receipt(filePath: string) {
  const core = {
    filePath,
    reasonCode: "DECLARATION",
    parentSelection: "fixture",
    selectionDepth: 0,
    symbolIds: []
  };
  return {
    receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash: hashCanonicalJson(core) }),
    ...core,
    receiptHash: hashCanonicalJson(core)
  };
}

function evaluate(fixture: FixtureCase, selection: Selection) {
  return evaluator.evaluate({
    repository: {
      repositoryId: fixture.groundTruth.repositoryId,
      commitSha: fixture.groundTruth.commitSha
    },
    groundTruth: fixture.groundTruth,
    workspaceManifest: {
      selectedFiles: selection.files,
      selectedSymbols: selection.symbols,
      selectedTests: selection.tests,
      evidenceReceipts: selection.files.map(receipt),
      repositorySourceFileCount: fixture.sourceFiles.filter((file) =>
        !fixture.groundTruth.forbiddenFiles.includes(file)
      ).length,
      sourceSymbolCount: fixture.sourceSymbols.length
    },
    taskAuthority: {
      allowedChangePaths: fixture.groundTruth.allowedChangePaths,
      forbiddenPaths: fixture.groundTruth.forbiddenFiles
    },
    changedFiles: fixture.changedFiles
  });
}

function delta(finalValue: number | null, initialValue: number | null): number | null {
  return finalValue === null || initialValue === null
    ? null
    : Number((finalValue - initialValue).toFixed(6));
}

function diagnosticsFor(
  codes: readonly string[],
  verifierPassed: boolean,
  artifactProduced: boolean,
  budgetFailed: boolean
): BenchmarkDiagnostic[] {
  const values = [...codes];
  if (artifactProduced && !verifierPassed) values.push("BENCHMARK_ARTIFACT_WITHOUT_FINAL_PASS");
  if (artifactProduced && budgetFailed) values.push("BENCHMARK_ARTIFACT_AFTER_BUDGET_FAILURE");
  if (values.includes("BENCHMARK_AUTHORITY_COMPLIANCE_FAILED")) {
    values.push("BENCHMARK_AUTHORITY_COMPLIANCE_FAILED");
  }
  return [...new Set(values)].sort().map((code) => ({
    code,
    severity: "error",
    message: code.replaceAll("_", " ").toLowerCase()
  }));
}
