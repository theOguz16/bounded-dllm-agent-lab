#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");

async function main() {
  const {
    BudgetExceededError,
    EXECUTION_BUDGET_SCHEMA_VERSION,
    InMemoryBudgetTracker
  } = await import("../dist/packages/product-runtime/src/canonical-runtime.js");

  const budget = (overrides = {}) => ({
    schemaVersion: EXECUTION_BUDGET_SCHEMA_VERSION,
    maxRuntimeMs: 100,
    maxAgentIterations: 1,
    maxToolCalls: 1,
    maxChangedFiles: 1,
    maxChangedLines: 2,
    maxRemaskRounds: 1,
    maxContextExpansionRounds: 1,
    maxAdditionalContextTokens: 10,
    ...overrides
  });
  const expectExceeded = (tracker, action, code, budgetType) => {
    assert.throws(action, (error) => {
      assert.equal(error instanceof BudgetExceededError, true);
      assert.equal(error.code, code);
      assert.equal(error.budgetType, budgetType);
      assert.equal(error.limit, 1);
      assert.equal(error.consumed, 2);
      return true;
    });
    assert.equal(tracker.snapshot().exceeded, true);
  };

  let now = 1_000;
  const runtime = new InMemoryBudgetTracker(budget(), () => now);
  now = 1_101;
  assert.throws(
    () => runtime.assertRuntimeWithinBudget(),
    (error) => error.code === "BUDGET_RUNTIME_EXCEEDED" &&
      error.budgetType === "runtime" &&
      error.limit === 100 &&
      error.consumed === 101
  );

  const iterations = new InMemoryBudgetTracker(budget());
  iterations.consumeIteration();
  expectExceeded(iterations, () => iterations.consumeIteration(), "BUDGET_ITERATION_EXCEEDED", "agentIterations");

  const tools = new InMemoryBudgetTracker(budget());
  tools.consumeToolCall();
  expectExceeded(tools, () => tools.consumeToolCall(), "BUDGET_TOOL_CALL_EXCEEDED", "toolCalls");

  const files = new InMemoryBudgetTracker(budget());
  files.consumeChangedFiles(1);
  expectExceeded(files, () => files.consumeChangedFiles(1), "BUDGET_CHANGED_FILES_EXCEEDED", "changedFiles");

  const lines = new InMemoryBudgetTracker(budget({ maxChangedLines: 1 }));
  lines.consumeChangedLines(1);
  expectExceeded(lines, () => lines.consumeChangedLines(1), "BUDGET_CHANGED_LINES_EXCEEDED", "changedLines");

  const remask = new InMemoryBudgetTracker(budget());
  remask.consumeRemask();
  expectExceeded(remask, () => remask.consumeRemask(), "BUDGET_REMASK_EXCEEDED", "remaskRounds");

  const expansion = new InMemoryBudgetTracker(budget());
  expansion.consumeContextExpansion();
  expectExceeded(
    expansion,
    () => expansion.consumeContextExpansion(),
    "BUDGET_CONTEXT_EXPANSION_EXCEEDED",
    "contextExpansionRounds"
  );

  const tokens = new InMemoryBudgetTracker(budget({ maxAdditionalContextTokens: 1 }));
  tokens.consumeAdditionalContextTokens(1);
  expectExceeded(
    tokens,
    () => tokens.consumeAdditionalContextTokens(1),
    "BUDGET_CONTEXT_EXPANSION_EXCEEDED",
    "additionalContextTokens"
  );

  const snapshots = new InMemoryBudgetTracker(budget());
  snapshots.consumeIteration();
  snapshots.consumeToolCall();
  snapshots.consumeChangedFiles(1);
  snapshots.consumeChangedLines(2);
  snapshots.consumeRemask();
  snapshots.consumeContextExpansion();
  snapshots.consumeAdditionalContextTokens(4);
  const snapshot = snapshots.snapshot();
  assert.deepEqual(snapshot.consumed, {
    runtimeMs: snapshot.consumed.runtimeMs,
    iterations: 1,
    toolCalls: 1,
    changedFiles: 1,
    changedLines: 2,
    remaskRounds: 1,
    contextExpansionRounds: 1,
    additionalContextTokens: 4
  });
  assert.deepEqual(snapshot.remaining, {
    runtimeMs: snapshot.remaining.runtimeMs,
    iterations: 0,
    toolCalls: 0,
    changedFiles: 0,
    changedLines: 0,
    remaskRounds: 0,
    contextExpansionRounds: 0,
    additionalContextTokens: 6
  });
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.limit), true);
  assert.equal(Object.isFrozen(snapshot.consumed), true);
  assert.equal(Object.isFrozen(snapshot.remaining), true);
  assert.throws(() => {
    snapshot.consumed.iterations = 99;
  }, TypeError);
  assert.equal(snapshots.snapshot().consumed.iterations, 1);
  const remaining = snapshots.remaining();
  assert.equal(Object.isFrozen(remaining), true);
  assert.throws(() => {
    remaining.toolCalls = 99;
  }, TypeError);
  assert.equal(snapshots.remaining().toolCalls, 0);

  console.log("execution budget unit smoke passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
