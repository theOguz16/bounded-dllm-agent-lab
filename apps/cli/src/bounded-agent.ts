import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  GitHubDraftPrPublishingAdapter,
  NodeLocalGitPublishingClient,
  type GitHubPublishingClient
} from "../../../packages/integrations/src/index.js";
import {
  DefaultBoundedOperatorWorkflow,
  type OperatorPublicationAdapter,
  type OperatorWorkflowRequest
} from "../../../packages/operator-workflow/src/index.js";
import {
  canonicalizeJson,
  DeterministicDraftPrArtifactValidator,
  type DraftPrArtifactPackage
} from "../../../packages/product-runtime/src/canonical-runtime.js";
import { FixtureOperatorExecutionAdapter } from "./operator-fixture-executor.js";
import { GitHubRestPublishingClient } from "./github-rest-publishing-client.js";
import { ProductionOperatorExecutionAdapter } from "./operator-production-executor.js";
import { RunpodOperatorExecutionAdapter } from "./operator-runpod-executor.js";

export const OPERATOR_EXIT_CODES = Object.freeze({
  success: 0,
  invalidInput: 2,
  preflightRejected: 3,
  executionFailed: 4,
  verificationBlocked: 5,
  artifactInvalid: 6,
  publicationFailed: 7,
  aborted: 8,
  internalFailure: 9
});

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function requiredArgument(name: string): string {
  const value = argument(name);
  if (!value) throw Object.assign(new Error(`Missing ${name}.`), { exitCode: OPERATOR_EXIT_CODES.invalidInput });
  return value;
}

const offlineGitHub: GitHubPublishingClient = {
  async getRepository() {
    return { permissions: { metadataRead: true, contentsWrite: true, pullRequestsWrite: true } };
  },
  async getPullRequestByHead() { return null; },
  async createDraftPullRequest() { throw new Error("dry-run mutation forbidden"); },
  async updatePullRequest() { throw new Error("dry-run mutation forbidden"); },
  async addLabels() { throw new Error("dry-run mutation forbidden"); },
  async requestReviewers() { throw new Error("dry-run mutation forbidden"); }
};

class CliGitHubPublicationAdapter implements OperatorPublicationAdapter {
  async publish(input: Parameters<OperatorPublicationAdapter["publish"]>[0]) {
    const token = process.env.GITHUB_TOKEN;
    if (input.mode === "execute" && !token) {
      throw Object.assign(new Error("GITHUB_TOKEN is required for execute."), {
        code: "PUBLISH_GITHUB_PERMISSION_DENIED"
      });
    }
    const client = token ? new GitHubRestPublishingClient(token) : offlineGitHub;
    return new GitHubDraftPrPublishingAdapter(
      new NodeLocalGitPublishingClient(),
      client
    ).publish({
      schemaVersion: "bounded.draft-pr-publish-request/v1",
      artifact: input.artifact,
      repository: {
        localPath: input.repositoryLocalPath,
        repositoryId: input.sourceRepository.repositoryId,
        expectedCommitSha: input.sourceRepository.commitSha,
        owner: input.repository.owner,
        name: input.repository.name,
        remoteName: input.repository.remoteName ?? "origin"
      },
      mutation: input.mutation,
      configuration: {
        schemaVersion: "bounded.github-publishing-config/v1",
        baseBranch: String(input.configuration.baseBranch ?? ""),
        branchPrefix: typeof input.configuration.branchPrefix === "string"
          ? input.configuration.branchPrefix
          : "bounded-agent",
        draft: true,
        allowExistingBranch: true,
        allowExistingDraftPr: true,
        deleteRemoteBranchOnFailure: input.configuration.deleteRemoteBranchOnFailure === true
      },
      mode: input.mode,
      abortSignal: input.abortSignal
    });
  }
}

