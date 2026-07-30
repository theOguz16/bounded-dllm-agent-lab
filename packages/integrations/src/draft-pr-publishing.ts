import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { hashCanonicalJson } from "../../product-runtime/src/agent-event-ledger.js";
import {
  DeterministicDraftPrArtifactValidator,
  type DraftPrArtifactPackage,
  type DraftPrChangedFile
} from "../../product-runtime/src/draft-pr-artifact.js";
import { canonicalizeRepositoryRelativePath } from "../../product-runtime/src/runtime-contract-foundation.js";

export const DRAFT_PR_PUBLISH_REQUEST_VERSION = "bounded.draft-pr-publish-request/v1" as const;
export const GITHUB_PUBLISHING_CONFIG_VERSION = "bounded.github-publishing-config/v1" as const;
export const DRAFT_PR_PUBLISH_RESULT_VERSION = "bounded.draft-pr-publish-result/v1" as const;
export const DRAFT_PR_PUBLISHING_RECEIPT_VERSION = "bounded.draft-pr-publishing-receipt/v1" as const;
export const CANONICAL_MUTATION_SET_VERSION = "bounded.canonical-mutation-set/v1" as const;

export type DraftPrPublishingPhase =
  | "preflight" | "branch" | "mutation" | "commit" | "push"
  | "pull_request" | "metadata" | "cleanup";

export type DraftPrPublishingFailureCode =
  | "PUBLISH_ARTIFACT_INVALID" | "PUBLISH_REPOSITORY_MISMATCH"
  | "PUBLISH_COMMIT_MISMATCH" | "PUBLISH_MUTATION_HASH_MISMATCH"
  | "PUBLISH_WORKTREE_DIRTY" | "PUBLISH_REMOTE_MISMATCH"
  | "PUBLISH_BASE_BRANCH_NOT_FOUND" | "PUBLISH_BRANCH_CONFLICT"
  | "PUBLISH_MUTATION_APPLY_FAILED" | "PUBLISH_AUTHORITY_VIOLATION"
  | "PUBLISH_COMMIT_FAILED" | "PUBLISH_PUSH_FAILED"
  | "PUBLISH_PR_CREATION_FAILED" | "PUBLISH_PR_ALREADY_EXISTS"
  | "PUBLISH_ABORTED" | "PUBLISH_CLEANUP_FAILED"
  | "PUBLISH_GITHUB_PERMISSION_DENIED" | "PUBLISH_GITHUB_RATE_LIMITED";

export interface DraftPrPublishingDiagnostic {
  code: DraftPrPublishingFailureCode | "PUBLISH_LABEL_FAILED" | "PUBLISH_REVIEWER_FAILED";
  severity: "info" | "warning" | "error";
  phase: DraftPrPublishingPhase;
  message: string;
  retryable: boolean;
}

export interface CanonicalMutationFile {
  path: string;
  operation: "added" | "modified" | "deleted";
  content?: string;
  artifactChange: DraftPrChangedFile;
}

export interface CanonicalMutationSet {
  schemaVersion: typeof CANONICAL_MUTATION_SET_VERSION;
  mutationSetHash: string;
  files: CanonicalMutationFile[];
}

export interface GitHubPublishingConfiguration {
  schemaVersion: typeof GITHUB_PUBLISHING_CONFIG_VERSION;
  baseBranch: string;
  branchPrefix?: string;
  commitAuthor?: { name: string; email: string };
  draft: true;
  labels?: string[];
  reviewers?: string[];
  teamReviewers?: string[];
  allowExistingBranch?: boolean;
  allowExistingDraftPr?: boolean;
  deleteRemoteBranchOnFailure?: boolean;
}

export interface DraftPrPublishRequest {
  schemaVersion: typeof DRAFT_PR_PUBLISH_REQUEST_VERSION;
  artifact: DraftPrArtifactPackage;
  repository: {
    localPath: string;
    repositoryId: string;
    expectedCommitSha: string;
    owner: string;
    name: string;
    remoteName?: string;
  };
  mutation: CanonicalMutationSet;
  configuration: GitHubPublishingConfiguration;
  abortSignal?: AbortSignal;
  mode?: "dry_run" | "execute";
}

export interface GitRepositoryState {
  rootPath: string;
  headSha: string;
  currentBranch: string | null;
  clean: boolean;
  remoteUrl: string;
  baseBranchExists: boolean;
  localBranchExists: boolean;
  remoteBranchExists: boolean;
}

