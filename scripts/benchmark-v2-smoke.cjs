#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const benchmarkInternal = await import("../dist/packages/product-runtime/src/benchmark-v2.js");
  const {
    BENCHMARK_CASE_V2_VERSION,
    BENCHMARK_REGRESSION_POLICY_VERSION,
    BenchmarkV2Error,
    DeterministicWorkspaceQualityEvaluator,
    WORKSPACE_GROUND_TRUTH_VERSION,
    createBenchmarkV2Suite,
    hashCanonicalJson
  } = runtime;
  const { benchmarkV2SuiteToMarkdown } = benchmarkInternal;
  const evaluator = new DeterministicWorkspaceQualityEvaluator();
  const groundTruth = {
    schemaVersion: WORKSPACE_GROUND_TRUTH_VERSION,
    caseId: "quality.unit",
    repositoryId: "repository.unit",
    commitSha: "commit.unit",
    taskTargetSymbols: ["target"],
    requiredFiles: ["src/dependency.ts", "src/target.ts"],
    optionalFiles: ["src/types.ts"],
    forbiddenFiles: ["secret/key.ts"],
    requiredSymbols: ["Dependency", "target"],
    requiredDirectDependencies: ["Dependency"],
    requiredTests: ["test/target.test.ts"],
    allowedChangePaths: ["src/target.ts"]
  };
  const receipt = (filePath) => {
    const core = {
      filePath,
      reasonCode: "DECLARATION",
      parentSelection: "symbol:target",
      selectionDepth: 0,
      symbolIds: []
    };
    const receiptHash = hashCanonicalJson(core);
    return { receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash }), ...core, receiptHash };
  };
  const evaluated = evaluator.evaluate({
    repository: { repositoryId: "repository.unit", commitSha: "commit.unit" },
    groundTruth,
    workspaceManifest: {
      selectedFiles: ["src/dependency.ts", "src/target.ts", "src/types.ts"],
      selectedSymbols: ["Dependency", "target", "noise"],
      selectedTests: ["test/target.test.ts"],
      evidenceReceipts: [receipt("src/dependency.ts"), receipt("src/target.ts")],
      repositorySourceFileCount: 6,
      sourceSymbolCount: 8
    },
    taskAuthority: {
      allowedChangePaths: ["src/target.ts"],
      forbiddenPaths: ["secret"]
    },
    changedFiles: ["src/target.ts"]
  });
  assert.equal(evaluated.metrics.filePrecision, 1);
  assert.equal(evaluated.metrics.fileRecall, 1);
  assert.equal(evaluated.metrics.fileF1, 1);
  assert.equal(evaluated.metrics.symbolPrecision, 0.666667);
  assert.equal(evaluated.metrics.symbolRecall, 1);
  assert.equal(evaluated.metrics.symbolF1, 0.8);
  assert.equal(evaluated.metrics.unnecessaryFileRatio, 0);
  assert.equal(evaluated.metrics.workspaceCompressionRatio, 0.5);
  assert.equal(evaluated.metrics.workspaceReductionRatio, 0.5);
  assert.equal(evaluated.metrics.evidenceCoverage, 0.666667);
  assert.equal(evaluated.metrics.requiredTestCoverage, 1);
  assert.equal(evaluated.metrics.directDependencyCoverage, 1);
  assert.equal(evaluated.metrics.authorityCompliance, "pass");

  const emptyTruth = {
    ...groundTruth,
    caseId: "quality.empty",
    requiredFiles: [],
    optionalFiles: [],
    requiredSymbols: [],
    requiredDirectDependencies: [],
    requiredTests: []
  };
  const empty = evaluator.evaluate({
    repository: { repositoryId: "repository.unit", commitSha: "commit.unit" },
    groundTruth: emptyTruth,
    workspaceManifest: {
      selectedFiles: [],
      selectedSymbols: [],
      evidenceReceipts: [],
      repositorySourceFileCount: 0
    },
    taskAuthority: { allowedChangePaths: ["src"], forbiddenPaths: ["secret"] }
  }).metrics;
  for (const metric of [
    "filePrecision", "fileRecall", "fileF1", "symbolPrecision", "symbolRecall",
    "symbolF1", "unnecessaryFileRatio", "workspaceCompressionRatio",
    "workspaceReductionRatio", "evidenceCoverage", "requiredTestCoverage",
    "directDependencyCoverage"
  ]) assert.equal(empty[metric], null, metric);

  const authorityFailure = evaluator.evaluate({
    repository: { repositoryId: "repository.unit", commitSha: "commit.unit" },
    groundTruth,
    workspaceManifest: {
      selectedFiles: ["secret/key.ts", "src/target.ts"],
      selectedSymbols: ["target"],
      repositorySourceFileCount: 6
    },
    taskAuthority: {
      allowedChangePaths: ["src/target.ts"],
      forbiddenPaths: ["secret"]
    },
    changedFiles: ["src/other.ts", "secret/key.ts"]
  });
  assert.equal(authorityFailure.metrics.authorityCompliance, "fail");
  assert.equal(authorityFailure.metrics.forbiddenSelectionCount, 1);
  assert.equal(authorityFailure.metrics.unauthorizedChangeTargetCount, 2);
  assert.deepEqual(authorityFailure.diagnosticCodes, [
    "BENCHMARK_AUTHORITY_COMPLIANCE_FAILED",
    "BENCHMARK_FORBIDDEN_FILE_SELECTED",
    "BENCHMARK_UNAUTHORIZED_CHANGE"
  ]);

  for (const invalid of [
    { ...groundTruth, requiredFiles: ["src/target.ts", "src/target.ts"] },
    { ...groundTruth, requiredFiles: ["./src/target.ts"] },
    { ...groundTruth, requiredFiles: ["secret/key.ts"] }
  ]) {
    assert.throws(
      () => evaluator.evaluate({
        repository: { repositoryId: "repository.unit", commitSha: "commit.unit" },
        groundTruth: invalid,
        workspaceManifest: { selectedFiles: [], selectedSymbols: [], repositorySourceFileCount: 1 },
        taskAuthority: { allowedChangePaths: [], forbiddenPaths: [] }
      }),
      (error) => error instanceof BenchmarkV2Error && error.code === "BENCHMARK_GROUND_TRUTH_INVALID"
    );
  }
  assert.throws(
    () => evaluator.evaluate({
      repository: { repositoryId: "repository.unit", commitSha: "stale" },
      groundTruth,
      workspaceManifest: { selectedFiles: [], selectedSymbols: [], repositorySourceFileCount: 1 },
      taskAuthority: { allowedChangePaths: [], forbiddenPaths: [] }
    }),
    (error) => error instanceof BenchmarkV2Error &&
      error.code === "BENCHMARK_GROUND_TRUTH_SNAPSHOT_MISMATCH"
  );

  const caseResult = (strategyId, runtimeMs, overrides = {}) => ({
    schemaVersion: BENCHMARK_CASE_V2_VERSION,
    caseId: overrides.caseId ?? "quality.unit",
    strategyId,
    repositoryId: "repository.unit",
    commitSha: "commit.unit",
    status: overrides.status ?? "completed",
    workspaceQuality: overrides.workspaceQuality ?? evaluated.metrics,
    execution: {
      verifierPassed: overrides.verifierPassed ?? true,
      artifactProduced: overrides.artifactProduced ?? true,
      initialWorkspaceFiles: 3,
      finalWorkspaceFiles: 3,
      expansionAttempted: false,
      expansionCompleted: false,
      expansionRounds: 0,
      retryCount: 0,
      changedFileCount: 1,
      terminalOutcome: "verified_draft_ready"
    },
    resourceUsage: {
      runtimeMs,
      inputTokens: overrides.inputTokens ?? null,
      outputTokens: overrides.outputTokens ?? null,
      agentIterations: 2,
      toolCalls: 2,
      remaskRounds: 0,
      contextExpansionRounds: 0
    },
    diagnostics: []
  });
  const rows = [
    caseResult("E_LITE", 10, { caseId: "b" }),
    caseResult("FULL_CONTEXT", 5, { caseId: "a", inputTokens: 10, outputTokens: 5 }),
    caseResult("E_LITE", 20, { caseId: "a" })
  ];
  const suite = createBenchmarkV2Suite({ suiteId: "suite.unit", caseResults: rows });
  assert.deepEqual(suite.caseResults.map((row) => `${row.caseId}:${row.strategyId}`), [
    "a:E_LITE", "a:FULL_CONTEXT", "b:E_LITE"
  ]);
  const eLiteAggregate = suite.aggregates.find((value) => value.strategyId === "E_LITE");
  assert.equal(eLiteAggregate.completedCases, 2);
  assert.equal(eLiteAggregate.medianRuntimeMs, 15);
  assert.equal(eLiteAggregate.p95RuntimeMs, 20);
  assert.equal(eLiteAggregate.totalInputTokens, null);
  const runtimeChanged = createBenchmarkV2Suite({
    suiteId: "suite.unit",
    caseResults: rows.map((row) => ({
      ...row,
      resourceUsage: { ...row.resourceUsage, runtimeMs: row.resourceUsage.runtimeMs + 999 }
    }))
  });
  assert.equal(runtimeChanged.suiteHash, suite.suiteHash);
  assert.equal(createBenchmarkV2Suite({
    suiteId: "suite.unit",
    caseResults: [...rows].reverse()
  }).suiteHash, suite.suiteHash);
  const emptySuite = createBenchmarkV2Suite({ suiteId: "suite.empty", caseResults: [] });
  assert.equal(emptySuite.caseCount, 0);
  assert.deepEqual(emptySuite.strategyIds, []);
  assert.deepEqual(emptySuite.aggregates, []);

  const regressionSuite = createBenchmarkV2Suite({
    suiteId: "suite.regression",
    caseResults: [caseResult("BROKEN", 1, {
      workspaceQuality: authorityFailure.metrics,
      verifierPassed: false,
      artifactProduced: true
    })],
    regressionPolicy: {
      schemaVersion: BENCHMARK_REGRESSION_POLICY_VERSION,
      minimumFileRecall: 1,
      minimumSymbolRecall: 1,
      minimumAuthorityComplianceRate: 1,
      minimumVerifierPassRate: 1,
      maximumUnnecessaryFileRatio: 0,
      maximumWorkspaceCompressionRatio: 0.5,
      forbidArtifactWithoutFinalPass: true,
      forbidUnauthorizedChanges: true
    }
  });
  assert.equal(regressionSuite.regressions.some((value) =>
    value.code === "BENCHMARK_AUTHORITY_REGRESSION"
  ), true);
  const markdown = benchmarkV2SuiteToMarkdown(suite);
  for (const heading of [
    "Suite Summary", "Strategy Comparison", "Workspace Quality",
    "Adaptive Expansion Impact", "Authority Violations", "Failed Cases",
    "Regression Results", "Known Measurement Gaps"
  ]) assert.equal(markdown.includes(`## ${heading}`), true);

  const output = await fs.mkdtemp(path.join(os.tmpdir(), "benchmark-v2-output-"));
  try {
    execFileSync(process.execPath, [
      "dist/apps/cli/src/benchmark-v2.js",
      "--output",
      output
    ], { cwd: path.resolve(__dirname, ".."), stdio: "pipe" });
    const json = JSON.parse(await fs.readFile(path.join(output, "benchmark-v2-results.json"), "utf8"));
    const report = await fs.readFile(path.join(output, "benchmark-v2-summary.md"), "utf8");
    assert.equal(json.schemaVersion, "bounded.benchmark-suite/v2");
    assert.deepEqual(json.strategyIds, ["E_LITE", "E_LITE_ADAPTIVE", "FULL_CONTEXT"]);
    assert.equal(json.caseCount, 3);
    const adaptive = json.caseResults.find((row) =>
      row.caseId === "case-b-direct-dependency" && row.strategyId === "E_LITE_ADAPTIVE"
    );
    assert.equal(adaptive.adaptiveWorkspaceQuality.initial.fileRecall < adaptive.adaptiveWorkspaceQuality.final.fileRecall, true);
    assert.equal(adaptive.execution.expansionRounds, 1);
    assert.equal(report.includes("## Strategy Comparison"), true);
    assert.equal(report.includes(path.resolve(os.tmpdir())), false);
    const regressionRun = spawnSync(process.execPath, [
      "dist/apps/cli/src/benchmark-v2.js",
      "--output",
      path.join(output, "regression"),
      "--policy"
    ], { cwd: path.resolve(__dirname, ".."), encoding: "utf8" });
    assert.equal(regressionRun.status, 1, regressionRun.stdout + regressionRun.stderr);
    const regressionJson = JSON.parse(await fs.readFile(
      path.join(output, "regression", "benchmark-v2-results.json"),
      "utf8"
    ));
    assert.equal(regressionJson.regressions.length > 0, true);
  } finally {
    await fs.rm(output, { recursive: true, force: true });
  }

  console.log(JSON.stringify({
    ok: true,
    checks: [
      "metric-calculations",
      "zero-denominator-null",
      "optional-file-precision",
      "authority-fail-closed",
      "ground-truth-validation",
      "snapshot-binding",
      "aggregate-statistics",
      "token-null-propagation",
      "suite-hash-determinism",
      "regression-policy",
      "json-report",
      "markdown-report",
      "strategy-comparison",
      "adaptive-quality-delta"
    ]
  }));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