function workflow(): DefaultBoundedOperatorWorkflow {
  return new DefaultBoundedOperatorWorkflow({
    executionAdapters: {
      fixture: new FixtureOperatorExecutionAdapter(),
      "production-coding-executor": new ProductionOperatorExecutionAdapter(),
      "runpod-coding-executor": new RunpodOperatorExecutionAdapter()
    },
    publicationAdapters: { "github-draft-pr": new CliGitHubPublicationAdapter() }
  });
}

async function loadRequest(configPath: string, repositoryPath: string, outputDirectory: string): Promise<OperatorWorkflowRequest> {
  const raw = JSON.parse(await readFile(path.resolve(configPath), "utf8")) as Record<string, any>;
  return {
    ...raw,
    repository: {
      ...raw.repository,
      localPath: path.resolve(repositoryPath)
    },
    outputDirectory: path.resolve(outputDirectory)
  } as OperatorWorkflowRequest;
}

function inspectText(result: any): string {
  return [
    "Repository",
    `  Snapshot: ${result.repository.commitSha?.slice(0, 12) || "unavailable"}`,
    `  Worktree: ${result.repository.clean ? "clean" : "not clean"}`,
    "",
    "Workspace",
    `  Files: ${result.workspacePreview?.selectedFiles.length ?? 0}`,
    `  Symbols: ${result.workspacePreview?.selectedSymbols.length ?? 0}`,
    `  Tests: ${result.workspacePreview?.selectedTests.length ?? 0}`,
    `  Compression: ${result.workspacePreview?.compressionRatio ?? "unavailable"}`,
    "",
    "Status",
    `  ${result.status}`
  ].join("\n");
}

function executeText(result: any): string {
  return [
    "Execution",
    `  Outcome: ${result.status}`,
    "",
    "Artifact",
    `  ID: ${result.artifactId ?? "unavailable"}`,
    "",
    "Next action",
    `  ${result.nextAction}`
  ].join("\n");
}

function publicationText(result: any): string {
  return [
    "Publication",
    `  Status: ${result.status}`,
    `  Artifact: ${result.artifactId ?? "unavailable"}`,
    `  Branch: ${result.publication?.branch?.name ?? "unavailable"}`
  ].join("\n");
}

function output(value: unknown, human: string): void {
  if (process.argv.includes("--json")) process.stdout.write(`${canonicalizeJson(value)}\n`);
  else process.stdout.write(`${human}\n`);
}

function resultExit(result: any, command: string): number {
  if (result.diagnostics?.some((entry: any) => entry.code === "OPERATOR_CONFIG_INVALID")) {
    return OPERATOR_EXIT_CODES.invalidInput;
  }
  if (["ready", "completed", "needs_human_review", "validated", "published", "already_published"].includes(result.status)) {
    return OPERATOR_EXIT_CODES.success;
  }
  if (result.status === "aborted") return OPERATOR_EXIT_CODES.aborted;
  if (command === "inspect") return OPERATOR_EXIT_CODES.preflightRejected;
  if (command === "run") {
    return result.diagnostics?.some((entry: any) => entry.code === "OPERATOR_VERIFICATION_BLOCKED")
      ? OPERATOR_EXIT_CODES.verificationBlocked
      : OPERATOR_EXIT_CODES.executionFailed;
  }
  if (command === "artifact") return OPERATOR_EXIT_CODES.artifactInvalid;
  return OPERATOR_EXIT_CODES.publicationFailed;
}

