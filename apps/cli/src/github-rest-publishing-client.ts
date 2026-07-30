import type {
  GitHubPublishingClient,
  GitHubPullRequest
} from "../../../packages/integrations/src/index.js";

export class GitHubRestPublishingClient implements GitHubPublishingClient {
  constructor(private readonly token: string) {}

  private async request(method: string, endpoint: string, body?: unknown): Promise<any> {
    const response = await fetch(`https://api.github.com${endpoint}`, {
      method,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${this.token}`,
        "content-type": "application/json",
        "user-agent": "bounded-dllm-agent-lab"
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    if (!response.ok) {
      const code = response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0"
        ? "PUBLISH_GITHUB_RATE_LIMITED"
        : response.status === 401 || response.status === 403
          ? "PUBLISH_GITHUB_PERMISSION_DENIED"
          : "PUBLISH_PR_CREATION_FAILED";
      throw Object.assign(new Error(code), {
        code,
        retryable: response.status >= 500 || code === "PUBLISH_GITHUB_RATE_LIMITED"
      });
    }
    return response.status === 204 ? {} : response.json();
  }

  async getRepository(input: { owner: string; repository: string }) {
    const value = await this.request("GET", `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}`);
    return {
      permissions: {
        metadataRead: true,
        contentsWrite: value.permissions?.push === true,
        pullRequestsWrite: value.permissions?.push === true
      }
    };
  }

  async getPullRequestByHead(input: { owner: string; repository: string; headBranch: string }) {
    const rows = await this.request(
      "GET",
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}/pulls?state=all&head=${encodeURIComponent(`${input.owner}:${input.headBranch}`)}`
    );
    return rows.length === 0 ? null : this.pull(rows[0]);
  }

  async createDraftPullRequest(input: {
    owner: string; repository: string; title: string; body: string;
    baseBranch: string; headBranch: string; draft: true;
  }) {
    return this.pull(await this.request(
      "POST",
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}/pulls`,
      { title: input.title, body: input.body, base: input.baseBranch, head: input.headBranch, draft: true }
    ));
  }

  async updatePullRequest(input: {
    owner: string; repository: string; pullRequestNumber: number; title: string; body: string;
  }) {
    return this.pull(await this.request(
      "PATCH",
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}/pulls/${input.pullRequestNumber}`,
      { title: input.title, body: input.body }
    ));
  }

  async addLabels(input: {
    owner: string; repository: string; pullRequestNumber: number; labels: string[];
  }) {
    await this.request(
      "POST",
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}/issues/${input.pullRequestNumber}/labels`,
      { labels: input.labels }
    );
  }

  async requestReviewers(input: {
    owner: string; repository: string; pullRequestNumber: number;
    reviewers: string[]; teamReviewers: string[];
  }) {
    await this.request(
      "POST",
      `/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repository)}/pulls/${input.pullRequestNumber}/requested_reviewers`,
      { reviewers: input.reviewers, team_reviewers: input.teamReviewers }
    );
  }

  private pull(value: any): GitHubPullRequest {
    return {
      number: value.number,
      url: value.html_url,
      draft: value.draft === true,
      state: value.state,
      merged: value.merged_at != null,
      headBranch: value.head.ref,
      baseBranch: value.base.ref,
      body: value.body ?? ""
    };
  }
}
