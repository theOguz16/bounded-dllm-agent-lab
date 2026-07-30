import type { ExecutionBudgetType } from "./execution-budget.js";

export type RuntimeAbortReason =
  | { code: "RUN_CANCELLED_BY_USER"; message?: string }
  | { code: "RUN_TIMEOUT_EXCEEDED"; timeoutMs: number }
  | { code: "RUN_TERMINATED_BY_GOVERNANCE"; decisionId?: string; reasonCodes?: string[] }
  | { code: "RUN_CRITICAL_POLICY_VIOLATION"; ruleIds: string[] }
  | { code: "RUN_CRITICAL_EVENT_SUBSCRIBER_FAILED"; eventId?: string; subscriberName?: string }
  | { code: "RUN_BUDGET_EXCEEDED"; budgetType: ExecutionBudgetType; limit: number; consumed: number }
  | { code: "RUN_INTERNAL_FAILURE"; message?: string };

export type RunCleanupHandler = () => Promise<void> | void;

export interface RunCleanupMetadata {
  name?: string;
  critical?: boolean;
}

export interface RunCleanupReport {
  runId: string;
  startedAt: string;
  completedAt: string;
  attempted: number;
  succeeded: number;
  failed: number;
  entries: Array<{
    name?: string;
    critical: boolean;
    success: boolean;
    errorCode?: string;
    message?: string;
  }>;
}

export interface RunController {
  readonly runId: string;
  readonly signal: AbortSignal;
  readonly aborted: boolean;
  readonly abortReason?: RuntimeAbortReason;
  abort(reason: RuntimeAbortReason): void;
  registerCleanup(cleanup: RunCleanupHandler, metadata?: RunCleanupMetadata): () => void;
  cleanup(): Promise<RunCleanupReport>;
  throwIfAborted(): void;
}

export class RunAbortedError extends Error {
  readonly code = "RUN_ABORTED" as const;

  constructor(readonly abortReason: RuntimeAbortReason) {
    super("Run was aborted.");
    this.name = "RunAbortedError";
  }
}

export class RunCleanupRegistrationError extends Error {
  readonly code = "RUN_CLEANUP_ALREADY_STARTED" as const;

  constructor() {
    super("Cleanup registration is closed.");
    this.name = "RunCleanupRegistrationError";
  }
}

type CleanupRegistration = {
  handler: RunCleanupHandler;
  name?: string;
  critical: boolean;
  active: boolean;
};

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export class InMemoryRunController implements RunController {
  private readonly abortController = new AbortController();
  private readonly cleanups: CleanupRegistration[] = [];
  private fixedAbortReason?: RuntimeAbortReason;
  private cleanupPromise?: Promise<RunCleanupReport>;
  private cleanupStarted = false;

  constructor(readonly runId: string, private readonly now: () => string = () => new Date().toISOString()) {
    if (typeof runId !== "string" || runId.trim().length === 0) throw new TypeError("runId must be a non-empty string.");
  }

  get signal(): AbortSignal {
    return this.abortController.signal;
  }

  get aborted(): boolean {
    return this.abortController.signal.aborted;
  }

  get abortReason(): RuntimeAbortReason | undefined {
    return this.fixedAbortReason === undefined ? undefined : structuredClone(this.fixedAbortReason);
  }

  abort(reason: RuntimeAbortReason): void {
    if (this.aborted) return;
    this.fixedAbortReason = structuredClone(reason);
    this.abortController.abort(this.fixedAbortReason);
  }

  registerCleanup(cleanup: RunCleanupHandler, metadata: RunCleanupMetadata = {}): () => void {
    if (this.cleanupStarted) throw new RunCleanupRegistrationError();
    if (typeof cleanup !== "function") throw new TypeError("cleanup must be a function.");
    const registration: CleanupRegistration = {
      handler: cleanup,
      ...(metadata.name === undefined ? {} : { name: metadata.name }),
      critical: metadata.critical ?? false,
      active: true
    };
    this.cleanups.push(registration);
    return () => {
      if (!this.cleanupStarted) registration.active = false;
    };
  }

  cleanup(): Promise<RunCleanupReport> {
    if (this.cleanupPromise !== undefined) return this.cleanupPromise;
    this.cleanupStarted = true;
    this.cleanupPromise = this.performCleanup();
    return this.cleanupPromise;
  }

  throwIfAborted(): void {
    if (this.aborted && this.fixedAbortReason !== undefined) throw new RunAbortedError(structuredClone(this.fixedAbortReason));
  }

  private async performCleanup(): Promise<RunCleanupReport> {
    const startedAt = this.now();
    const entries: RunCleanupReport["entries"] = [];
    for (const registration of [...this.cleanups].reverse()) {
      if (!registration.active) continue;
      try {
        await registration.handler();
        entries.push({
          ...(registration.name === undefined ? {} : { name: registration.name }),
          critical: registration.critical,
          success: true
        });
      } catch (error) {
        const errorCode = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
          ? error.code
          : "RUN_CLEANUP_HANDLER_FAILED";
        entries.push({
          ...(registration.name === undefined ? {} : { name: registration.name }),
          critical: registration.critical,
          success: false,
          errorCode,
          message: "Cleanup handler failed."
        });
      }
    }
    const failed = entries.filter((entry) => !entry.success).length;
    return deepFreeze({
      runId: this.runId,
      startedAt,
      completedAt: this.now(),
      attempted: entries.length,
      succeeded: entries.length - failed,
      failed,
      entries
    });
  }
}

export async function raceWithRunAbort<T>(promise: Promise<T>, controller: RunController): Promise<T> {
  controller.throwIfAborted();
  let removeAbortListener = () => {};
  const aborted = new Promise<never>((_, reject) => {
    const onAbort = () => {
      try {
        controller.throwIfAborted();
      } catch (error) {
        reject(error);
      }
    };
    controller.signal.addEventListener("abort", onAbort, { once: true });
    removeAbortListener = () => controller.signal.removeEventListener("abort", onAbort);
  });
  try {
    return await Promise.race([promise, aborted]);
  } finally {
    removeAbortListener();
  }
}