async function atomicJson(target: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${canonicalizeJson(value)}\n`, { encoding: "utf8", flag: "wx" });
  await rename(temporary, target);
}

const controller = new AbortController();
let signalCount = 0;
const onSignal = () => {
  signalCount += 1;
  if (signalCount === 1) controller.abort();
  else process.exit(130);
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

async function main(): Promise<number> {
  const command = process.argv[2];
  const service = workflow();
  if (command === "inspect") {
    const repository = requiredArgument("--repository");
    const request = await loadRequest(
      requiredArgument("--config"),
      repository,
      argument("--output") ?? ".bounded-operator-inspect"
    );
    const result = await service.inspect(request);
    output(result, inspectText(result));
    return resultExit(result, "inspect");
  }
  if (command === "run") {
    const request = await loadRequest(
      requiredArgument("--config"),
      requiredArgument("--repository"),
      requiredArgument("--output")
    );
    if (["production-coding-executor", "runpod-coding-executor"].includes(
      request.executor?.adapterId ?? ""
    )) {
      process.stderr.write(
        "Production provider execution shares the selected bounded workspace file contents " +
        "with the configured model provider.\n"
      );
    }
    const result = await service.execute(request, controller.signal, {
      executeProvider: process.argv.includes("--execute-provider")
    });
    output(result, executeText(result));
    return resultExit(result, "run");
  }
  if (command === "artifact" && process.argv[3] === "validate") {
    const artifact = JSON.parse(await readFile(path.resolve(requiredArgument("--artifact")), "utf8")) as DraftPrArtifactPackage;
    const validation = new DeterministicDraftPrArtifactValidator().validate(artifact);
    const result = {
      schemaVersion: "bounded.operator-artifact-validation-result/v1",
      status: validation.valid ? "valid" : "invalid",
      artifactId: artifact.artifactId,
      contentHash: artifact.provenance?.artifactContentHash,
      authorityCompliant: artifact.governance?.authorityCompliant === true,
      verifierStatus: artifact.verification?.finalStatus,
      governanceOutcome: artifact.governance?.outcome,
      budgetExceeded: artifact.executionBudget?.exceeded === true,
      diagnosticCodes: [...validation.diagnosticCodes].sort()
    };
    output(result, [
      "Artifact",
      `  ID: ${result.artifactId}`,
      `  Status: ${result.status}`,
      `  Authority: ${result.authorityCompliant ? "pass" : "fail"}`,
      `  Verifier: ${result.verifierStatus}`
    ].join("\n"));
    return validation.valid ? OPERATOR_EXIT_CODES.success : OPERATOR_EXIT_CODES.artifactInvalid;
  }
  if (command === "publish") {
    const execute = process.argv.includes("--execute");
    const runDirectory = path.resolve(requiredArgument("--run-directory"));
    const result = await service.publish({
      runDirectory,
      repositoryLocalPath: path.resolve(requiredArgument("--repository")),
      repository: {
        owner: requiredArgument("--owner"),
        name: requiredArgument("--repo"),
        remoteName: argument("--remote") ?? "origin"
      },
      configuration: {
        baseBranch: requiredArgument("--base"),
        branchPrefix: argument("--branch-prefix") ?? "bounded-agent"
      },
      adapterId: argument("--adapter") ?? "github-draft-pr",
      execute,
      confirmArtifactId: argument("--confirm-artifact"),
      confirmHumanReview: process.argv.includes("--confirm-human-review"),
      abortSignal: controller.signal
    });
    if (result.publication) {
      await atomicJson(
        path.resolve(argument("--output") ?? path.join(runDirectory, "draft-pr-publishing-result.json")),
        result
      );
    }
    output(result, publicationText(result));
    return resultExit(result, "publish");
  }
  throw Object.assign(new Error("Unknown bounded-agent command."), {
    exitCode: OPERATOR_EXIT_CODES.invalidInput
  });
}

try {
  process.exitCode = await main();
} catch (error) {
  const exitCode = typeof error === "object" && error !== null && "exitCode" in error
    ? Number((error as { exitCode: unknown }).exitCode)
    : OPERATOR_EXIT_CODES.internalFailure;
  process.stderr.write(`${error instanceof Error ? error.message : "Internal operator failure."}\n`);
  process.exitCode = exitCode;
} finally {
  process.off("SIGINT", onSignal);
  process.off("SIGTERM", onSignal);
}