export interface AppliedMutationSummary {
  changedFiles: string[];
  contentAfterHashes: Record<string, string>;
}

export interface GitCommitResult { commitSha: string }
export interface GitPushResult { pushedCommitSha: string }

export interface LocalGitPublishingClient {
  inspectRepository(input: {
    localPath: string; remoteName: string; baseBranch: string; publishingBranch: string;
  }): Promise<GitRepositoryState>;
  validateMutationSet(input: {
    localPath: string; mutation: CanonicalMutationSet;
  }): Promise<void>;
  createBranch(input: { localPath: string; branchName: string; sourceCommitSha: string }): Promise<void>;
  applyMutationSet(input: { localPath: string; mutation: CanonicalMutationSet }): Promise<AppliedMutationSummary>;
  createCommit(input: {
    localPath: string; message: string; author?: { name: string; email: string };
  }): Promise<GitCommitResult>;
  pushBranch(input: { localPath: string; remoteName: string; branchName: string }): Promise<GitPushResult>;
  deleteLocalBranch(input: { localPath: string; branchName: string }): Promise<void>;
  deleteRemoteBranch?(input: { localPath: string; remoteName: string; branchName: string }): Promise<void>;
  restoreOriginalState(input: {
    localPath: string; originalBranch: string | null; originalCommitSha: string; mutation: CanonicalMutationSet;
  }): Promise<void>;
}

export interface GitHubPullRequest {
  number: number;
  url: string;
  draft: boolean;
  state: "open" | "closed";
  merged: boolean;
  headBranch: string;
  baseBranch: string;
  body: string;
}

export interface GitHubPublishingClient {
  getRepository(input: { owner: string; repository: string }): Promise<{
    permissions: { metadataRead: boolean; contentsWrite: boolean; pullRequestsWrite: boolean };
  }>;
  getPullRequestByHead(input: {
    owner: string; repository: string; headBranch: string;
  }): Promise<GitHubPullRequest | null>;
  createDraftPullRequest(input: {
    owner: string; repository: string; title: string; body: string;
    baseBranch: string; headBranch: string; draft: true;
  }): Promise<GitHubPullRequest>;
  updatePullRequest(input: {
    owner: string; repository: string; pullRequestNumber: number; title: string; body: string;
  }): Promise<GitHubPullRequest>;
  addLabels(input: {
    owner: string; repository: string; pullRequestNumber: number; labels: string[];
  }): Promise<void>;
  requestReviewers(input: {
    owner: string; repository: string; pullRequestNumber: number;
    reviewers: string[]; teamReviewers: string[];
  }): Promise<void>;
}

export interface DraftPrPublishingReceipt {
  schemaVersion: typeof DRAFT_PR_PUBLISHING_RECEIPT_VERSION;
  receiptId: string;
  artifactId: string;
  repositoryId: string;
  sourceCommitSha: string;
  branchName: string;
  publishedCommitSha?: string;
  pullRequestNumber?: number;
  artifactContentHash: string;
  mutationSetHash: string;
  workspaceManifestHash: string;
  publishingAdapterId: string;
  publishingAdapterVersion: string;
  status: string;
}

export interface DraftPrPublishResult {
  schemaVersion: typeof DRAFT_PR_PUBLISH_RESULT_VERSION;
  status: "validated" | "published" | "already_published" | "rejected" | "failed" | "aborted";
  publicationId: string;
  artifactId: string;
  repositoryId: string;
  commitSha: string;
  branch: { name: string; remoteName: string; pushedCommitSha?: string };
  pullRequest?: {
    number: number; url: string; draft: true; baseBranch: string; headBranch: string;
  };
  cleanup: {
    attempted: boolean; completed: boolean; retainedRemoteBranch: boolean; diagnosticCodes: string[];
  };
  diagnostics: DraftPrPublishingDiagnostic[];
  receipt: DraftPrPublishingReceipt;
  preview?: { commitMessage: string; pullRequestTitle: string; pullRequestBody: string };
}

export interface DraftPrPublishingAdapter {
  publish(request: DraftPrPublishRequest): Promise<DraftPrPublishResult>;
}

export interface PublishingEventSink {
  emit(type:
    | "publishing.started" | "publishing.branch_created" | "publishing.commit_created"
    | "publishing.push_completed" | "publishing.draft_pr_created"
    | "publishing.completed" | "publishing.rejected" | "publishing.failed",
  payload: Record<string, string | number | undefined>): Promise<void>;
}

