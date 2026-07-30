import { randomUUID } from "node:crypto";
import type { BudgetFailureCode, ExecutionBudgetType } from "./execution-budget.js";
import type { ExpansionBudget } from "./adaptive-one-hop-expansion.js";

export const RUNTIME_EVENT_SCHEMA_VERSION = "bounded.runtime-event/v1" as const;
export const RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED =
  "RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED" as const;

export interface RuntimeEventEnvelope {
  schemaVersion: typeof RUNTIME_EVENT_SCHEMA_VERSION;
  eventId: string;
  sequence: number;
  occurredAt: string;
  runId: string;
  taskId: string;
  workspaceId: string;
  workspaceRevision?: number;
  traceId?: string;
  parentEventId?: string;
  agentId?: string;
  roleId?: string;
}

type Event<TType extends string, TPayload> = RuntimeEventEnvelope & {
  type: TType;
  payload: TPayload;
};

export type RunStartedEvent = Event<"run.started", { status: "started" }>;
export type WorkspaceCreatedEvent = Event<"workspace.created", { status: "created" }>;
export type WorkspaceStatusChangedEvent = Event<"workspace.status_changed", {
  from: string;
  to: string;
}>;
export type AgentStartedEvent = Event<"agent.started", {
  agentId: string;
  roleId: string;
  attempt: number;
}>;
export type AgentCompletedEvent = Event<"agent.completed", {
  agentId: string;
  roleId: string;
  attempt: number;
  success: boolean;
}>;
export type MutationProposedEvent = Event<"mutation.proposed", {
  mutationId: string;
  changedPaths: string[];
  sourceAgentId: string;
}>;
export type MutationRejectedEvent = Event<"mutation.rejected", {
  mutationId: string;
  reasonCodes: string[];
  rejectedBy: string;
}>;
export type ObservationRecordedEvent = Event<"observer.finding_recorded", {
  findingId: string;
  category: string;
  severity: string;
  relatedMutationId?: string;
  evidenceIds: string[];
}>;
export type VerificationCompletedEvent = Event<"verifier.completed", {
  verificationId: string;
  result: "approve" | "needs_review" | "reject";
  ruleIds: string[];
  severitySummary: { error: number; review: number };
  relatedMutationId: string;
  evidenceId?: string;
}>;
export type RemaskRequestedEvent = Event<"remask.requested", {
  remaskId: string;
  reasonCodes: string[];
  affectedRegions: string[];
  sourceVerificationId?: string;
  attempt: number;
}>;
export type RemaskCompletedEvent = Event<"remask.completed", {
  remaskId: string;
  success: boolean;
  attempt: number;
  relatedMutationId?: string;
}>;
export type GovernanceDecisionEvent = Event<"governance.decided", {
  decisionId: string;
  decision: "approve" | "rework" | "reject" | "human_review" | "terminate";
  reasonCodes: string[];
}>;
export type ArtifactCreatedEvent = Event<"artifact.created", {
  artifactId: string;
  artifactType: string;
  artifactHash?: string;
}>;
export type DraftPrArtifactStartedEvent = Event<"artifact.draft_pr_started", {
  runId: string;
  repositoryId: string;
  commitSha: string;
  changedFileCount: number;
  verifierStatus: string;
  governanceOutcome: string;
  workspaceManifestHash: string;
}>;
export type DraftPrArtifactCompletedEvent = Event<"artifact.draft_pr_completed", {
  artifactId: string;
  runId: string;
  repositoryId: string;
  commitSha: string;
  changedFileCount: number;
  verifierStatus: string;
  governanceOutcome: string;
  workspaceManifestHash: string;
}>;
export type DraftPrArtifactRejectedEvent = Event<"artifact.draft_pr_rejected", {
  runId: string;
  repositoryId: string;
  commitSha: string;
  changedFileCount: number;
  verifierStatus: string;
  governanceOutcome: string;
  workspaceManifestHash: string;
  failureCode: string;
}>;
export type BudgetUpdatedEvent = Event<"budget.updated", {
  budgetType: ExecutionBudgetType;
  consumed: number;
  remaining: number;
  limit: number;
}>;
export type BudgetExceededEvent = Event<"budget.exceeded", {
  budgetType: ExecutionBudgetType;
  consumed: number;
  remaining: number;
  limit: number;
  failureCode: BudgetFailureCode;
}>;
export type WorkspaceExpansionStartedEvent = Event<"workspace.expansion_started", {
  expansionId: string;
  trigger: string;
  addedFiles: string[];
  addedSymbols: string[];
  durationMs: number;
  budget: ExpansionBudget;
  workspaceRevision: number;
  manifestHash: string;
}>;
export type WorkspaceExpansionCompletedEvent = Event<"workspace.expansion_completed", {
  expansionId: string;
  trigger: string;
  addedFiles: string[];
  addedSymbols: string[];
  durationMs: number;
  budget: ExpansionBudget;
  workspaceRevision: number;
  manifestHash: string;
}>;
export type WorkspaceExpansionRejectedEvent = Event<"workspace.expansion_rejected", {
  expansionId: string;
  trigger: string;
  addedFiles: string[];
  addedSymbols: string[];
  durationMs: number;
  budget: ExpansionBudget;
  workspaceRevision: number;
  manifestHash: string;
}>;
export type RunBlockedEvent = Event<"run.blocked", { decision: string; route: string }>;
export type RunFailedEvent = Event<"run.failed", { decision: string; route: string; reasonCode?: string }>;
export type RunCompletedEvent = Event<"run.completed", { decision: string; route: string }>;

