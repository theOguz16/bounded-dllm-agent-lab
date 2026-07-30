import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  GitHubDraftPrPublishingAdapter,
  NodeLocalGitPublishingClient,
  type CanonicalMutationSet,
  type GitHubPublishingClient
} from "../../../packages/integrations/src/index.js";
import type { DraftPrArtifactPackage } from "../../../packages/product-runtime/src/draft-pr-artifact.js";
import { GitHubRestPublishingClient } from "./github-rest-publishing-client.js";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const dryRunClient: GitHubPublishingClient = {
  async getRepository() {
    return { permissions: { metadataRead: true, contentsWrite: true, pullRequestsWrite: true } };
  },
  async getPullRequestByHead() { return null; },
  async createDraftPullRequest() { throw new Error("dry-run mutation forbidden"); },
  async updatePullRequest() { throw new Error("dry-run mutation forbidden"); },
  async addLabels() { throw new Error("dry-run mutation forbidden"); },
  async requestReviewers() { throw new Error("dry-run mutation forbidden"); }
};

const execute = process.argv.includes("--execute");
if (execute && process.argv.includes("--dry-run")) throw new Error("--execute and --dry-run are mutually exclusive.");
const artifactPath = argument("--artifact");
const mutationPath = argument("--mutation");
const repositoryPath = argument("--repository");
const owner = argument("--owner");
const repository = argument("--repo");
const baseBranch = argument("--base");
if (!artifactPath || !mutationPath || !repositoryPath || !owner || !repository || !baseBranch) {
  throw new Error("Required publishing arguments are missing.");
}
const token = process.env.GITHUB_TOKEN;
if (execute && !token) throw new Error("GITHUB_TOKEN is required for --execute.");
const artifact = JSON.parse(await readFile(path.resolve(artifactPath), "utf8")) as DraftPrArtifactPackage;
const mutation = JSON.parse(await readFile(path.resolve(mutationPath), "utf8")) as CanonicalMutationSet;
const adapter = new GitHubDraftPrPublishingAdapter(
  new NodeLocalGitPublishingClient(),
  token ? new GitHubRestPublishingClient(token) : dryRunClient
);
const result = await adapter.publish({
  schemaVersion: "bounded.draft-pr-publish-request/v1",
  artifact,
  repository: {
    localPath: path.resolve(repositoryPath),
    repositoryId: artifact.repository.repositoryId,
    expectedCommitSha: artifact.repository.commitSha,
    owner,
    name: repository,
    remoteName: argument("--remote") ?? "origin"
  },
  mutation,
  configuration: {
    schemaVersion: "bounded.github-publishing-config/v1",
    baseBranch,
    branchPrefix: argument("--branch-prefix") ?? "bounded-agent",
    draft: true,
    allowExistingBranch: true,
    allowExistingDraftPr: true
  },
  mode: execute ? "execute" : "dry_run"
});
const output = path.resolve(argument("--output") ?? "artifacts/github-publishing/draft-pr-publishing-result.json");
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({ status: result.status, branch: result.branch.name, output }, null, 2));
if (!["validated", "published", "already_published"].includes(result.status)) process.exitCode = 1;