class PublishFailure extends Error {
  constructor(
    readonly code: DraftPrPublishingFailureCode,
    readonly phase: DraftPrPublishingPhase,
    readonly retryable = false
  ) { super(code); }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function sha256(content: string | Buffer): string {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function contains(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

function marker(artifactId: string): string {
  return `<!-- bounded-artifact-id: ${artifactId} -->`;
}

function safeRef(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/.test(value) &&
    !value.includes("..") && !value.includes("@{") && !value.endsWith(".lock") &&
    !value.endsWith("/") && !value.includes("//");
}

function remoteMatches(remoteUrl: string, owner: string, repository: string): boolean {
  const sanitized = remoteUrl.replace(/\/\/[^/@]+@/, "//");
  const escaped = `${owner}/${repository}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:github\\.com[:/]|^file://.*/)${escaped}(?:\\.git)?/?$`, "i").test(sanitized) ||
    sanitized.endsWith(`/${owner}/${repository}.git`);
}

function diagnostic(
  code: DraftPrPublishingDiagnostic["code"],
  phase: DraftPrPublishingPhase,
  severity: DraftPrPublishingDiagnostic["severity"] = "error",
  retryable = false
): DraftPrPublishingDiagnostic {
  return { code, phase, severity, retryable, message: code };
}

export function createCanonicalMutationSet(files: readonly CanonicalMutationFile[]): CanonicalMutationSet {
  const normalized = files.map((file) => ({
    ...structuredClone(file),
    path: canonicalizeRepositoryRelativePath(file.path),
    artifactChange: {
      ...structuredClone(file.artifactChange),
      path: canonicalizeRepositoryRelativePath(file.artifactChange.path)
    }
  })).sort((a, b) => a.path.localeCompare(b.path));
  if (new Set(normalized.map((value) => value.path)).size !== normalized.length ||
      normalized.some((value) => value.path !== value.artifactChange.path)) {
    throw new TypeError("Canonical mutation paths are invalid.");
  }
  return deepFreeze({
    schemaVersion: CANONICAL_MUTATION_SET_VERSION,
    mutationSetHash: hashCanonicalJson(normalized.map((value) => value.artifactChange)),
    files: normalized
  });
}

export function deterministicPublishingBranchName(
  artifact: DraftPrArtifactPackage,
  configuration: GitHubPublishingConfiguration
): string {
  const prefix = (configuration.branchPrefix ?? "bounded-agent")
    .toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "").slice(0, 32) || "bounded-agent";
  const slug = artifact.draftPr.title.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72) || "draft-change";
  const suffix = artifact.artifactId.replace(/^sha256:/, "").slice(0, 8);
  return `${prefix}/${slug}-${suffix}`.slice(0, 120).replace(/[./-]+$/g, "");
}

function commitMessage(artifact: DraftPrArtifactPackage): string {
  const subject = artifact.draftPr.title.replace(/[\r\n\u0000-\u001f]/g, " ").trim().slice(0, 72);
  return `${subject}\n\nArtifact: ${artifact.artifactId}\nWorkspace: ${artifact.workspace.finalManifestHash.slice(0, 19)}\nVerifier: ${artifact.verification.finalStatus}`;
}

function prBody(artifact: DraftPrArtifactPackage, publishedCommit?: string): string {
  return [
    artifact.draftPr.body.trim(), "", "## Publishing Metadata", "",
    `- Published commit: \`${publishedCommit ?? "[dry-run]"}\``,
    `- Artifact ID: \`${artifact.artifactId}\``,
    `- Workspace manifest: \`${artifact.workspace.finalManifestHash}\``,
    `- Verifier: ${artifact.verification.finalStatus}`,
    `- Governance: ${artifact.governance.outcome}`, "", marker(artifact.artifactId)
  ].join("\n");
}

function receipt(input: {
  artifact: DraftPrArtifactPackage; branchName: string; status: string;
  publishedCommitSha?: string; pullRequestNumber?: number;
}): DraftPrPublishingReceipt {
  const core = {
    artifactId: input.artifact.artifactId,
    repositoryId: input.artifact.repository.repositoryId,
    sourceCommitSha: input.artifact.repository.commitSha,
    branchName: input.branchName,
    ...(input.publishedCommitSha === undefined ? {} : { publishedCommitSha: input.publishedCommitSha }),
    ...(input.pullRequestNumber === undefined ? {} : { pullRequestNumber: input.pullRequestNumber }),
    artifactContentHash: input.artifact.provenance.artifactContentHash,
    mutationSetHash: input.artifact.provenance.mutationSetHash,
    workspaceManifestHash: input.artifact.workspace.finalManifestHash,
    publishingAdapterId: "github-draft-pr",
    publishingAdapterVersion: "1",
    status: input.status
  };
  return deepFreeze({
    schemaVersion: DRAFT_PR_PUBLISHING_RECEIPT_VERSION,
    receiptId: hashCanonicalJson(core),
    ...core
  });
}