export type RuntimeEvent =
  | RunStartedEvent
  | WorkspaceCreatedEvent
  | WorkspaceStatusChangedEvent
  | AgentStartedEvent
  | AgentCompletedEvent
  | MutationProposedEvent
  | MutationRejectedEvent
  | ObservationRecordedEvent
  | VerificationCompletedEvent
  | RemaskRequestedEvent
  | RemaskCompletedEvent
  | GovernanceDecisionEvent
  | ArtifactCreatedEvent
  | DraftPrArtifactStartedEvent
  | DraftPrArtifactCompletedEvent
  | DraftPrArtifactRejectedEvent
  | BudgetUpdatedEvent
  | BudgetExceededEvent
  | WorkspaceExpansionStartedEvent
  | WorkspaceExpansionCompletedEvent
  | WorkspaceExpansionRejectedEvent
  | RunBlockedEvent
  | RunFailedEvent
  | RunCompletedEvent;

export type RuntimeEventType = RuntimeEvent["type"];
export type RuntimeEventOf<TType extends RuntimeEventType> = Extract<RuntimeEvent, { type: TType }>;
export type RuntimeEventHandler = (event: RuntimeEvent) => Promise<void> | void;

export interface RuntimeEventSubscriptionOptions {
  critical?: boolean;
  name?: string;
}

export interface RuntimeEventBus {
  publish(event: RuntimeEvent): Promise<void>;
  subscribe(handler: RuntimeEventHandler, options?: RuntimeEventSubscriptionOptions): () => void;
}

export type RuntimeEventSubscriberFailure = Readonly<{
  eventId: string;
  eventType: RuntimeEventType;
  subscriberName: string;
  critical: boolean;
  workspaceCommitted: boolean;
  message: string;
}>;

export class RuntimeEventCriticalSubscriberError extends Error {
  readonly code = RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED;

  constructor(
    readonly subscriberName: string,
    readonly eventType: RuntimeEventType,
    readonly eventId: string,
    readonly workspaceCommitted: boolean
  ) {
    super("Critical runtime event subscriber failed.");
    this.name = "RuntimeEventCriticalSubscriberError";
  }
}

