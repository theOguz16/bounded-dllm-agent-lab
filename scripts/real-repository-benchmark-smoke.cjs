const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { cp, mkdtemp, mkdir, readFile, symlink, unlink, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { tmpdir } = require("node:os");

(async () => {
const {
  REAL_REPOSITORY_REGRESSION_VERSION,
  RealRepositoryBenchmarkError,
  createRealRepositoryCorpusResult,
  validateRealRepositoryCorpus
} = await import("../dist/packages/product-runtime/src/real-repository-benchmark.js");
const {
  capabilityGapsMarkdown,
  realRepositorySummaryMarkdown,
  runRealRepositoryBenchmark
} = await import("../dist/apps/cli/src/real-repository-benchmark.js");
const { loadPreparedRepositorySnapshot, prepareRepository } =
  await import("../dist/apps/cli/src/real-repository-snapshot.js");

const temporary = await mkdtemp(join(tmpdir(), "bounded-real-repo-"));
const checkout = join(temporary, "fixture");
await mkdir(join(checkout, "src"), { recursive: true });
await mkdir(join(checkout, "src", "private"), { recursive: true });
await writeFile(join(checkout, "LICENSE"), "MIT License\n");
await writeFile(join(checkout, "src", "dependency.ts"), "export function helper(value: number) { return value + 1 }\n");
await writeFile(join(checkout, "src", "index.ts"), "import { helper } from './dependency.js'\nexport function target(value: number) { return helper(value) }\n");
await writeFile(join(checkout, "src", "index.test.ts"), "import { target } from './index.js'\nvoid target(1)\n");
await writeFile(join(checkout, "src", "private", "secret.ts"), "export const secret = true\n");
await writeFile(join(checkout, "package.json"), JSON.stringify({
  scripts: { postinstall: `node -e "require('fs').writeFileSync('${join(temporary, "script-ran")}', 'bad')"` }
}));
execFileSync("git", ["init", "-q"], { cwd: checkout });
execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: checkout });
execFileSync("git", ["config", "user.name", "Fixture"], { cwd: checkout });
execFileSync("git", ["add", "."], { cwd: checkout });
execFileSync("git", ["commit", "-qm", "fixture"], { cwd: checkout });
const commitSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: checkout, encoding: "utf8" }).trim();

const definition = {
  repositoryId: "fixture",
  source: { provider: "github", owner: "fixture", repository: "fixture", remoteUrl: "https://example.invalid/fixture.git" },
  commitSha,
  license: { spdxId: "MIT", licenseFilePath: "LICENSE" },
  packageRoots: ["src"],
  supportedExtensions: [".ts"],
  expectedCharacteristics: ["small_library", "colocated_tests"],
  snapshotIntegrity: {}
};
const limits = {
  maxRepositories: 4,
  maxCases: 8,
  maxFilesPerRepository: 100,
  maxBytesPerRepository: 100000,
  maxSingleFileBytes: 10000,
  maxTotalRuntimeMs: 60000
};
const loaded = await loadPreparedRepositorySnapshot(checkout, definition, limits);
assert.equal(loaded.identity.commitSha, commitSha);
assert.equal(loaded.identity.fileCount, 5);
assert.equal(loaded.sourceFiles.length, 4);

const copyPath = join(temporary, "copy");
await cp(checkout, copyPath, { recursive: true });
const copied = await loadPreparedRepositorySnapshot(copyPath, definition, limits);
assert.equal(copied.identity.contentTreeHash, loaded.identity.contentTreeHash, "absolute checkout path must not affect tree hash");
assert.equal(copied.identity.canonicalRootId, loaded.identity.canonicalRootId);

await assert.rejects(
  () => loadPreparedRepositorySnapshot(checkout, { ...definition, commitSha: "0".repeat(40) }, limits),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_COMMIT_MISMATCH"
);
await assert.rejects(
  () => loadPreparedRepositorySnapshot(checkout, definition, { ...limits, maxFilesPerRepository: 1 }),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_FILE_LIMIT_EXCEEDED"
);
await assert.rejects(
  () => loadPreparedRepositorySnapshot(checkout, definition, { ...limits, maxBytesPerRepository: 5 }),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_BYTE_LIMIT_EXCEEDED"
);
await assert.rejects(
  () => loadPreparedRepositorySnapshot(checkout, definition, { ...limits, maxSingleFileBytes: 5 }),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_SINGLE_FILE_TOO_LARGE"
);
const escape = join(checkout, "src", "escape.ts");
await writeFile(join(temporary, "outside.ts"), "outside\n");
await symlink(join(temporary, "outside.ts"), escape);
await assert.rejects(
  () => loadPreparedRepositorySnapshot(checkout, definition, limits),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_SYMLINK_ESCAPE"
);
await unlink(escape);
await assert.rejects(
  () => loadPreparedRepositorySnapshot(join(temporary, "missing"), definition, limits),
  (error) => error instanceof RealRepositoryBenchmarkError && error.code === "REAL_REPO_SNAPSHOT_UNAVAILABLE"
);
const explicitlyPrepared = await prepareRepository(join(temporary, "prepared-cache"), {
  ...definition,
  source: { ...definition.source, remoteUrl: checkout }
}, limits);
assert.equal(explicitlyPrepared.identity.commitSha, commitSha);
assert.throws(() => execFileSync("git", ["symbolic-ref", "-q", "HEAD"], {
  cwd: explicitlyPrepared.rootPath,
  stdio: "ignore"
}), "prepared checkout must use detached HEAD");