function abort(signal: AbortSignal | undefined, phase: DraftPrPublishingPhase): void {
  if (signal?.aborted) throw new PublishFailure("PUBLISH_ABORTED", phase);
}

export class GitHubDraftPrPublishingAdapter implements DraftPrPublishingAdapter {
  constructor(
    private readonly git: LocalGitPublishingClient,
    private readonly github: GitHubPublishingClient,
    private readonly events?: PublishingEventSink
  ) {}

  async publish(request: DraftPrPublishRequest): Promise<DraftPrPublishResult> {
    const remoteName = request.repository.remoteName ?? "origin";
    let branchName = "invalid";
    let original: GitRepositoryState | null = null;
    let pushedCommitSha: string | undefined;
    let pullRequest: GitHubPullRequest | undefined;
    let branchCreated = false;
    let pushed = false;
    let activePhase: DraftPrPublishingPhase = "preflight";
    const diagnostics: DraftPrPublishingDiagnostic[] = [];
    const cleanup = { attempted: false, completed: false, retainedRemoteBranch: false, diagnosticCodes: [] as string[] };
    const finish = (status: DraftPrPublishResult["status"]): DraftPrPublishResult => {
      const publishingReceipt = receipt({
        artifact: request.artifact, branchName, status, publishedCommitSha: pushedCommitSha,
        pullRequestNumber: pullRequest?.number
      });
      return deepFreeze({
        schemaVersion: DRAFT_PR_PUBLISH_RESULT_VERSION,
        status,
        publicationId: hashCanonicalJson({
          artifactId: request.artifact.artifactId,
          repositoryId: request.repository.repositoryId,
          commitSha: request.repository.expectedCommitSha,
          branchName
        }),
        artifactId: request.artifact.artifactId,
        repositoryId: request.repository.repositoryId,
        commitSha: request.repository.expectedCommitSha,
        branch: { name: branchName, remoteName, ...(pushedCommitSha ? { pushedCommitSha } : {}) },
        ...(pullRequest ? {
          pullRequest: {
            number: pullRequest.number, url: pullRequest.url, draft: true as const,
            baseBranch: pullRequest.baseBranch, headBranch: pullRequest.headBranch
          }
        } : {}),
        cleanup,
        diagnostics: diagnostics.sort((a, b) => a.phase.localeCompare(b.phase) || a.code.localeCompare(b.code)),
        receipt: publishingReceipt,
        ...((request.mode ?? "execute") === "dry_run" ? {
          preview: {
            commitMessage: commitMessage(request.artifact),
            pullRequestTitle: request.artifact.draftPr.title,
            pullRequestBody: prBody(request.artifact)
          }
        } : {})
      });
    };
    const emit = async (type: Parameters<PublishingEventSink["emit"]>[0], phase: DraftPrPublishingPhase, code?: string) => {
      await this.events?.emit(type, {
        publicationId: hashCanonicalJson({ artifactId: request.artifact.artifactId, branchName }),
        artifactId: request.artifact.artifactId,
        repositoryId: request.repository.repositoryId,
        branchName,
        commitSha: pushedCommitSha,
        pullRequestNumber: pullRequest?.number,
        phase,
        failureCode: code
      });
    };
    try {
      abort(request.abortSignal, "preflight");
      if (request.schemaVersion !== DRAFT_PR_PUBLISH_REQUEST_VERSION ||
          request.configuration.schemaVersion !== GITHUB_PUBLISHING_CONFIG_VERSION ||
          request.configuration.draft !== true ||
          !safeRef(request.configuration.baseBranch) ||
          !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(remoteName) ||
          !/^[A-Za-z0-9_.-]{1,100}$/.test(request.repository.owner) ||
          !/^[A-Za-z0-9_.-]{1,100}$/.test(request.repository.name) ||
          (request.configuration.commitAuthor !== undefined &&
            (!/^[^\r\n<>]{1,100}$/.test(request.configuration.commitAuthor.name) ||
             !/^[^\s@<>]+@[^\s@<>]+$/.test(request.configuration.commitAuthor.email))) ||
          [...(request.configuration.labels ?? []), ...(request.configuration.reviewers ?? []),
            ...(request.configuration.teamReviewers ?? [])]
            .some((value) => typeof value !== "string" || value.length === 0 ||
              value.length > 100 || /[\u0000-\u001f\u007f]/.test(value))) {
        throw new PublishFailure("PUBLISH_ARTIFACT_INVALID", "preflight");
      }
      const validation = new DeterministicDraftPrArtifactValidator().validate(request.artifact);
      if (!validation.valid) throw new PublishFailure("PUBLISH_ARTIFACT_INVALID", "preflight");
      if (request.artifact.repository.repositoryId !== request.repository.repositoryId) {
        throw new PublishFailure("PUBLISH_REPOSITORY_MISMATCH", "preflight");
      }
      if (request.artifact.repository.commitSha !== request.repository.expectedCommitSha) {
        throw new PublishFailure("PUBLISH_COMMIT_MISMATCH", "preflight");
      }
      if (request.mutation.schemaVersion !== CANONICAL_MUTATION_SET_VERSION ||
          request.mutation.mutationSetHash !== request.artifact.provenance.mutationSetHash ||
          hashCanonicalJson(request.mutation.files.map((value) => value.artifactChange)) !== request.mutation.mutationSetHash) {
        throw new PublishFailure("PUBLISH_MUTATION_HASH_MISMATCH", "preflight");
      }
      const artifactFiles = request.artifact.changes.changedFiles.map((value) => value.path);
      const mutationFiles = request.mutation.files.map((value) => value.path);
      if (JSON.stringify(artifactFiles) !== JSON.stringify(mutationFiles) ||
          request.artifact.changes.changedFiles.some((value) => value.authorityStatus !== "allowed") ||
          !request.artifact.governance.authorityCompliant) {
        throw new PublishFailure("PUBLISH_AUTHORITY_VIOLATION", "preflight");
      }
      branchName = deterministicPublishingBranchName(request.artifact, request.configuration);
      original = await this.git.inspectRepository({
        localPath: request.repository.localPath, remoteName,
        baseBranch: request.configuration.baseBranch, publishingBranch: branchName
      });
      if (!original.clean) throw new PublishFailure("PUBLISH_WORKTREE_DIRTY", "preflight");
      if (original.headSha !== request.repository.expectedCommitSha) throw new PublishFailure("PUBLISH_COMMIT_MISMATCH", "preflight");
      if (!remoteMatches(original.remoteUrl, request.repository.owner, request.repository.name)) {
        throw new PublishFailure("PUBLISH_REMOTE_MISMATCH", "preflight");
      }
      if (!original.baseBranchExists) throw new PublishFailure("PUBLISH_BASE_BRANCH_NOT_FOUND", "preflight");
      try {
        await this.git.validateMutationSet({
          localPath: request.repository.localPath,
          mutation: request.mutation
        });
      } catch (error) {
        if (error instanceof PublishFailure) throw error;
        throw new PublishFailure("PUBLISH_MUTATION_APPLY_FAILED", "preflight");
      }
      const repository = await this.github.getRepository({
        owner: request.repository.owner, repository: request.repository.name
      });
      if (!repository.permissions.metadataRead ||
          !repository.permissions.contentsWrite ||
          !repository.permissions.pullRequestsWrite) {
        throw new PublishFailure("PUBLISH_GITHUB_PERMISSION_DENIED", "preflight");
      }
      const existing = await this.github.getPullRequestByHead({
        owner: request.repository.owner, repository: request.repository.name, headBranch: branchName
      });
      if (existing !== null) {
        const matched = existing.body.includes(marker(request.artifact.artifactId));
        if (!matched) throw new PublishFailure("PUBLISH_BRANCH_CONFLICT", "preflight");
        if (existing.state !== "open" || existing.merged) {
          pullRequest = existing;
          diagnostics.push(diagnostic("PUBLISH_PR_ALREADY_EXISTS", "preflight", "info"));
          return finish("already_published");
        }
        if (!existing.draft || request.configuration.allowExistingDraftPr !== true) {
          throw new PublishFailure("PUBLISH_PR_ALREADY_EXISTS", "preflight");
        }
        pullRequest = existing;
        pushedCommitSha = original.headSha;
        return finish("already_published");
      }
      if (original.localBranchExists || original.remoteBranchExists) {
        throw new PublishFailure("PUBLISH_BRANCH_CONFLICT", "preflight");
      }
      await emit("publishing.started", "preflight");
      if ((request.mode ?? "execute") === "dry_run") return finish("validated");

      abort(request.abortSignal, "branch");
      activePhase = "branch";
      await this.git.createBranch({
        localPath: request.repository.localPath, branchName,
        sourceCommitSha: request.repository.expectedCommitSha
      });
      branchCreated = true;
      await emit("publishing.branch_created", "branch");
      abort(request.abortSignal, "mutation");
      activePhase = "mutation";
      const applied = await this.git.applyMutationSet({
        localPath: request.repository.localPath, mutation: request.mutation
      });
      if (JSON.stringify(applied.changedFiles) !== JSON.stringify(mutationFiles)) {
        throw new PublishFailure("PUBLISH_MUTATION_APPLY_FAILED", "mutation");
      }
      for (const changed of request.artifact.changes.changedFiles) {
        if (changed.changeType !== "deleted" && changed.contentAfterHash !== undefined &&
            applied.contentAfterHashes[changed.path] !== changed.contentAfterHash) {
          throw new PublishFailure("PUBLISH_MUTATION_APPLY_FAILED", "mutation");
        }
      }
      abort(request.abortSignal, "commit");
      activePhase = "commit";
      const commit = await this.git.createCommit({
        localPath: request.repository.localPath,
        message: commitMessage(request.artifact),
        author: request.configuration.commitAuthor
      });
      pushedCommitSha = commit.commitSha;
      await emit("publishing.commit_created", "commit");
      abort(request.abortSignal, "push");
      activePhase = "push";
      const push = await this.git.pushBranch({
        localPath: request.repository.localPath, remoteName, branchName
      });
      pushed = true;
      pushedCommitSha = push.pushedCommitSha;
      await emit("publishing.push_completed", "push");
      abort(request.abortSignal, "pull_request");
      activePhase = "pull_request";
      pullRequest = await this.github.createDraftPullRequest({
        owner: request.repository.owner, repository: request.repository.name,
        title: request.artifact.draftPr.title,
        body: prBody(request.artifact, pushedCommitSha),
        baseBranch: request.configuration.baseBranch,
        headBranch: branchName,
        draft: true
      });
      if (!pullRequest.draft) throw new PublishFailure("PUBLISH_PR_CREATION_FAILED", "pull_request");
      await emit("publishing.draft_pr_created", "pull_request");
      abort(request.abortSignal, "metadata");
      activePhase = "metadata";
      if ((request.configuration.labels ?? []).length > 0) {
        try {
          await this.github.addLabels({
            owner: request.repository.owner, repository: request.repository.name,
            pullRequestNumber: pullRequest.number, labels: [...new Set(request.configuration.labels)].sort()
          });
        } catch { diagnostics.push(diagnostic("PUBLISH_LABEL_FAILED", "metadata", "warning", true)); }
      }
      if ((request.configuration.reviewers ?? []).length > 0 ||
          (request.configuration.teamReviewers ?? []).length > 0) {
        try {
          await this.github.requestReviewers({
            owner: request.repository.owner, repository: request.repository.name,
            pullRequestNumber: pullRequest.number,
            reviewers: [...new Set(request.configuration.reviewers ?? [])].sort(),
            teamReviewers: [...new Set(request.configuration.teamReviewers ?? [])].sort()
          });
        } catch { diagnostics.push(diagnostic("PUBLISH_REVIEWER_FAILED", "metadata", "warning", true)); }
      }
      cleanup.attempted = true;
      await this.git.restoreOriginalState({
        localPath: request.repository.localPath, originalBranch: original.currentBranch,
        originalCommitSha: original.headSha, mutation: request.mutation
      });
      cleanup.completed = true;
      await emit("publishing.completed", "metadata");
      return finish("published");
    } catch (cause) {
      const externalCode = typeof cause === "object" && cause !== null && "code" in cause &&
        typeof (cause as { code?: unknown }).code === "string"
        ? (cause as { code: string; retryable?: boolean }).code
        : undefined;
      const phaseCode: Record<DraftPrPublishingPhase, DraftPrPublishingFailureCode> = {
        preflight: "PUBLISH_ARTIFACT_INVALID",
        branch: "PUBLISH_BRANCH_CONFLICT",
        mutation: "PUBLISH_MUTATION_APPLY_FAILED",
        commit: "PUBLISH_COMMIT_FAILED",
        push: "PUBLISH_PUSH_FAILED",
        pull_request: "PUBLISH_PR_CREATION_FAILED",
        metadata: "PUBLISH_PR_CREATION_FAILED",
        cleanup: "PUBLISH_CLEANUP_FAILED"
      };
      const stableExternal = externalCode?.startsWith("PUBLISH_")
        ? externalCode as DraftPrPublishingFailureCode
        : undefined;
      const failure = cause instanceof PublishFailure ? cause :
        new PublishFailure(
          stableExternal ?? phaseCode[activePhase],
          activePhase,
          (cause as { retryable?: boolean } | null)?.retryable === true ||
            activePhase === "push" || activePhase === "pull_request"
        );
      diagnostics.push(diagnostic(failure.code, failure.phase, "error", failure.retryable));
      if (original !== null && branchCreated) {
        cleanup.attempted = true;
        try {
          await this.git.restoreOriginalState({
            localPath: request.repository.localPath, originalBranch: original.currentBranch,
            originalCommitSha: original.headSha, mutation: request.mutation
          });
          if (!pushed) await this.git.deleteLocalBranch({
            localPath: request.repository.localPath, branchName
          });
          if (pushed && pullRequest === undefined && request.configuration.deleteRemoteBranchOnFailure &&
              this.git.deleteRemoteBranch !== undefined) {
            await this.git.deleteRemoteBranch({
              localPath: request.repository.localPath, remoteName, branchName
            });
            pushed = false;
          }
          cleanup.completed = true;
        } catch {
          cleanup.diagnosticCodes.push("PUBLISH_CLEANUP_FAILED");
          diagnostics.push(diagnostic("PUBLISH_CLEANUP_FAILED", "cleanup"));
        }
      }
      cleanup.retainedRemoteBranch = pushed && pullRequest === undefined;
      await emit(failure.phase === "preflight" ? "publishing.rejected" : "publishing.failed", failure.phase, failure.code);
      return finish(failure.code === "PUBLISH_ABORTED" ? "aborted" :
        failure.phase === "preflight" ? "rejected" : "failed");
    }
  }
}

