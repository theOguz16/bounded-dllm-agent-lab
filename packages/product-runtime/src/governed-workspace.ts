import type { DeterministicVerifierV2Result } from "./deterministic-verifier-v2.js";
import type { BudgetSnapshot } from "./execution-budget.js";
import type { ELiteWorkspaceManifest } from "./e-lite-workspace-builder.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";
import type { ShadowObservation } from "./shadow-observer-contract.js";
import type { WorkspaceMutation } from "./workspace-mutation.js";

export const GOVERNED_WORKSPACE_SCHEMA_VERSION = "bounded.workspace/v1" as const;

export type BoundedTaskContract = Readonly<{
  taskId: string;
  objectiveHash: string;
  allowedChangeFiles: readonly string[];
  forbiddenFiles: readonly string[];
}>;

export type TaskGraph = Readonly<{ id: string; summary: string }>;

export type EvidenceRecord = Readonly<{ id: string; kind: string; value: unknown; createdAt: string }>;
export type MutationRecord = Readonly<{ id: string; mutation: WorkspaceMutation; createdAt: string }>;
export type ObservationRecord = Readonly<{ id: string; observation: ShadowObservation; createdAt: string }>;
export type VerificationRecord = Readonly<{ id: string; verification: DeterministicVerifierV2Result; createdAt: string }>;
export type RemaskRecord = Readonly<{ id: string; remask: unknown; createdAt: string }>;
export type GovernanceDecisionRecord = Readonly<{
  id: string;
  decision: string;
  route: string;
  reason: string;
  createdAt: string;
}>;

export interface RoleWorkspaceView {
  roleId: string;
  agentId: string;
  readablePaths: string[];
  allowedChangePaths: string[];
  forbiddenPaths: string[];
  visibleEvidenceIds: string[];
  writableRegions: string[];
  lockedRegions: string[];
}

export interface GovernedWorkspaceState {
  schemaVersion: typeof GOVERNED_WORKSPACE_SCHEMA_VERSION;
  workspaceId: string;
  runId: string;
  taskId: string;
  repository: { repositoryId: string; commitSha: string; rootPath?: string };
  taskContract: BoundedTaskContract;
  taskGraph?: TaskGraph;
  roleViews: RoleWorkspaceView[];
  evidence: EvidenceRecord[];
  mutations: MutationRecord[];
  observations: ObservationRecord[];
  verificationResults: VerificationRecord[];
  remaskRequests: RemaskRecord[];
  governanceDecisions: GovernanceDecisionRecord[];
  executionBudget?: BudgetSnapshot;
  workspaceManifest?: ELiteWorkspaceManifest;
  status: "created" | "running" | "blocked" | "needs_rework" | "needs_human_review" | "verified" | "terminated" | "completed";
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export type WorkspaceChange =
  | { type: "evidence.added"; evidence: EvidenceRecord }
  | { type: "mutation.proposed"; mutation: MutationRecord }
  | { type: "observation.recorded"; observation: ObservationRecord }
  | { type: "verification.recorded"; verification: VerificationRecord }
  | { type: "remask.requested"; remask: RemaskRecord }
  | { type: "governance.decided"; decision: GovernanceDecisionRecord }
  | { type: "budget.updated"; executionBudget: BudgetSnapshot }
  | { type: "workspace.expanded"; workspaceManifest: ELiteWorkspaceManifest }
  | { type: "status.changed"; status: GovernedWorkspaceState["status"] };

export interface WorkspaceStore {
  create(state: GovernedWorkspaceState): Promise<GovernedWorkspaceState>;
  load(workspaceId: string): Promise<GovernedWorkspaceState>;
  update(workspaceId: string, expectedRevision: number, change: WorkspaceChange): Promise<GovernedWorkspaceState>;
}

export class WorkspaceStoreError extends Error {
  constructor(public readonly code: "WORKSPACE_REVISION_CONFLICT" | "INVALID_WORKSPACE_STATUS_TRANSITION" | "WORKSPACE_ALREADY_EXISTS" | "WORKSPACE_NOT_FOUND", message: string) {
    super(message);
    this.name = "WorkspaceStoreError";
  }
}

const transitions: Readonly<Record<GovernedWorkspaceState["status"], readonly GovernedWorkspaceState["status"][]>> = {
  created: ["running", "terminated"],
  running: ["verified", "blocked", "needs_rework", "needs_human_review", "terminated"],
  needs_rework: ["running", "blocked", "needs_human_review", "terminated"],
  verified: ["completed", "needs_human_review", "terminated"],
  blocked: ["needs_human_review", "terminated"],
  needs_human_review: ["running", "completed", "terminated"],
  completed: [],
  terminated: []
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function assertJsonSerializable(value: unknown, path = "$", ancestors = new Set<object>()): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value !== "object") throw new TypeError(`Workspace data at ${path} must be JSON-serializable.`);
  if (ancestors.has(value)) throw new TypeError(`Workspace data at ${path} must not contain circular references.`);

