#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { mkdtemp, mkdir, readFile, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

(async () => {
  const operator = await import("../dist/packages/operator-workflow/src/index.js");
  const publishing = await import("../dist/packages/integrations/src/index.js");
  const temporary = await mkdtemp(join(tmpdir(), "operator-workflow-"));
  const remoteParent = join(temporary, "fixture-owner");
  const bare = join(remoteParent, "fixture-repository.git");
  const repository = join(temporary, "repository");
  const runDirectory = join(temporary, "run-output");
  const configPath = join(temporary, "bounded-task.json");
  await mkdir(remoteParent, { recursive: true });
  execFileSync("git", ["init", "--bare", "-q", bare]);
  execFileSync("git", ["init", "-q", "-b", "main", repository]);
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: repository });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: repository });
  await mkdir(join(repository, "src"));
  await mkdir(join(repository, "test"));
  await writeFile(
    join(repository, "src", "service.ts"),
    "export function compute(value: number): number { return value * 2; }\n"
  );
  await writeFile(
    join(repository, "test", "service.test.ts"),
    "import { compute } from '../src/service.js';\nvoid compute(2);\n"
  );
  await writeFile(
    join(repository, "src", "operator-context.ts"),
    "export const operatorContext = true;\n"
  );
  execFileSync("git", ["add", "."], { cwd: repository });
  execFileSync("git", ["commit", "-qm", "fixture"], { cwd: repository });
  execFileSync("git", ["remote", "add", "origin", bare], { cwd: repository });
  execFileSync("git", ["push", "-qu", "origin", "main"], { cwd: repository });
  const commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repository,
    encoding: "utf8"
  }).trim();
  const config = {
    schemaVersion: "bounded.operator-workflow-request/v1",
    repository: {
      repositoryId: "repository.operator.fixture",
      expectedCommitSha: commit
    },
    task: {
      taskId: "task.operator.fixture",
      summary: "Update compute safely",
      targetSymbols: ["compute"],
      candidatePaths: ["src/service.ts"]
    },
    authority: {
      readablePaths: ["src/**", "test/**"],
      allowedChangePaths: ["src/service.ts"],
      forbiddenPaths: [".github/**", "secret/**"]
    },
    executionBudget: {
      schemaVersion: "bounded.execution-budget/v1",
      maxRuntimeMs: 5000,
      maxAgentIterations: 5,
      maxToolCalls: 20,
      maxChangedFiles: 2,
      maxChangedLines: 20,
      maxRemaskRounds: 1,
      maxContextExpansionRounds: 1
    },
    executor: { adapterId: "fixture" },
    configuration: {
      adaptiveExpansion: { enabled: false, maxRetries: 0 },
      artifact: { enabled: true },
      publication: { adapterId: "github-draft-pr", enabled: true }
    }
  };
  await writeFile(configPath, JSON.stringify(config));

  const request = {
    ...config,
    repository: { ...config.repository, localPath: repository },
    outputDirectory: runDirectory
  };
  assert.doesNotThrow(() => operator.validateOperatorWorkflowRequest(request));
  assert.throws(() => operator.validateOperatorWorkflowRequest({ ...request, unknown: true }));
  assert.throws(() => operator.validateOperatorWorkflowRequest({
    ...request,
    repository: { ...request.repository, expectedCommitSha: "short" }
  }));
  assert.throws(() => operator.validateOperatorWorkflowRequest({
    ...request,
    authority: { ...request.authority, forbiddenPaths: ["src"] }
  }));
  assert.throws(() => operator.validateOperatorWorkflowRequest({
    ...request,
    configuration: { ...request.configuration, apiToken: "should-not-exist" }
  }));

  const cli = join(process.cwd(), "dist", "apps", "cli", "src", "bounded-agent.js");
  const cliRun = (args) => spawnSync(process.execPath, [cli, ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, GITHUB_TOKEN: "" }
  });
  const invalidConfigPath = join(temporary, "invalid-config.json");
  await writeFile(invalidConfigPath, JSON.stringify({ ...config, unknown: true }));
  const invalidConfig = cliRun([
    "inspect", "--config", invalidConfigPath, "--repository", repository, "--json"
  ]);
  assert.equal(invalidConfig.status, 2);
  assert.ok(JSON.parse(invalidConfig.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_CONFIG_INVALID"
  ));

  const inspectWorkflow = new operator.DefaultBoundedOperatorWorkflow();
  const commitMismatch = await inspectWorkflow.inspect({
    ...request,
    repository: { ...request.repository, expectedCommitSha: "0".repeat(40) }
  });
  assert.equal(commitMismatch.status, "rejected");
  assert.ok(commitMismatch.diagnostics.some((entry) => entry.code === "OPERATOR_COMMIT_MISMATCH"));
  const symbolMissing = await inspectWorkflow.inspect({
    ...request,
    task: { ...request.task, targetSymbols: ["missingSymbol"] }
  });
  assert.equal(symbolMissing.status, "rejected");
  assert.ok(symbolMissing.diagnostics.some((entry) => entry.code === "OPERATOR_SYMBOL_NOT_FOUND"));
  const ambiguousResolver = {
    async resolveSymbol(_repository, query) {
      return {
        status: "ambiguous",
        query,
        matches: [{ symbolId: "one" }, { symbolId: "two" }],
        diagnostics: []
      };
    },
    async resolveDirectDependencies() { return []; },
    async findReferencingTests() { return []; }
  };
  const ambiguous = await new operator.DefaultBoundedOperatorWorkflow({
    resolver: ambiguousResolver
  }).inspect(request);
  assert.equal(ambiguous.status, "needs_input");
  assert.ok(ambiguous.diagnostics.some((entry) => entry.code === "OPERATOR_SYMBOL_AMBIGUOUS"));

  const inspect = cliRun([
    "inspect", "--config", configPath, "--repository", repository, "--json", "--no-color"
  ]);
  assert.equal(inspect.status, 0, inspect.stderr);
  const inspected = JSON.parse(inspect.stdout);
  assert.equal(inspected.status, "ready");
  assert.equal(inspect.stdout.includes("\u001b["), false);
  assert.equal(inspect.stdout.includes(repository), false);
  assert.equal(execFileSync("git", ["status", "--porcelain"], {
    cwd: repository, encoding: "utf8"
  }).trim(), "");

  const run = cliRun([
    "run", "--config", configPath, "--repository", repository,
    "--output", runDirectory, "--json", "--no-color"
  ]);
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  const runResult = JSON.parse(run.stdout);
  assert.ok(["completed", "needs_human_review"].includes(runResult.status));
  assert.match(runResult.artifactId, /^sha256:[0-9a-f]{64}$/);
  const state = JSON.parse(await readFile(join(runDirectory, "run-state.json"), "utf8"));
  assert.equal(state.schemaVersion, "bounded.operator-run-state/v1");
  assert.equal(state.outputFiles.some((entry) => entry.path === "draft-pr-artifact.json"), true);
  assert.equal(JSON.stringify(state).includes(repository), false);
  assert.equal((await readFile(join(runDirectory, "request.json"), "utf8")).includes(repository), false);
  assert.equal((await readFile(join(runDirectory, "run-summary.md"), "utf8")).includes("Next Operator Action"), true);
  for (const entry of state.outputFiles) {
    const content = await readFile(join(runDirectory, entry.path), "utf8");
    assert.equal(content.includes(repository), false);
    assert.equal(content.includes("should-not-exist"), false);
  }
  const canonical = await import("../dist/packages/product-runtime/src/agent-event-ledger.js");
  for (const file of [
    "request.json", "inspect-result.json", "run-result.json",
    "workspace-manifest.json", "mutation-set.json", "draft-pr-artifact.json"
  ]) {
    const content = await readFile(join(runDirectory, file), "utf8");
    assert.equal(content, `${canonical.canonicalizeJson(JSON.parse(content))}\n`);
  }
  const runtimeEvents = (await readFile(join(runDirectory, "runtime-events.jsonl"), "utf8"))
    .trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(
    runtimeEvents.map((event) => event.sequence),
    runtimeEvents.map((_, index) => index + 1)
  );
  const deterministicRunDirectory = join(temporary, "run-output-repeat");
  const deterministicRun = cliRun([
    "run", "--config", configPath, "--repository", repository,
    "--output", deterministicRunDirectory, "--json"
  ]);
  assert.equal(deterministicRun.status, 0, deterministicRun.stderr);
  const deterministicResult = JSON.parse(deterministicRun.stdout);
  assert.equal(deterministicResult.artifactId, runResult.artifactId);
  assert.equal(deterministicResult.runDirectoryId, runResult.runDirectoryId);

  const repeatedRun = cliRun([
    "run", "--config", configPath, "--repository", repository,
    "--output", runDirectory, "--json"
  ]);
  assert.equal(repeatedRun.status, 4);
  assert.ok(JSON.parse(repeatedRun.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_OUTPUT_EXISTS"
  ));

  const adaptiveConfigPath = join(temporary, "bounded-task-adaptive.json");
  const adaptiveRunDirectory = join(temporary, "adaptive-run");
  await writeFile(adaptiveConfigPath, JSON.stringify({
    ...config,
    configuration: {
      ...config.configuration,
      adaptiveExpansion: { enabled: true, maxRetries: 1 }
    }
  }));
  const adaptiveRun = cliRun([
    "run", "--config", adaptiveConfigPath, "--repository", repository,
    "--output", adaptiveRunDirectory, "--json"
  ]);
  assert.equal(adaptiveRun.status, 0, `${adaptiveRun.stdout}\n${adaptiveRun.stderr}`);
  const adaptiveResult = JSON.parse(await readFile(
    join(adaptiveRunDirectory, "run-result.json"), "utf8"
  ));
  assert.equal(adaptiveResult.adaptiveExpansion.attempted, true);
  assert.equal(adaptiveResult.adaptiveExpansion.completed, true);
  assert.equal(adaptiveResult.adaptiveExpansion.retryCount, 1);
  assert.equal(
    (await readFile(join(adaptiveRunDirectory, "run-summary.md"), "utf8"))
      .includes("- Completed: true"),
    true
  );

  const artifact = cliRun([
    "artifact", "validate", "--artifact",
    join(runDirectory, "draft-pr-artifact.json"), "--json"
  ]);
  assert.equal(artifact.status, 0, artifact.stderr);
  assert.equal(JSON.parse(artifact.stdout).status, "valid");

  const beforeHead = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repository, encoding: "utf8"
  }).trim();
  const dry = cliRun([
    "publish", "--run-directory", runDirectory, "--repository", repository,
    "--owner", "fixture-owner", "--repo", "fixture-repository", "--base", "main",
    "--json", "--no-color"
  ]);
  assert.equal(dry.status, 0, `${dry.stdout}\n${dry.stderr}`);
  const dryResult = JSON.parse(dry.stdout);
  assert.equal(dryResult.status, "validated");
  assert.equal(execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repository, encoding: "utf8"
  }).trim(), beforeHead);
  assert.equal(execFileSync("git", ["status", "--porcelain"], {
    cwd: repository, encoding: "utf8"
  }).trim(), "");

  const noConfirm = cliRun([
    "publish", "--run-directory", runDirectory, "--repository", repository,
    "--owner", "fixture-owner", "--repo", "fixture-repository", "--base", "main",
    "--execute", "--json"
  ]);
  assert.equal(noConfirm.status, 7);
  assert.ok(JSON.parse(noConfirm.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_ARTIFACT_CONFIRMATION_MISMATCH"
  ));

  const wrongConfirm = cliRun([
    "publish", "--run-directory", runDirectory, "--repository", repository,
    "--owner", "fixture-owner", "--repo", "fixture-repository", "--base", "main",
    "--execute", "--confirm-artifact", `sha256:${"0".repeat(64)}`, "--json"
  ]);
  assert.equal(wrongConfirm.status, 7);
  const missingCredential = cliRun([
    "publish", "--run-directory", runDirectory, "--repository", repository,
    "--owner", "fixture-owner", "--repo", "fixture-repository", "--base", "main",
    "--execute", "--confirm-artifact", runResult.artifactId, "--json"
  ]);
  assert.equal(missingCredential.status, 7);
  assert.ok(JSON.parse(missingCredential.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_PUBLICATION_REJECTED"
  ));

  class FakeGitHub {
    constructor() { this.pr = null; this.creates = 0; }
    async getRepository() {
      return { permissions: { metadataRead: true, contentsWrite: true, pullRequestsWrite: true } };
    }
    async getPullRequestByHead() { return this.pr; }
    async createDraftPullRequest(input) {
      this.creates += 1;
      this.pr = {
        number: 11,
        url: "https://github.example/pr/11",
        draft: true,
        state: "open",
        merged: false,
        headBranch: input.headBranch,
        baseBranch: input.baseBranch,
        body: input.body
      };
      return this.pr;
    }
    async updatePullRequest() { throw new Error("unused"); }
    async addLabels() {}
    async requestReviewers() {}
  }
  const fakeGitHub = new FakeGitHub();
  const githubAdapter = new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(),
    fakeGitHub
  );
  const publicationAdapter = {
    async publish(input) {
      return githubAdapter.publish({
        schemaVersion: "bounded.draft-pr-publish-request/v1",
        artifact: input.artifact,
        repository: {
          localPath: input.repositoryLocalPath,
          repositoryId: input.sourceRepository.repositoryId,
          expectedCommitSha: input.sourceRepository.commitSha,
          owner: input.repository.owner,
          name: input.repository.name,
          remoteName: input.repository.remoteName
        },
        mutation: input.mutation,
        configuration: {
          schemaVersion: "bounded.github-publishing-config/v1",
          baseBranch: input.configuration.baseBranch,
          branchPrefix: "operator-execute",
          draft: true,
          allowExistingBranch: true,
          allowExistingDraftPr: true
        },
        mode: input.mode,
        abortSignal: input.abortSignal
      });
    }
  };
  const executeWorkflow = new operator.DefaultBoundedOperatorWorkflow({
    publicationAdapters: { "github-draft-pr": publicationAdapter }
  });
  const publicationRequest = {
    runDirectory,
    repositoryLocalPath: repository,
    repository: {
      owner: "fixture-owner",
      name: "fixture-repository",
      remoteName: "origin"
    },
    configuration: { baseBranch: "main" },
    adapterId: "github-draft-pr",
    execute: true,
    confirmArtifactId: runResult.artifactId
  };
  const executed = await executeWorkflow.publish(publicationRequest);
  assert.equal(executed.status, "published", JSON.stringify(executed));
  assert.equal(executed.publication.pullRequest.draft, true);
  assert.equal(fakeGitHub.creates, 1);
  assert.equal(execFileSync("git", ["status", "--porcelain"], {
    cwd: repository, encoding: "utf8"
  }).trim(), "");
  const idempotent = await executeWorkflow.publish(publicationRequest);
  assert.equal(idempotent.status, "already_published");
  assert.equal(fakeGitHub.creates, 1);

  const reviewConfigPath = join(temporary, "bounded-task-review.json");
  const reviewRunDirectory = join(temporary, "review-run");
  await writeFile(reviewConfigPath, JSON.stringify({
    ...config,
    task: { ...config.task, summary: "[human-review] Update compute safely" }
  }));
  const reviewRun = cliRun([
    "run", "--config", reviewConfigPath, "--repository", repository,
    "--output", reviewRunDirectory, "--json"
  ]);
  assert.equal(reviewRun.status, 0, `${reviewRun.stdout}\n${reviewRun.stderr}`);
  const reviewResult = JSON.parse(reviewRun.stdout);
  assert.equal(reviewResult.status, "needs_human_review");
  const reviewGuard = await executeWorkflow.publish({
    ...publicationRequest,
    runDirectory: reviewRunDirectory,
    confirmArtifactId: reviewResult.artifactId
  });
  assert.equal(reviewGuard.status, "rejected");
  assert.ok(reviewGuard.diagnostics.some((entry) =>
    entry.code === "OPERATOR_HUMAN_REVIEW_CONFIRMATION_REQUIRED"
  ));

  const tamperedDirectory = join(temporary, "tampered-run");
  execFileSync("cp", ["-R", runDirectory, tamperedDirectory]);
  const tamperedMutation = JSON.parse(await readFile(join(tamperedDirectory, "mutation-set.json"), "utf8"));
  tamperedMutation.files[0].content += "tampered";
  await writeFile(join(tamperedDirectory, "mutation-set.json"), JSON.stringify(tamperedMutation));
  const tampered = cliRun([
    "publish", "--run-directory", tamperedDirectory, "--repository", repository,
    "--owner", "fixture-owner", "--repo", "fixture-repository", "--base", "main",
    "--json"
  ]);
  assert.equal(tampered.status, 7);
  assert.ok(JSON.parse(tampered.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_RUN_OUTPUT_TAMPERED"
  ));

  const aborted = await new operator.DefaultBoundedOperatorWorkflow().execute(
    request,
    AbortSignal.abort()
  );
  assert.equal(aborted.status, "aborted");
  assert.ok(aborted.diagnostics.some((entry) => entry.code === "OPERATOR_ABORTED"));

  await writeFile(join(repository, "dirty.txt"), "dirty");
  const dirtyInspect = cliRun([
    "inspect", "--config", configPath, "--repository", repository, "--json"
  ]);
  assert.equal(dirtyInspect.status, 3);
  assert.ok(JSON.parse(dirtyInspect.stdout).diagnostics.some((entry) =>
    entry.code === "OPERATOR_WORKTREE_DIRTY"
  ));
  execFileSync("git", ["clean", "-f", "--", "dirty.txt"], { cwd: repository });

  console.log(JSON.stringify({
    ok: true,
    decision: "operator_workflow_ready",
    runDirectoryId: state.runDirectoryId,
    artifactId: runResult.artifactId,
    checks: [
      "config-validation", "exit-codes", "inspect-read-only", "inspect-rejections",
      "bounded-run", "deterministic-identity", "adaptive-run", "state-manifest",
      "output-exists", "artifact-validation", "publication-dry-run",
      "confirmation-guard", "publication-failure-exit", "publication-execute", "idempotent-publication",
      "human-review-guard", "tamper-detection", "abort", "json-purity"
    ]
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