const exec = promisify(execFile);

async function git(localPath: string, args: string[]): Promise<string> {
  const result = await exec("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgSign=false", ...args], {
    cwd: localPath,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" }
  });
  return result.stdout.trim();
}

async function safeTarget(root: string, relativePath: string): Promise<string> {
  const canonical = canonicalizeRepositoryRelativePath(relativePath);
  const target = path.join(root, ...canonical.split("/"));
  let ancestor = path.dirname(target);
  let parent: string | null = null;
  while (ancestor === root || ancestor.startsWith(`${root}${path.sep}`)) {
    try {
      parent = await realpath(ancestor);
      break;
    } catch {
      if (ancestor === root) break;
      ancestor = path.dirname(ancestor);
    }
  }
  if (parent === null) throw new PublishFailure("PUBLISH_AUTHORITY_VIOLATION", "mutation");
  if (parent !== root && !parent.startsWith(`${root}${path.sep}`)) {
    throw new PublishFailure("PUBLISH_AUTHORITY_VIOLATION", "mutation");
  }
  try {
    const stat = await lstat(target);
    if (stat.isSymbolicLink()) throw new PublishFailure("PUBLISH_AUTHORITY_VIOLATION", "mutation");
  } catch (error) {
    if (error instanceof PublishFailure) throw error;
  }
  return target;
}