  const prototype = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`Workspace data at ${path} must contain only JSON objects and arrays.`);
  }

  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertJsonSerializable(entry, `${path}[${index}]`, ancestors));
  } else {
    for (const [key, entry] of Object.entries(value)) assertJsonSerializable(entry, `${path}.${key}`, ancestors);
  }
  ancestors.delete(value);
}

export function canRoleProposeMutation(view: RoleWorkspaceView, path: string): boolean {
  try {
    const canonicalPath = canonicalizeRepositoryRelativePath(path);
    const forbidden = new Set(view.forbiddenPaths.map(canonicalizeRepositoryRelativePath));
    if (forbidden.has(canonicalPath)) return false;
    const allowed = new Set(view.allowedChangePaths.map(canonicalizeRepositoryRelativePath));
    return allowed.has(canonicalPath);
  } catch {
    return false;
  }
}

export class InMemoryWorkspaceStore implements WorkspaceStore {
  private readonly states = new Map<string, GovernedWorkspaceState>();

  async create(state: GovernedWorkspaceState): Promise<GovernedWorkspaceState> {
    if (this.states.has(state.workspaceId)) throw new WorkspaceStoreError("WORKSPACE_ALREADY_EXISTS", `Workspace ${state.workspaceId} already exists.`);
    assertJsonSerializable(state);
    const created = clone({ ...state, revision: 0 });
    this.states.set(created.workspaceId, created);
    return clone(created);
  }

  async load(workspaceId: string): Promise<GovernedWorkspaceState> {
    const state = this.states.get(workspaceId);
    if (!state) throw new WorkspaceStoreError("WORKSPACE_NOT_FOUND", `Workspace ${workspaceId} was not found.`);
    return clone(state);
  }

  async update(workspaceId: string, expectedRevision: number, change: WorkspaceChange): Promise<GovernedWorkspaceState> {
    const current = this.states.get(workspaceId);
    if (!current) throw new WorkspaceStoreError("WORKSPACE_NOT_FOUND", `Workspace ${workspaceId} was not found.`);
    if (current.revision !== expectedRevision) throw new WorkspaceStoreError("WORKSPACE_REVISION_CONFLICT", `Workspace ${workspaceId} revision ${expectedRevision} is stale.`);
    if (current.status === "completed" || current.status === "terminated") {
      throw new WorkspaceStoreError("INVALID_WORKSPACE_STATUS_TRANSITION", `Workspace ${workspaceId} is terminal and cannot be updated.`);
    }
    if (change.type === "status.changed" && !transitions[current.status].includes(change.status)) {
      throw new WorkspaceStoreError("INVALID_WORKSPACE_STATUS_TRANSITION", `Cannot transition workspace from ${current.status} to ${change.status}.`);
    }
    assertJsonSerializable(change);
    const next = clone({
      ...current,
      evidence: change.type === "evidence.added" ? [...current.evidence, change.evidence] : current.evidence,
      mutations: change.type === "mutation.proposed" ? [...current.mutations, change.mutation] : current.mutations,
      observations: change.type === "observation.recorded" ? [...current.observations, change.observation] : current.observations,
      verificationResults: change.type === "verification.recorded" ? [...current.verificationResults, change.verification] : current.verificationResults,
      remaskRequests: change.type === "remask.requested" ? [...current.remaskRequests, change.remask] : current.remaskRequests,
      governanceDecisions: change.type === "governance.decided" ? [...current.governanceDecisions, change.decision] : current.governanceDecisions,
      executionBudget: change.type === "budget.updated" ? change.executionBudget : current.executionBudget,
      workspaceManifest: change.type === "workspace.expanded"
        ? change.workspaceManifest
        : current.workspaceManifest,
      status: change.type === "status.changed" ? change.status : current.status,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString()
    });
    this.states.set(workspaceId, next);
    return clone(next);
  }
}

export function toWorkspaceMutation(mutation: WorkspaceMutation): MutationRecord {
  return { id: `mutation:${mutation.role}:${mutation.target}:${Date.now()}`, mutation, createdAt: new Date().toISOString() };
}

export function toWorkspaceObservation(observation: ShadowObservation): ObservationRecord {
  return { id: `observation:${observation.observationHash}`, observation, createdAt: new Date().toISOString() };
}

export function toWorkspaceVerification(verification: DeterministicVerifierV2Result): VerificationRecord {
  return { id: `verification:${verification.version}:${Date.now()}`, verification, createdAt: new Date().toISOString() };
}

export function toWorkspaceRemask(remask: unknown): RemaskRecord {
  return { id: `remask:${Date.now()}`, remask, createdAt: new Date().toISOString() };
}

export function toWorkspaceGovernanceDecision(decision: string, route: string, reason: string): GovernanceDecisionRecord {
  return { id: `governance:${decision}:${Date.now()}`, decision, route, reason, createdAt: new Date().toISOString() };
}
