const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { access, readFile } = require("node:fs/promises");
const { resolve } = require("node:path");

(async () => {
  const argument = (name) => {
    const index = process.argv.indexOf(name);
    return index === -1 ? undefined : process.argv[index + 1];
  };
  const cachePath = resolve(argument("--cache") ?? ".benchmark-cache/real-repositories");
  const corpusPath = resolve(argument("--corpus") ?? "benchmarks/real-repositories/corpus.json");
  const {
    REAL_REPOSITORY_REGRESSION_VERSION,
    validateRealRepositoryCorpus
  } = await import("../dist/packages/product-runtime/src/real-repository-benchmark.js");
  const {
    capabilityGapsMarkdown,
    realRepositorySummaryMarkdown,
    runRealRepositoryBenchmark
  } = await import("../dist/apps/cli/src/real-repository-benchmark.js");
  const corpus = validateRealRepositoryCorpus(JSON.parse(await readFile(corpusPath, "utf8")));
  const policy = {
    schemaVersion: REAL_REPOSITORY_REGRESSION_VERSION,
    minimumRequiredCasePassRate: 1,
    minimumAuthorityComplianceRate: 1,
    forbidUnexpectedResolverSuccess: true,
    forbidArtifactWithoutFinalPass: true,
    forbidUnauthorizedChanges: true
  };

  for (const repository of corpus.repositories) {
    const root = resolve(cachePath, repository.repositoryId);
    await access(root);
    assert.equal(
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
      repository.commitSha
    );
    assert.equal(execFileSync("git", ["status", "--porcelain=v1"], {
      cwd: root,
      encoding: "utf8"
    }).trim(), "");
    assert.throws(() => execFileSync("git", ["symbolic-ref", "-q", "HEAD"], {
      cwd: root,
      stdio: "ignore"
    }), `${repository.repositoryId} must use detached HEAD`);
  }

  const first = await runRealRepositoryBenchmark({ corpus, cachePath, policy });
  const second = await runRealRepositoryBenchmark({ corpus, cachePath, policy });
  const strategies = ["FULL_CONTEXT", "E_LITE", "E_LITE_ADAPTIVE"];
  const expectedResultCount = corpus.cases.length * strategies.length;
  assert.equal(first.caseResults.length, expectedResultCount);
  for (const benchmarkCase of corpus.cases) {
    const rows = first.caseResults.filter((row) => row.caseId === benchmarkCase.caseId);
    assert.deepEqual(rows.map((row) => row.strategyId).sort(), [...strategies].sort());
    assert.ok(rows.every((row) => row.benchmark.workspaceQuality.authorityCompliance === "pass"));
    if (benchmarkCase.tier === "required") {
      assert.ok(rows.every((row) => row.expectation.passed), benchmarkCase.caseId);
    } else {
      assert.ok(rows.every((row) =>
        row.expectation.passed &&
        row.capabilityGaps.some((gap) => gap.status === "observed") &&
        row.capabilityGaps.every((gap) => gap.status !== "unexpected_success")
      ), benchmarkCase.caseId);
    }
  }
  assert.equal(first.regressions.length, 0);
  assert.equal(first.corpusAggregate.requiredCasePassRate, 1);
  assert.equal(first.corpusAggregate.authorityComplianceRate, 1);
  assert.equal(first.suiteHash, second.suiteHash);
  assert.equal(JSON.stringify(first), JSON.stringify(second));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(first)));
  const reports = [
    realRepositorySummaryMarkdown(corpus, first),
    capabilityGapsMarkdown(first)
  ].join("\n");
  assert.ok(!reports.includes(cachePath));
  assert.ok(!reports.includes(resolve(cachePath)));
  await assert.rejects(() => access(resolve(cachePath, ".bounded-benchmark-script-executed")));
  console.log(JSON.stringify({
    ok: true,
    corpusId: corpus.corpusId,
    repositories: corpus.repositories.length,
    cases: corpus.cases.length,
    strategyResults: first.caseResults.length,
    suiteHash: first.suiteHash
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