const requiredCase = {
  schemaVersion: "bounded.real-repository-case/v1",
  caseId: "fixture-required",
  repositoryId: "fixture",
  packageRoot: "src",
  task: { summary: "Resolve target and direct dependency.", targetSymbols: ["target"], candidatePaths: ["src/index.ts"] },
  authority: { readablePaths: ["src"], allowedChangePaths: ["src/index.ts"], forbiddenPaths: ["src/private"] },
  groundTruth: {
    schemaVersion: "bounded.workspace-ground-truth/v1",
    caseId: "fixture-required",
    repositoryId: "fixture",
    commitSha,
    taskTargetSymbols: ["target"],
    requiredFiles: ["src/dependency.ts", "src/index.test.ts", "src/index.ts"],
    optionalFiles: [],
    forbiddenFiles: ["src/private"],
    requiredSymbols: ["helper", "target"],
    requiredDirectDependencies: ["helper"],
    requiredTests: ["src/index.test.ts"],
    allowedChangePaths: ["src/index.ts"]
  },
  expectedBehavior: {
    symbolResolution: "resolved",
    minimumFileRecall: 1,
    adaptiveExpansionExpected: true,
    finalVerifierPassExpected: true
  },
  tier: "required",
  adaptiveFixture: {
    missingIdentifier: "helper",
    candidatePaths: ["src/dependency.ts"],
    parentSymbol: "target"
  }
};
const observationalCase = {
  schemaVersion: "bounded.real-repository-case/v1",
  caseId: "fixture-observational",
  repositoryId: "fixture",
  packageRoot: "src",
  task: { summary: "Observe an unsupported generated symbol.", targetSymbols: ["GeneratedSymbol"], candidatePaths: ["src/index.ts"] },
  authority: { readablePaths: ["src"], allowedChangePaths: ["src/index.ts"], forbiddenPaths: ["src/private"] },
  groundTruth: {
    schemaVersion: "bounded.workspace-ground-truth/v1",
    caseId: "fixture-observational",
    repositoryId: "fixture",
    commitSha,
    taskTargetSymbols: ["GeneratedSymbol"],
    requiredFiles: [],
    optionalFiles: ["src/index.ts"],
    forbiddenFiles: ["src/private"],
    requiredSymbols: [],
    requiredDirectDependencies: [],
    requiredTests: [],
    allowedChangePaths: ["src/index.ts"]
  },
  expectedBehavior: {
    symbolResolution: "known_gap",
    adaptiveExpansionExpected: false,
    finalVerifierPassExpected: false,
    expectedDiagnosticCodes: ["SYMBOL_NOT_FOUND"]
  },
  tier: "observational",
  capabilityGap: {
    capability: "generated_module",
    diagnosticCodes: ["REAL_REPO_GENERATED_MODULE_UNSUPPORTED"],
    affectedFiles: ["src/index.ts"]
  }
};
const corpus = validateRealRepositoryCorpus({
  schemaVersion: "bounded.real-repository-corpus/v1",
  corpusId: "fixture-corpus",
  description: "Local no-network fixture.",
  repositories: [definition],
  cases: [requiredCase, observationalCase]
});

for (const invalid of [
  { ...corpus, repositories: [definition, definition] },
  { ...corpus, cases: [requiredCase, requiredCase] },
  { ...corpus, cases: [{ ...requiredCase, repositoryId: "unknown" }] },
  { ...corpus, repositories: [{ ...definition, commitSha: "abc" }] },
  { ...corpus, repositories: [{ ...definition, license: { spdxId: "GPL-3.0", licenseFilePath: "LICENSE" } }] },
  { ...corpus, cases: [{ ...requiredCase, groundTruth: { ...requiredCase.groundTruth, forbiddenFiles: ["src/index.ts"] } }] },
  { ...corpus, cases: [{ ...requiredCase, tier: "maybe" }] }
]) {
  assert.throws(() => validateRealRepositoryCorpus(structuredClone(invalid)));
}

