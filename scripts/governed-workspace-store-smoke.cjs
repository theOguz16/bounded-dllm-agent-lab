#!/usr/bin/env node
const assert = require("node:assert/strict");

async function main() {
  const { InMemoryWorkspaceStore, WorkspaceStoreError, canRoleProposeMutation } =
    await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const store = new InMemoryWorkspaceStore();
  const state = {
    schemaVersion: "bounded.workspace/v1", workspaceId: "workspace.unit", runId: "run.unit", taskId: "task.unit",
    repository: { repositoryId: "repo", commitSha: "sha" },
    taskContract: { taskId: "task.unit", objectiveHash: "sha256:test", allowedChangeFiles: ["src/a.ts"], forbiddenFiles: ["secret.ts"] },
    roleViews: [], evidence: [], mutations: [], observations: [], verificationResults: [], remaskRequests: [], governanceDecisions: [],
    status: "created", revision: 99, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z"
  };
  const created = await store.create(state);
  assert.equal(created.revision, 0);
  await assert.rejects(store.load("workspace.missing"), (error) => error instanceof WorkspaceStoreError && error.code === "WORKSPACE_NOT_FOUND");
  await assert.rejects(store.update("workspace.missing", 0, { type: "status.changed", status: "running" }), (error) => error instanceof WorkspaceStoreError && error.code === "WORKSPACE_NOT_FOUND");
  state.repository.repositoryId = "mutated-outside";
  assert.equal((await store.load("workspace.unit")).repository.repositoryId, "repo");
  await assert.rejects(store.create(state), (error) => error instanceof WorkspaceStoreError && error.code === "WORKSPACE_ALREADY_EXISTS");
  const running = await store.update("workspace.unit", 0, { type: "status.changed", status: "running" });
  assert.equal(running.revision, 1);
  await assert.rejects(store.update("workspace.unit", 0, { type: "status.changed", status: "blocked" }), (error) => error.code === "WORKSPACE_REVISION_CONFLICT");
  await assert.rejects(store.update("workspace.unit", 1, { type: "status.changed", status: "completed" }), (error) => error.code === "INVALID_WORKSPACE_STATUS_TRANSITION");
  const loaded = await store.load("workspace.unit");
  loaded.repository.repositoryId = "mutated-return";
  assert.equal((await store.load("workspace.unit")).repository.repositoryId, "repo");
  const terminalState = await store.create({ ...state, workspaceId: "workspace.terminal", repository: { repositoryId: "repo", commitSha: "sha" } });
  const terminalRunning = await store.update(terminalState.workspaceId, terminalState.revision, { type: "status.changed", status: "running" });
  const terminalVerified = await store.update(terminalState.workspaceId, terminalRunning.revision, { type: "status.changed", status: "verified" });
  const terminalCompleted = await store.update(terminalState.workspaceId, terminalVerified.revision, { type: "status.changed", status: "completed" });
  await assert.rejects(store.update(terminalState.workspaceId, terminalCompleted.revision, { type: "status.changed", status: "running" }), (error) => error.code === "INVALID_WORKSPACE_STATUS_TRANSITION");
  await assert.rejects(store.update(terminalState.workspaceId, terminalCompleted.revision, { type: "evidence.added", evidence: { id: "late", kind: "late", value: true, createdAt: state.createdAt } }), (error) => error.code === "INVALID_WORKSPACE_STATUS_TRANSITION");
  const terminatedState = await store.create({ ...state, workspaceId: "workspace.terminated", repository: { repositoryId: "repo", commitSha: "sha" } });
  const terminatedRunning = await store.update(terminatedState.workspaceId, terminatedState.revision, { type: "status.changed", status: "running" });
  const terminated = await store.update(terminatedState.workspaceId, terminatedRunning.revision, { type: "status.changed", status: "terminated" });
  await assert.rejects(store.update(terminated.workspaceId, terminated.revision, { type: "evidence.added", evidence: { id: "late", kind: "late", value: true, createdAt: state.createdAt } }), (error) => error.code === "INVALID_WORKSPACE_STATUS_TRANSITION");
  await assert.rejects(store.create({ ...state, workspaceId: "workspace.non-json", evidence: [{ id: "bad", kind: "bad", value: undefined, createdAt: state.createdAt }] }), TypeError);
  await assert.rejects(store.update("workspace.unit", running.revision, { type: "evidence.added", evidence: { id: "bad", kind: "bad", value: () => true, createdAt: state.createdAt } }), TypeError);
  assert.equal((await store.load("workspace.unit")).revision, running.revision);
  const view = { roleId: "coder", agentId: "agent", readablePaths: ["src/a.ts", "docs/a.md"], allowedChangePaths: ["src/a.ts"], forbiddenPaths: ["secret.ts", "src/a.ts"], visibleEvidenceIds: [], writableRegions: [], lockedRegions: [] };
  assert.equal(canRoleProposeMutation({ ...view, forbiddenPaths: ["secret.ts"] }, "docs/a.md"), false);
  assert.equal(canRoleProposeMutation(view, "src/a.ts"), false);
  assert.equal(canRoleProposeMutation({ ...view, forbiddenPaths: [] }, "src/./a.ts"), false);
  console.log(JSON.stringify({ ok: true, checks: ["create/load/not-found", "revision-conflict", "json-only", "isolation", "transitions/terminal", "normalized-role-authority"] }));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