export class NodeLocalGitPublishingClient implements LocalGitPublishingClient {
  async inspectRepository(input: {
    localPath: string; remoteName: string; baseBranch: string; publishingBranch: string;
  }): Promise<GitRepositoryState> {
    let rootPath: string;
    let top: string;
    try {
      rootPath = await realpath(input.localPath);
      top = await git(rootPath, ["rev-parse", "--show-toplevel"]);
    } catch {
      throw new PublishFailure("PUBLISH_REPOSITORY_MISMATCH", "preflight");
    }
    if (await realpath(top) !== rootPath) {
      throw new PublishFailure("PUBLISH_REPOSITORY_MISMATCH", "preflight");
    }
    let headSha: string;
    try {
      headSha = await git(rootPath, ["rev-parse", "HEAD"]);
    } catch {
      throw new PublishFailure("PUBLISH_COMMIT_MISMATCH", "preflight");
    }
    let currentBranch: string | null = null;
    try { currentBranch = await git(rootPath, ["symbolic-ref", "--short", "HEAD"]); } catch {}
    let remoteUrl: string;
    try {
      remoteUrl = await git(rootPath, ["remote", "get-url", input.remoteName]);
    } catch {
      throw new PublishFailure("PUBLISH_REMOTE_MISMATCH", "preflight");
    }
    const exists = async (ref: string) => {
      try { await git(rootPath, ["show-ref", "--verify", "--quiet", ref]); return true; } catch { return false; }
    };
    return {
      rootPath, headSha, currentBranch,
      clean: (await git(rootPath, ["status", "--porcelain=v1", "--untracked-files=all"])) === "",
      remoteUrl,
      baseBranchExists: await exists(`refs/remotes/${input.remoteName}/${input.baseBranch}`) ||
        await exists(`refs/heads/${input.baseBranch}`),
      localBranchExists: await exists(`refs/heads/${input.publishingBranch}`),
      remoteBranchExists: await exists(`refs/remotes/${input.remoteName}/${input.publishingBranch}`)
    };
  }