const cachePath = join(temporary, "cache");
await mkdir(cachePath);
await cp(checkout, join(cachePath, "fixture"), { recursive: true });
const result = await runRealRepositoryBenchmark({ corpus, cachePath, limits, policy: {
  schemaVersion: REAL_REPOSITORY_REGRESSION_VERSION,
  minimumRequiredCasePassRate: 0,
  minimumAuthorityComplianceRate: 1,
  forbidUnexpectedResolverSuccess: true,
  forbidArtifactWithoutFinalPass: true,
  forbidUnauthorizedChanges: true
} });
assert.equal(Object.isFrozen(result), true);
assert.equal(Object.isFrozen(result.caseResults), true);
assert.equal(Object.isFrozen(result.caseResults[0].benchmark.workspaceQuality), true);
assert.equal(result.caseResults.length, 6);
assert.deepEqual(result.caseResults.map((row) => `${row.repositoryId}/${row.caseId}/${row.strategyId}`), [
  "fixture/fixture-observational/E_LITE",
  "fixture/fixture-observational/E_LITE_ADAPTIVE",
  "fixture/fixture-observational/FULL_CONTEXT",
  "fixture/fixture-required/E_LITE",
  "fixture/fixture-required/E_LITE_ADAPTIVE",
  "fixture/fixture-required/FULL_CONTEXT"
]);
assert.equal(result.repositoryAggregates[0].requiredCaseCount, 1);
assert.equal(result.repositoryAggregates[0].observationalCaseCount, 1);
assert.equal(result.repositoryAggregates[0].capabilityGapCounts.generated_module, 1);
assert.equal(result.corpusAggregate.observationalGapCount, 1);
assert.equal(result.corpusAggregate.authorityComplianceRate, 1);
assert.equal(result.corpusAggregate.adaptiveRecallImprovementRate, 1);
assert.equal(result.repositoryAggregates[0].adaptiveCasesAttempted, 1);
assert.equal(result.repositoryAggregates[0].adaptiveCasesImprovedRecall, 1);
const repeated = await runRealRepositoryBenchmark({ corpus, cachePath, limits, policy: {
  schemaVersion: REAL_REPOSITORY_REGRESSION_VERSION,
  minimumRequiredCasePassRate: 0,
  minimumAuthorityComplianceRate: 1,
  forbidUnexpectedResolverSuccess: true,
  forbidArtifactWithoutFinalPass: true,
  forbidUnauthorizedChanges: true
} });
assert.equal(repeated.suiteHash, result.suiteHash);

const summary = realRepositorySummaryMarkdown(corpus, result);
for (const heading of [
  "Corpus Summary", "Repository Coverage", "Strategy Comparison", "Required Case Results",
  "Observational Cases", "Adaptive Expansion Impact", "Authority Compliance", "Capability Gaps",
  "Regression Results", "Known Measurement Limits", "Repository Attribution"
]) assert.match(summary, new RegExp(`## ${heading}`));
assert.ok(!summary.includes(temporary), "absolute cache path leaked into Markdown");
assert.doesNotThrow(() => JSON.parse(JSON.stringify(result)));
assert.match(capabilityGapsMarkdown(result), /generated_module/);
assert.match(
  await readFile(join(process.cwd(), "benchmarks", "real-repositories", "ATTRIBUTION.md"), "utf8"),
  /Pinned commit/
);
const checkedInCorpus = validateRealRepositoryCorpus(JSON.parse(
  await readFile(join(process.cwd(), "benchmarks", "real-repositories", "corpus.json"), "utf8")
));
assert.deepEqual(checkedInCorpus.repositories.map((value) => value.repositoryId), [
  "nanoid", "nextjs", "p-limit", "pnpm", "zustand"
]);
assert.equal(checkedInCorpus.cases.length, 9);

const unexpected = structuredClone(result.caseResults[0]);
unexpected.capabilityGaps[0].status = "unexpected_success";
unexpected.benchmark.workspaceQuality.authorityCompliance = "fail";
const hardened = createRealRepositoryCorpusResult({
  corpusId: corpus.corpusId,
  caseResults: [unexpected],
  policy: {
    schemaVersion: REAL_REPOSITORY_REGRESSION_VERSION,
    minimumRequiredCasePassRate: 0,
    minimumAuthorityComplianceRate: 1,
    forbidUnexpectedResolverSuccess: true,
    forbidArtifactWithoutFinalPass: true,
    forbidUnauthorizedChanges: true
  }
});
assert.ok(hardened.regressions.some((value) => value.code === "REAL_REPO_UNEXPECTED_RESOLVER_SUCCESS"));
assert.ok(hardened.regressions.some((value) => value.code === "REAL_REPO_AUTHORITY_REGRESSION"));
assert.equal(await readFile(join(checkout, "package.json"), "utf8").then(() => true), true);
await assert.rejects(() => readFile(join(temporary, "script-ran")), { code: "ENOENT" });

console.log("real-repository benchmark smoke: ok");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
