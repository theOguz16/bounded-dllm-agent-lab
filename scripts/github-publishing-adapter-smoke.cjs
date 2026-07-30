#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { access, chmod, mkdtemp, mkdir, readFile, symlink, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { tmpdir } = require("node:os");

(async () => {
  const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const artifactInternal = await import("../dist/packages/product-runtime/src/draft-pr-artifact.js");
  const publishing = await import("../dist/packages/integrations/src/index.js");
  const temporary = await mkdtemp(join(tmpdir(), "github-publishing-"));
  const remoteParent = join(temporary, "fixture-owner");
  const bare = join(remoteParent, "fixture-repository.git");
  const work = join(temporary, "work");
  await mkdir(remoteParent, { recursive: true });
  execFileSync("git", ["init", "--bare", "-q", bare]);
  execFileSync("git", ["init", "-q", "-b", "main", work]);
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: work });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: work });
  await mkdir(join(work, "src"));
  const before = "export const value = 'before'\n";
  const after = "export const value = 'after'\n";
  await writeFile(join(work, "src", "service.ts"), before);
  await writeFile(join(work, "hook-marker"), "clean");
  execFileSync("git", ["add", "."], { cwd: work });
  execFileSync("git", ["commit", "-qm", "initial"], { cwd: work });
  execFileSync("git", ["remote", "add", "origin", bare], { cwd: work });
  execFileSync("git", ["push", "-qu", "origin", "main"], { cwd: work });
  const hookMarker = join(temporary, "hook-ran");
  const hookPath = join(work, ".git", "hooks", "pre-commit");
  await writeFile(hookPath, `#!/bin/sh\nprintf ran > '${hookMarker}'\n`);
  await chmod(hookPath, 0o755);
  const sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: work, encoding: "utf8" }).trim();
  const hash = (value) => `sha256:${createHash("sha256").update(value).digest("hex")}`;
  const manifestA = runtime.hashCanonicalJson({ manifest: "initial" });
  const manifestB = runtime.hashCanonicalJson({ manifest: "final" });
  const receiptId = runtime.hashCanonicalJson({ receipt: "src/service.ts" });
  const changedFile = {
    path: "src/service.ts",
    changeType: "modified",
    addedLines: 1,
    removedLines: 1,
    contentBeforeHash: hash(before),
    contentAfterHash: hash(after),
    relatedSymbols: ["value"],
    evidenceReceiptIds: [receiptId]
  };
  const budget = {
    limit: {
      schemaVersion: "bounded.execution-budget/v1", maxRuntimeMs: 5000,
      maxAgentIterations: 4, maxToolCalls: 10, maxChangedFiles: 5,
      maxChangedLines: 100, maxRemaskRounds: 1, maxContextExpansionRounds: 1
    },
    consumed: {
      runtimeMs: 1, iterations: 1, toolCalls: 1, changedFiles: 1,
      changedLines: 2, remaskRounds: 0, contextExpansionRounds: 0,
      additionalContextTokens: 0
    },
    remaining: {
      runtimeMs: 4999, iterations: 3, toolCalls: 9, changedFiles: 4,
      changedLines: 98, remaskRounds: 1, contextExpansionRounds: 1
    },
    exceeded: false
  };
  const source = {
    repository: { repositoryId: "repository.fixture", commitSha: sourceCommit },
    run: {
      runId: "run.fixture", terminalOutcome: "verified_draft_ready", aborted: false
    },
    task: {
      summary: "Update rate limiter; $(touch injected)", primaryTarget: "value",
      primaryFile: "src/service.ts"
    },
    changedFiles: [changedFile],
    authority: { allowedChangePaths: ["src/service.ts"], forbiddenPaths: ["secret"] },
    workspace: {
      initialManifestHash: manifestA, finalManifestHash: manifestB,
      selectedFiles: ["src/service.ts"], selectedSymbols: ["value"], selectedTests: [],
      evidenceReceiptIds: [receiptId], initialFileCount: 1, finalFileCount: 1,
      expansionAttempted: false, expansionCompleted: false, expansionRounds: 0,
      addedFiles: [], addedSymbols: []
    },
    verification: {
      finalStatus: "passed", verifierId: "deterministic-verifier/v2", findings: [],
      finalPassRequired: true, finalPassObserved: true, retryCount: 0
    },
    governance: {
      outcome: "approved", authorityCompliant: true, policyCodes: ["pass"],
      humanReviewReasons: [], artifactAllowed: true, producedAfterFinalVerifier: true
    },
    executionBudget: budget
  };
  const artifact = new runtime.DeterministicDraftPrArtifactBuilder().build({
    ...source,
    provenance: artifactInternal.deriveDraftPrArtifactProvenance(source)
  });
  const mutation = publishing.createCanonicalMutationSet([{
    path: "src/service.ts", operation: "modified", content: after,
    artifactChange: artifact.changes.changedFiles[0]
  }]);
  const config = {
    schemaVersion: "bounded.github-publishing-config/v1",
    baseBranch: "main", branchPrefix: "Agent / Unsafe $(touch nope)",
    commitAuthor: { name: "Bounded Agent", email: "agent@example.invalid" },
    draft: true, labels: ["agent"], reviewers: ["reviewer"],
    allowExistingBranch: true, allowExistingDraftPr: true
  };

  class FakeGitHub {
    constructor() {
      this.pr = null;
      this.creates = 0;
      this.mutations = 0;
      this.lastCreate = null;
    }
    async getRepository() {
      return { permissions: { metadataRead: true, contentsWrite: true, pullRequestsWrite: true } };
    }
    async getPullRequestByHead() { return this.pr; }
    async createDraftPullRequest(input) {
      this.creates++;
      this.mutations++;
      this.lastCreate = input;
      this.pr = {
        number: 7, url: "https://github.example/pr/7", draft: true,
        state: "open", merged: false, headBranch: input.headBranch,
        baseBranch: input.baseBranch, body: input.body
      };
      return this.pr;
    }
    async updatePullRequest() { throw new Error("not used"); }
    async addLabels() { this.mutations++; }
    async requestReviewers() { this.mutations++; }
  }
  const fake = new FakeGitHub();
  const events = [];
  const eventSink = { async emit(type, payload) { events.push({ type, payload }); } };
  const adapter = new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), fake, eventSink
  );
  const request = (overrides = {}) => ({
    schemaVersion: "bounded.draft-pr-publish-request/v1",
    artifact,
    repository: {
      localPath: work, repositoryId: "repository.fixture", expectedCommitSha: sourceCommit,
      owner: "fixture-owner", name: "fixture-repository", remoteName: "origin"
    },
    mutation,
    configuration: config,
    mode: "execute",
    ...overrides
  });

  const branchA = publishing.deterministicPublishingBranchName(artifact, config);
  const branchB = publishing.deterministicPublishingBranchName(artifact, config);
  assert.equal(branchA, branchB);
  assert.match(branchA, /^[a-z0-9._-]+\/[a-z0-9._-]+$/);
  assert.ok(branchA.length <= 120);
  assert.ok(!branchA.includes("$("));
  const changedArtifact = { ...artifact, artifactId: `sha256:${"1".repeat(64)}` };
  assert.notEqual(
    publishing.deterministicPublishingBranchName(changedArtifact, config),
    branchA
  );

  const dryFake = new FakeGitHub();
  const dry = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), dryFake
  ).publish(request({ mode: "dry_run" }));
  assert.equal(dry.status, "validated");
  assert.equal(dryFake.mutations, 0);
  assert.equal(execFileSync("git", ["rev-parse", "HEAD"], { cwd: work, encoding: "utf8" }).trim(), sourceCommit);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: work, encoding: "utf8" }).trim(), "");
  assert.ok(dry.preview.commitMessage.includes(artifact.artifactId));

  const published = await adapter.publish(request());
  assert.equal(published.status, "published");
  assert.equal(published.pullRequest.draft, true);
  assert.equal(published.pullRequest.baseBranch, "main");
  assert.equal(fake.creates, 1);
  assert.equal(fake.lastCreate.body.includes("bounded-artifact-id"), true);
  assert.equal(Object.isFrozen(published), true);
  assert.equal(Object.isFrozen(published.receipt), true);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(published)));
  assert.equal(JSON.stringify(published).includes(work), false);
  assert.equal(JSON.stringify(published).includes("token"), false);
  assert.equal(JSON.stringify(events).includes(artifact.draftPr.body), false);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: work, encoding: "utf8" }).trim(), "");
  assert.equal(execFileSync("git", ["branch", "--show-current"], { cwd: work, encoding: "utf8" }).trim(), "main");
  const remoteFile = execFileSync("git", [
    `--git-dir=${bare}`, "show", `${branchA}:src/service.ts`
  ], { encoding: "utf8" });
  assert.equal(remoteFile, after);
  assert.equal(await readFile(join(work, "hook-marker"), "utf8"), "clean");
  await assert.rejects(() => access(hookMarker));

  const repeated = await adapter.publish(request());
  assert.equal(repeated.status, "already_published");
  assert.equal(fake.creates, 1);
  fake.pr = { ...fake.pr, state: "closed", merged: true };
  const closed = await adapter.publish(request());
  assert.equal(closed.status, "already_published");
  assert.ok(closed.diagnostics.some((value) => value.code === "PUBLISH_PR_ALREADY_EXISTS"));
  fake.pr = { ...fake.pr, state: "open", merged: false };

  const invalid = structuredClone(artifact);
  invalid.draftPr.title = "tampered";
  const invalidResult = await adapter.publish(request({ artifact: invalid }));
  assert.equal(invalidResult.status, "rejected");
  assert.ok(invalidResult.diagnostics.some((value) => value.code === "PUBLISH_ARTIFACT_INVALID"));

  const mismatch = await adapter.publish(request({
    repository: { ...request().repository, repositoryId: "other" }
  }));
  assert.ok(mismatch.diagnostics.some((value) => value.code === "PUBLISH_REPOSITORY_MISMATCH"));
  const commitMismatch = await adapter.publish(request({
    repository: { ...request().repository, expectedCommitSha: "0".repeat(40) }
  }));
  assert.ok(commitMismatch.diagnostics.some((value) => value.code === "PUBLISH_COMMIT_MISMATCH"));
  const hashMismatch = await adapter.publish(request({
    mutation: { ...mutation, mutationSetHash: runtime.hashCanonicalJson({ stale: true }) }
  }));
  assert.ok(hashMismatch.diagnostics.some((value) => value.code === "PUBLISH_MUTATION_HASH_MISMATCH"));
  const unauthorized = await adapter.publish(request({
    mutation: {
      ...mutation,
      files: [{ ...mutation.files[0], path: "other.ts" }]
    }
  }));
  assert.ok(unauthorized.diagnostics.some((value) => value.code === "PUBLISH_AUTHORITY_VIOLATION"));
  const remoteMismatch = await adapter.publish(request({
    repository: { ...request().repository, owner: "other-owner" }
  }));
  assert.ok(remoteMismatch.diagnostics.some((value) => value.code === "PUBLISH_REMOTE_MISMATCH"));

  await writeFile(join(work, "dirty.txt"), "dirty");
  const dirty = await adapter.publish(request());
  assert.ok(dirty.diagnostics.some((value) => value.code === "PUBLISH_WORKTREE_DIRTY"));
  execFileSync("git", ["clean", "-f", "--", "dirty.txt"], { cwd: work });

  const missingBase = await adapter.publish(request({
    configuration: { ...config, baseBranch: "missing" }
  }));
  assert.ok(missingBase.diagnostics.some((value) => value.code === "PUBLISH_BASE_BRANCH_NOT_FOUND"));

  const deniedClient = new FakeGitHub();
  deniedClient.getRepository = async () => ({
    permissions: { metadataRead: true, contentsWrite: false, pullRequestsWrite: false }
  });
  const denied = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), deniedClient
  ).publish(request({ configuration: { ...config, branchPrefix: "denied-agent" } }));
  assert.ok(denied.diagnostics.some((value) => value.code === "PUBLISH_GITHUB_PERMISSION_DENIED"));

  const limitedClient = new FakeGitHub();
  limitedClient.getRepository = async () => {
    throw Object.assign(new Error("Authorization: Bearer should-not-leak"), {
      code: "PUBLISH_GITHUB_RATE_LIMITED", retryable: true
    });
  };
  const limited = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), limitedClient
  ).publish(request({ configuration: { ...config, branchPrefix: "limited-agent" } }));
  assert.ok(limited.diagnostics.some((value) =>
    value.code === "PUBLISH_GITHUB_RATE_LIMITED" && value.retryable
  ));
  assert.equal(JSON.stringify(limited).includes("should-not-leak"), false);

  const conflictFake = new FakeGitHub();
  conflictFake.pr = {
    number: 8, url: "https://github.example/pr/8", draft: true,
    state: "open", merged: false, headBranch: branchA, baseBranch: "main",
    body: "<!-- bounded-artifact-id: sha256:different -->"
  };
  const conflict = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), conflictFake
  ).publish(request());
  assert.ok(conflict.diagnostics.some((value) => value.code === "PUBLISH_BRANCH_CONFLICT"));

  // A fresh artifact/repository exercises failures after branch creation.
  const secondWork = join(temporary, "second-work");
  execFileSync("git", ["clone", "-q", bare, secondWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: secondWork });
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: secondWork });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: secondWork });
  const request2 = (overrides = {}) => request({
    repository: { ...request().repository, localPath: secondWork },
    configuration: { ...config, branchPrefix: "second-agent" },
    ...overrides
  });
  class PushFailGit extends publishing.NodeLocalGitPublishingClient {
    async pushBranch() { throw new Error("Bearer secret-token"); }
  }
  const pushFake = new FakeGitHub();
  const pushFailure = await new publishing.GitHubDraftPrPublishingAdapter(
    new PushFailGit(), pushFake
  ).publish(request2());
  assert.equal(pushFailure.status, "failed");
  assert.ok(pushFailure.diagnostics.some((value) => value.code === "PUBLISH_PUSH_FAILED" && value.phase === "push"));
  assert.equal(pushFake.creates, 0);
  assert.equal(JSON.stringify(pushFailure).includes("secret-token"), false);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: secondWork, encoding: "utf8" }).trim(), "");

  const partialWork = join(temporary, "partial-work");
  execFileSync("git", ["clone", "-q", bare, partialWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: partialWork });
  class PartialApplyFailGit extends publishing.NodeLocalGitPublishingClient {
    constructor() { super(); this.commits = 0; }
    async applyMutationSet() { throw new Error("partial application"); }
    async createCommit(input) { this.commits++; return super.createCommit(input); }
  }
  const partialGit = new PartialApplyFailGit();
  const partialFailure = await new publishing.GitHubDraftPrPublishingAdapter(
    partialGit, new FakeGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: partialWork },
    configuration: { ...config, branchPrefix: "partial-agent" }
  }));
  assert.ok(partialFailure.diagnostics.some((value) =>
    value.code === "PUBLISH_MUTATION_APPLY_FAILED" && value.phase === "mutation"
  ));
  assert.equal(partialGit.commits, 0);
  assert.equal(execFileSync("git", ["status", "--porcelain"], {
    cwd: partialWork, encoding: "utf8"
  }).trim(), "");

  const unexpectedWork = join(temporary, "unexpected-work");
  execFileSync("git", ["clone", "-q", bare, unexpectedWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: unexpectedWork });
  class UnexpectedDiffGit extends publishing.NodeLocalGitPublishingClient {
    constructor() { super(); this.commits = 0; }
    async applyMutationSet(input) {
      const result = await super.applyMutationSet(input);
      return { ...result, changedFiles: [...result.changedFiles, "unexpected.ts"].sort() };
    }
    async createCommit(input) { this.commits++; return super.createCommit(input); }
  }
  const unexpectedGit = new UnexpectedDiffGit();
  const unexpectedFailure = await new publishing.GitHubDraftPrPublishingAdapter(
    unexpectedGit, new FakeGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: unexpectedWork },
    configuration: { ...config, branchPrefix: "unexpected-agent" }
  }));
  assert.ok(unexpectedFailure.diagnostics.some((value) =>
    value.code === "PUBLISH_MUTATION_APPLY_FAILED" && value.phase === "mutation"
  ));
  assert.equal(unexpectedGit.commits, 0);

  class PrFailGitHub extends FakeGitHub {
    async createDraftPullRequest() { this.creates++; throw new Error("network"); }
  }
  const thirdWork = join(temporary, "third-work");
  execFileSync("git", ["clone", "-q", bare, thirdWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: thirdWork });
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: thirdWork });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: thirdWork });
  const prFailure = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), new PrFailGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: thirdWork },
    configuration: { ...config, branchPrefix: "third-agent", deleteRemoteBranchOnFailure: false }
  }));
  assert.equal(prFailure.status, "failed");
  assert.equal(prFailure.cleanup.retainedRemoteBranch, true);
  assert.ok(prFailure.diagnostics.some((value) =>
    value.code === "PUBLISH_PR_CREATION_FAILED" && value.phase === "pull_request"
  ));

  const metadataWork = join(temporary, "metadata-work");
  execFileSync("git", ["clone", "-q", bare, metadataWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: metadataWork });
  class MetadataFailGitHub extends FakeGitHub {
    async addLabels() { throw new Error("labels denied"); }
    async requestReviewers() { throw new Error("reviewers denied"); }
  }
  const metadataResult = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), new MetadataFailGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: metadataWork },
    configuration: { ...config, branchPrefix: "metadata-agent" }
  }));
  assert.equal(metadataResult.status, "published");
  assert.ok(metadataResult.diagnostics.some((value) =>
    value.code === "PUBLISH_LABEL_FAILED" && value.severity === "warning"
  ));
  assert.ok(metadataResult.diagnostics.some((value) =>
    value.code === "PUBLISH_REVIEWER_FAILED" && value.severity === "warning"
  ));

  const fourthWork = join(temporary, "fourth-work");
  execFileSync("git", ["clone", "-q", bare, fourthWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: fourthWork });
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: fourthWork });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], { cwd: fourthWork });
  const controller = new AbortController();
  class AbortBeforePushGit extends publishing.NodeLocalGitPublishingClient {
    async createCommit(input) {
      const value = await super.createCommit(input);
      controller.abort();
      return value;
    }
  }
  const abortResult = await new publishing.GitHubDraftPrPublishingAdapter(
    new AbortBeforePushGit(), new FakeGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: fourthWork },
    configuration: { ...config, branchPrefix: "fourth-agent" },
    abortSignal: controller.signal
  }));
  assert.equal(abortResult.status, "aborted");
  assert.ok(abortResult.diagnostics.some((value) => value.code === "PUBLISH_ABORTED"));
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: fourthWork, encoding: "utf8" }).trim(), "");

  const receiptConfig = { ...config, branchPrefix: "receipt-agent" };
  const receiptOne = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), new FakeGitHub()
  ).publish(request2({ configuration: receiptConfig, mode: "dry_run" }));
  const receiptTwo = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), new FakeGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: fourthWork },
    configuration: receiptConfig,
    mode: "dry_run"
  }));
  assert.equal(receiptOne.receipt.receiptId, receiptTwo.receipt.receiptId);

  const linkWork = join(temporary, "link-work");
  execFileSync("git", ["clone", "-q", bare, linkWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: linkWork });
  await writeFile(join(temporary, "outside.ts"), before);
  await symlink(join(temporary, "outside.ts"), join(linkWork, "src", "link.ts"));
  const linkMutation = {
    ...mutation,
    files: [{ ...mutation.files[0], path: "src/link.ts" }]
  };
  await assert.rejects(
    () => new publishing.NodeLocalGitPublishingClient().validateMutationSet({
      localPath: linkWork, mutation: linkMutation
    }),
    (error) => error.code === "PUBLISH_AUTHORITY_VIOLATION"
  );
  assert.throws(() => publishing.createCanonicalMutationSet([{
    ...mutation.files[0], path: "../outside.ts",
    artifactChange: { ...mutation.files[0].artifactChange, path: "../outside.ts" }
  }]));

  const credentialWork = join(temporary, "credential-work");
  execFileSync("git", ["clone", "-q", bare, credentialWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: credentialWork });
  execFileSync("git", [
    "remote", "set-url", "origin",
    "https://credential-user:credential-secret@github.com/fixture-owner/fixture-repository.git"
  ], { cwd: credentialWork });
  const credentialResult = await new publishing.GitHubDraftPrPublishingAdapter(
    new publishing.NodeLocalGitPublishingClient(), new FakeGitHub()
  ).publish(request2({
    repository: { ...request().repository, localPath: credentialWork },
    configuration: { ...config, branchPrefix: "credential-agent" },
    mode: "dry_run"
  }));
  assert.equal(credentialResult.status, "validated");
  assert.equal(JSON.stringify(credentialResult).includes("credential-secret"), false);

  const receiptAgain = await adapter.publish(request({ mode: "dry_run" }));
  assert.equal(
    publishing.deterministicPublishingBranchName(artifact, config),
    receiptAgain.branch.name
  );

  const cliWork = join(temporary, "cli-work");
  execFileSync("git", ["clone", "-q", bare, cliWork]);
  execFileSync("git", ["checkout", "-q", "main"], { cwd: cliWork });
  const artifactPath = join(temporary, "artifact.json");
  const mutationPath = join(temporary, "mutation.json");
  const outputPath = join(temporary, "draft-pr-publishing-result.json");
  await writeFile(artifactPath, JSON.stringify(artifact));
  await writeFile(mutationPath, JSON.stringify(mutation));
  execFileSync("npm", [
    "run", "publish:draft-pr", "--",
    "--artifact", artifactPath,
    "--mutation", mutationPath,
    "--repository", cliWork,
    "--owner", "fixture-owner",
    "--repo", "fixture-repository",
    "--base", "main",
    "--branch-prefix", "cli-dry",
    "--dry-run",
    "--output", outputPath
  ], { cwd: process.cwd(), stdio: "pipe", env: { ...process.env, GITHUB_TOKEN: "" } });
  const cliResult = JSON.parse(await readFile(outputPath, "utf8"));
  assert.equal(cliResult.status, "validated");
  assert.equal(execFileSync("git", ["status", "--porcelain"], {
    cwd: cliWork, encoding: "utf8"
  }).trim(), "");

  console.log(JSON.stringify({
    ok: true,
    decision: "github_publishing_adapter_ready",
    receipt: published.receipt,
    checks: [
      "preflight", "deterministic-branch", "dry-run", "bare-remote-publish",
      "idempotency", "authority", "mutation-fail-closed", "push-failure",
      "pr-failure", "metadata-diagnostics", "abort-cleanup", "security",
      "receipt-immutability"
    ]
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