  async validateMutationSet(input: { localPath: string; mutation: CanonicalMutationSet }): Promise<void> {
    const root = await realpath(input.localPath);
    for (const file of input.mutation.files) {
      const target = await safeTarget(root, file.path);
      let before: Buffer | null = null;
      try { before = await readFile(target); } catch {}
      if (file.operation === "added" && before !== null) throw new Error("add exists");
      if (file.operation !== "added" && before === null) throw new Error("source missing");
      if (file.artifactChange.contentBeforeHash && before &&
          sha256(before) !== file.artifactChange.contentBeforeHash) throw new Error("before hash");
      if (file.operation !== "deleted") {
        if (typeof file.content !== "string") throw new Error("content missing");
        if (file.artifactChange.contentAfterHash &&
            sha256(file.content) !== file.artifactChange.contentAfterHash) throw new Error("after hash");
      }
    }
  }

  async createBranch(input: { localPath: string; branchName: string; sourceCommitSha: string }): Promise<void> {
    await git(input.localPath, ["switch", "--create", input.branchName, input.sourceCommitSha]);
  }

  async applyMutationSet(input: { localPath: string; mutation: CanonicalMutationSet }): Promise<AppliedMutationSummary> {
    await this.validateMutationSet(input);
    const root = await realpath(input.localPath);
    const hashes: Record<string, string> = {};
    for (const file of input.mutation.files) {
      const target = await safeTarget(root, file.path);
      if (file.operation === "deleted") await unlink(target);
      else {
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, file.content!, "utf8");
        hashes[file.path] = sha256(file.content!);
      }
    }
    await git(root, ["add", "--", ...input.mutation.files.map((value) => value.path)]);
    const changed = (await git(root, ["diff", "--cached", "--name-only", "--diff-filter=ACDMR"]))
      .split("\n").filter(Boolean).sort();
    return { changedFiles: changed, contentAfterHashes: hashes };
  }

  async createCommit(input: {
    localPath: string; message: string; author?: { name: string; email: string };
  }): Promise<GitCommitResult> {
    const args = ["commit", "--no-gpg-sign", "--no-verify", "-m", input.message];
    if (input.author) args.push(`--author=${input.author.name} <${input.author.email}>`);
    await git(input.localPath, args);
    return { commitSha: await git(input.localPath, ["rev-parse", "HEAD"]) };
  }

  async pushBranch(input: { localPath: string; remoteName: string; branchName: string }): Promise<GitPushResult> {
    await git(input.localPath, ["push", "--porcelain", input.remoteName, `HEAD:refs/heads/${input.branchName}`]);
    return { pushedCommitSha: await git(input.localPath, ["rev-parse", "HEAD"]) };
  }

  async restoreOriginalState(input: {
    localPath: string; originalBranch: string | null; originalCommitSha: string; mutation: CanonicalMutationSet;
  }): Promise<void> {
    if (input.originalBranch) await git(input.localPath, ["switch", input.originalBranch]);
    else await git(input.localPath, ["switch", "--detach", input.originalCommitSha]);
    await git(input.localPath, ["reset", "--hard", input.originalCommitSha]);
    for (const file of input.mutation.files.filter((value) => value.operation === "added")) {
      try { await unlink(path.join(input.localPath, ...file.path.split("/"))); } catch {}
    }
  }

  async deleteLocalBranch(input: { localPath: string; branchName: string }): Promise<void> {
    await git(input.localPath, ["update-ref", "-d", `refs/heads/${input.branchName}`]);
  }

  async deleteRemoteBranch(input: { localPath: string; remoteName: string; branchName: string }): Promise<void> {
    await git(input.localPath, ["push", input.remoteName, `:refs/heads/${input.branchName}`]);
  }
}