type Subscription = {
  handler: RuntimeEventHandler;
  critical: boolean;
  name: string;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function nonEmpty(value: string, field: string): void {
  if (typeof value !== "string" || value.trim().length === 0) throw new TypeError(`${field} must be a non-empty string.`);
}

export function validateRuntimeEvent(event: RuntimeEvent): void {
  if (event.schemaVersion !== RUNTIME_EVENT_SCHEMA_VERSION) throw new TypeError("Runtime event schemaVersion is invalid.");
  nonEmpty(event.eventId, "eventId");
  nonEmpty(event.runId, "runId");
  nonEmpty(event.taskId, "taskId");
  nonEmpty(event.workspaceId, "workspaceId");
  if (!/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/.test(event.type)) throw new TypeError("Runtime event type must use domain.action format.");
  if (!Number.isSafeInteger(event.sequence) || event.sequence < 1) throw new TypeError("Runtime event sequence must be a positive integer.");
  if (Number.isNaN(Date.parse(event.occurredAt))) throw new TypeError("Runtime event occurredAt must be an ISO timestamp.");
  if (event.workspaceRevision !== undefined && (!Number.isSafeInteger(event.workspaceRevision) || event.workspaceRevision < 0)) {
    throw new TypeError("Runtime event workspaceRevision must be a non-negative integer.");
  }
  for (const [key, value] of Object.entries(event.payload as Record<string, unknown>)) {
    if ((key.endsWith("Id") || key.endsWith("Ids")) && typeof value === "string") nonEmpty(value, `payload.${key}`);
    if (Array.isArray(value) && key.endsWith("Ids") && value.some((entry) => typeof entry !== "string" || entry.trim().length === 0)) {
      throw new TypeError(`payload.${key} must contain non-empty IDs.`);
    }
  }
}

export class InMemoryRuntimeEventBus implements RuntimeEventBus {
  private readonly subscriptions: Subscription[] = [];
  private readonly subscriberFailures: RuntimeEventSubscriberFailure[] = [];
  private publishTail: Promise<void> = Promise.resolve();

  publish(event: RuntimeEvent): Promise<void> {
    validateRuntimeEvent(event);
    const immutableEvent = deepFreeze(clone(event));
    const delivery = this.publishTail.then(() => this.deliver(immutableEvent));
    this.publishTail = delivery.catch(() => undefined);
    return delivery;
  }

  subscribe(handler: RuntimeEventHandler, options: RuntimeEventSubscriptionOptions = {}): () => void {
    const subscription: Subscription = {
      handler,
      critical: options.critical ?? false,
      name: options.name ?? `subscriber-${this.subscriptions.length + 1}`
    };
    this.subscriptions.push(subscription);
    return () => {
      const index = this.subscriptions.indexOf(subscription);
      if (index >= 0) this.subscriptions.splice(index, 1);
    };
  }

  failures(): RuntimeEventSubscriberFailure[] {
    return clone(this.subscriberFailures);
  }

  private async deliver(event: RuntimeEvent): Promise<void> {
    for (const subscription of [...this.subscriptions]) {
      try {
        await subscription.handler(event);
      } catch (error) {
        this.subscriberFailures.push(deepFreeze({
          eventId: event.eventId,
          eventType: event.type,
          subscriberName: subscription.name,
          critical: subscription.critical,
          workspaceCommitted: event.workspaceRevision !== undefined,
          message: subscription.critical
            ? "Critical runtime event subscriber failed."
            : error instanceof Error
              ? error.message
              : String(error)
        }));
        if (subscription.critical) {
          throw new RuntimeEventCriticalSubscriberError(
            subscription.name,
            event.type,
            event.eventId,
            event.workspaceRevision !== undefined
          );
        }
      }
    }
  }
}

export interface RuntimeEventCollector {
  eventsForRun(runId: string): RuntimeEvent[];
  allEvents(): RuntimeEvent[];
  clear(): void;
}

export class InMemoryRuntimeEventCollector implements RuntimeEventCollector {
  private readonly events: RuntimeEvent[] = [];
  private readonly unsubscribe?: () => void;

  constructor(bus?: RuntimeEventBus) {
    this.unsubscribe = bus?.subscribe((event) => {
      this.events.push(deepFreeze(clone(event)));
    }, { critical: true, name: "in-memory-runtime-event-collector" });
  }

  eventsForRun(runId: string): RuntimeEvent[] {
    return clone(this.events.filter((event) => event.runId === runId));
  }

  allEvents(): RuntimeEvent[] {
    return clone(this.events);
  }

  clear(): void {
    this.events.length = 0;
  }

  dispose(): void {
    this.unsubscribe?.();
  }
}

export interface RunEventContext {
  runId: string;
  taskId: string;
  workspaceId: string;
  traceId?: string;
}

export interface RuntimeClock {
  now(): string;
}

export interface RuntimeIdFactory {
  createEventId(): string;
}

export type EmitRuntimeEventOptions = {
  workspaceRevision?: number;
  parentEventId?: string;
  agentId?: string;
  roleId?: string;
};

export class RunEventEmitter {
  private sequence = 0;
  private terminalEventType: "run.completed" | "run.blocked" | "run.failed" | null = null;

  constructor(
    private readonly bus: RuntimeEventBus,
    private readonly context: RunEventContext,
    private readonly currentWorkspaceRevision: () => number | undefined,
    private readonly clock: RuntimeClock = { now: () => new Date().toISOString() },
    private readonly idFactory: RuntimeIdFactory = { createEventId: () => randomUUID() }
  ) {
    nonEmpty(context.runId, "runId");
    nonEmpty(context.taskId, "taskId");
    nonEmpty(context.workspaceId, "workspaceId");
    if (context.traceId !== undefined) nonEmpty(context.traceId, "traceId");
  }

  async emit<TType extends RuntimeEventType>(
    type: TType,
    payload: RuntimeEventOf<TType>["payload"],
    options: EmitRuntimeEventOptions = {}
  ): Promise<RuntimeEventOf<TType>> {
    const currentRevision = this.currentWorkspaceRevision();
    const workspaceRevision = options.workspaceRevision ?? currentRevision;
    if (workspaceRevision !== undefined && currentRevision !== undefined && workspaceRevision > currentRevision) {
      throw new RangeError("Runtime event cannot reference a future workspace revision.");
    }
    if (this.terminalEventType !== null) throw new Error("Cannot emit events after the terminal run event.");
    const nextSequence = this.sequence + 1;
    this.sequence = nextSequence;
    let terminalType: "run.completed" | "run.blocked" | "run.failed" | null = null;
    if (type === "run.completed") terminalType = "run.completed";
    else if (type === "run.blocked") terminalType = "run.blocked";
    else if (type === "run.failed") terminalType = "run.failed";
    if (terminalType !== null) this.terminalEventType = terminalType;

    const event = deepFreeze({
      schemaVersion: RUNTIME_EVENT_SCHEMA_VERSION,
      eventId: this.idFactory.createEventId(),
      sequence: nextSequence,
      occurredAt: this.clock.now(),
      runId: this.context.runId,
      taskId: this.context.taskId,
      workspaceId: this.context.workspaceId,
      ...(workspaceRevision === undefined ? {} : { workspaceRevision }),
      ...(this.context.traceId === undefined ? {} : { traceId: this.context.traceId }),
      ...(options.parentEventId === undefined ? {} : { parentEventId: options.parentEventId }),
      ...(options.agentId === undefined ? {} : { agentId: options.agentId }),
      ...(options.roleId === undefined ? {} : { roleId: options.roleId }),
      type,
      payload
    }) as unknown as RuntimeEventOf<TType>;
    validateRuntimeEvent(event);
    try {
      await this.bus.publish(event);
    } catch (error) {
      if (terminalType !== null && this.terminalEventType === terminalType) this.terminalEventType = null;
      throw error;
    }
    return event;
  }

  traceSummary(): {
    eventCount: number;
    firstSequence: number;
    lastSequence: number;
    terminalEventType: "run.completed" | "run.blocked" | "run.failed";
  } {
    if (this.terminalEventType === null) throw new Error("Runtime trace is not terminal.");
    return {
      eventCount: this.sequence,
      firstSequence: this.sequence === 0 ? 0 : 1,
      lastSequence: this.sequence,
      terminalEventType: this.terminalEventType
    };
  }
}
