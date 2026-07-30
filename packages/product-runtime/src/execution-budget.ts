export const EXECUTION_BUDGET_SCHEMA_VERSION = "bounded.execution-budget/v1" as const;

export interface ExecutionBudget {
  schemaVersion: typeof EXECUTION_BUDGET_SCHEMA_VERSION;
  maxRuntimeMs: number;
  maxAgentIterations: number;
  maxToolCalls: number;
  maxChangedFiles: number;
  maxChangedLines?: number;
  maxRemaskRounds: number;
  maxContextExpansionRounds: number;
  maxAdditionalContextTokens?: number;
}

export type ExecutionBudgetType =
  | "runtime"
  | "agentIterations"
  | "toolCalls"
  | "changedFiles"
  | "changedLines"
  | "remaskRounds"
  | "contextExpansionRounds"
  | "additionalContextTokens";

export type BudgetFailureCode =
  | "BUDGET_RUNTIME_EXCEEDED"
  | "BUDGET_ITERATION_EXCEEDED"
  | "BUDGET_TOOL_CALL_EXCEEDED"
  | "BUDGET_CHANGED_FILES_EXCEEDED"
  | "BUDGET_CHANGED_LINES_EXCEEDED"
  | "BUDGET_REMASK_EXCEEDED"
  | "BUDGET_CONTEXT_EXPANSION_EXCEEDED";

export interface BudgetConsumed {
  runtimeMs: number;
  iterations: number;
  toolCalls: number;
  changedFiles: number;
  changedLines: number;
  remaskRounds: number;
  contextExpansionRounds: number;
  additionalContextTokens: number;
}

export interface BudgetRemaining {
  runtimeMs: number;
  iterations: number;
  toolCalls: number;
  changedFiles: number;
  changedLines?: number;
  remaskRounds: number;
  contextExpansionRounds: number;
  additionalContextTokens?: number;
}

export interface BudgetExceededState {
  budgetType: ExecutionBudgetType;
  code: BudgetFailureCode;
  limit: number;
  consumed: number;
}

export interface BudgetSnapshot {
  limit: ExecutionBudget;
  consumed: BudgetConsumed;
  remaining: BudgetRemaining;
  exceeded: boolean;
  exceededState?: BudgetExceededState;
}

export interface BudgetTracker {
  consumeIteration(): void;
  consumeToolCall(): void;
  consumeChangedFiles(count: number): void;
  consumeChangedLines(count: number): void;
  consumeRemask(): void;
  consumeContextExpansion(): void;
  consumeAdditionalContextTokens(count: number): void;
  assertRuntimeWithinBudget(): void;
  snapshot(): BudgetSnapshot;
  remaining(): BudgetRemaining;
}

export const DEFAULT_EXECUTION_BUDGET: ExecutionBudget = Object.freeze({
  schemaVersion: EXECUTION_BUDGET_SCHEMA_VERSION,
  maxRuntimeMs: 15 * 60 * 1000,
  maxAgentIterations: 100,
  maxToolCalls: 1_000,
  maxChangedFiles: 1_000,
  maxRemaskRounds: 100,
  maxContextExpansionRounds: 100
});

const failureCodes: Readonly<Record<ExecutionBudgetType, BudgetFailureCode>> = Object.freeze({
  runtime: "BUDGET_RUNTIME_EXCEEDED",
  agentIterations: "BUDGET_ITERATION_EXCEEDED",
  toolCalls: "BUDGET_TOOL_CALL_EXCEEDED",
  changedFiles: "BUDGET_CHANGED_FILES_EXCEEDED",
  changedLines: "BUDGET_CHANGED_LINES_EXCEEDED",
  remaskRounds: "BUDGET_REMASK_EXCEEDED",
  contextExpansionRounds: "BUDGET_CONTEXT_EXPANSION_EXCEEDED",
  additionalContextTokens: "BUDGET_CONTEXT_EXPANSION_EXCEEDED"
});

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function immutableClone<T>(value: T): T {
  return deepFreeze(structuredClone(value));
}

function assertNonNegativeInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${field} must be a non-negative safe integer.`);
  }
}

export function validateExecutionBudget(budget: ExecutionBudget): void {
  if (budget === null || typeof budget !== "object" || Array.isArray(budget)) {
    throw new TypeError("executionBudget must be an object.");
  }
  if (budget.schemaVersion !== EXECUTION_BUDGET_SCHEMA_VERSION) {
    throw new TypeError("executionBudget.schemaVersion is invalid.");
  }
  if (
    !Number.isSafeInteger(budget.maxRuntimeMs) ||
    budget.maxRuntimeMs <= 0 ||
    budget.maxRuntimeMs >= 2_147_483_647
  ) {
    throw new TypeError("executionBudget.maxRuntimeMs must be a positive timer-safe integer.");
  }
  assertNonNegativeInteger(budget.maxAgentIterations, "executionBudget.maxAgentIterations");
  assertNonNegativeInteger(budget.maxToolCalls, "executionBudget.maxToolCalls");
  assertNonNegativeInteger(budget.maxChangedFiles, "executionBudget.maxChangedFiles");
  if (budget.maxChangedLines !== undefined) {
    assertNonNegativeInteger(budget.maxChangedLines, "executionBudget.maxChangedLines");
  }
  assertNonNegativeInteger(budget.maxRemaskRounds, "executionBudget.maxRemaskRounds");
  assertNonNegativeInteger(budget.maxContextExpansionRounds, "executionBudget.maxContextExpansionRounds");
  if (budget.maxAdditionalContextTokens !== undefined) {
    assertNonNegativeInteger(
      budget.maxAdditionalContextTokens,
      "executionBudget.maxAdditionalContextTokens"
    );
  }
}

export class BudgetExceededError extends Error {
  constructor(
    readonly code: BudgetFailureCode,
    readonly budgetType: ExecutionBudgetType,
    readonly limit: number,
    readonly consumed: number
  ) {
    super("Execution budget exceeded.");
    this.name = "BudgetExceededError";
  }
}

export class InMemoryBudgetTracker implements BudgetTracker {
  private readonly budget: ExecutionBudget;
  private readonly startedAt: number;
  private consumedState: Omit<BudgetConsumed, "runtimeMs"> = {
    iterations: 0,
    toolCalls: 0,
    changedFiles: 0,
    changedLines: 0,
    remaskRounds: 0,
    contextExpansionRounds: 0,
    additionalContextTokens: 0
  };
  private exceededState?: BudgetExceededState;

  constructor(budget: ExecutionBudget, private readonly now: () => number = () => Date.now()) {
    validateExecutionBudget(budget);
    this.budget = immutableClone(budget);
    this.startedAt = now();
  }

  consumeIteration(): void {
    this.consume("agentIterations", "iterations", 1, this.budget.maxAgentIterations);
  }

  consumeToolCall(): void {
    this.consume("toolCalls", "toolCalls", 1, this.budget.maxToolCalls);
  }

  consumeChangedFiles(count: number): void {
    this.consume("changedFiles", "changedFiles", count, this.budget.maxChangedFiles);
  }

  consumeChangedLines(count: number): void {
    if (this.budget.maxChangedLines === undefined) {
      assertNonNegativeInteger(count, "changedLines count");
      this.consumedState.changedLines += count;
      return;
    }
    this.consume("changedLines", "changedLines", count, this.budget.maxChangedLines);
  }

  consumeRemask(): void {
    this.consume("remaskRounds", "remaskRounds", 1, this.budget.maxRemaskRounds);
  }

  consumeContextExpansion(): void {
    this.consume(
      "contextExpansionRounds",
      "contextExpansionRounds",
      1,
      this.budget.maxContextExpansionRounds
    );
  }

  consumeAdditionalContextTokens(count: number): void {
    if (this.budget.maxAdditionalContextTokens === undefined) {
      assertNonNegativeInteger(count, "additionalContextTokens count");
      this.consumedState.additionalContextTokens += count;
      return;
    }
    this.consume(
      "additionalContextTokens",
      "additionalContextTokens",
      count,
      this.budget.maxAdditionalContextTokens
    );
  }

  assertRuntimeWithinBudget(): void {
    const consumed = this.runtimeMs();
    if (consumed > this.budget.maxRuntimeMs) {
      this.fail("runtime", this.budget.maxRuntimeMs, consumed);
    }
  }

  snapshot(): BudgetSnapshot {
    const consumed = this.consumed();
    const remaining = this.remainingFrom(consumed);
    return immutableClone({
      limit: this.budget,
      consumed,
      remaining,
      exceeded: this.exceededState !== undefined,
      ...(this.exceededState === undefined ? {} : { exceededState: this.exceededState })
    });
  }

  remaining(): BudgetRemaining {
    return immutableClone(this.remainingFrom(this.consumed()));
  }

  private consume(
    budgetType: Exclude<ExecutionBudgetType, "runtime">,
    field: keyof Omit<BudgetConsumed, "runtimeMs">,
    count: number,
    limit: number
  ): void {
    assertNonNegativeInteger(count, `${field} count`);
    const consumed = this.consumedState[field] + count;
    this.consumedState = { ...this.consumedState, [field]: consumed };
    if (consumed > limit) this.fail(budgetType, limit, consumed);
  }

  private fail(budgetType: ExecutionBudgetType, limit: number, consumed: number): never {
    const state = immutableClone({
      budgetType,
      code: failureCodes[budgetType],
      limit,
      consumed
    });
    if (this.exceededState === undefined) this.exceededState = state;
    throw new BudgetExceededError(state.code, state.budgetType, state.limit, state.consumed);
  }

  private runtimeMs(): number {
    return Math.max(0, Math.floor(this.now() - this.startedAt));
  }

  private consumed(): BudgetConsumed {
    return {
      runtimeMs: this.runtimeMs(),
      ...this.consumedState
    };
  }

  private remainingFrom(consumed: BudgetConsumed): BudgetRemaining {
    return {
      runtimeMs: Math.max(0, this.budget.maxRuntimeMs - consumed.runtimeMs),
      iterations: Math.max(0, this.budget.maxAgentIterations - consumed.iterations),
      toolCalls: Math.max(0, this.budget.maxToolCalls - consumed.toolCalls),
      changedFiles: Math.max(0, this.budget.maxChangedFiles - consumed.changedFiles),
      ...(this.budget.maxChangedLines === undefined
        ? {}
        : { changedLines: Math.max(0, this.budget.maxChangedLines - consumed.changedLines) }),
      remaskRounds: Math.max(0, this.budget.maxRemaskRounds - consumed.remaskRounds),
      contextExpansionRounds: Math.max(
        0,
        this.budget.maxContextExpansionRounds - consumed.contextExpansionRounds
      ),
      ...(this.budget.maxAdditionalContextTokens === undefined
        ? {}
        : {
            additionalContextTokens: Math.max(
              0,
              this.budget.maxAdditionalContextTokens - consumed.additionalContextTokens
            )
          })
    };
  }
}
