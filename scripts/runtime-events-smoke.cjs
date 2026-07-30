#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");

async function main() {
  const {
    InMemoryRuntimeEventBus,
    InMemoryRuntimeEventCollector,
    RunEventEmitter
  } = await import("../dist/packages/product-runtime/src/canonical-runtime.js");

  let revision = 0;
  let id = 0;
  const bus = new InMemoryRuntimeEventBus();
  const collector = new InMemoryRuntimeEventCollector(bus);
  const emitter = new RunEventEmitter(
    bus,
    { runId: "run.one", taskId: "task.one", workspaceId: "workspace.one", traceId: "trace.one" },
    () => revision,
    { now: () => "2026-07-28T10:00:00.000Z" },
    { createEventId: () => `event.${++id}` }
  );

  const order = [];
  const seenStatus = [];
  const unsubscribe = bus.subscribe((event) => {
    order.push("first");
    try { event.payload.status = "mutated"; } catch {}
  }, { name: "mutation-attempt" });
  bus.subscribe((event) => {
    order.push("second");
    seenStatus.push(event.payload.status);
  }, { name: "observer" });
  bus.subscribe(() => {
    order.push("non-critical-failure");
    throw new Error("expected non-critical failure");
  }, { name: "failing-observer" });
  bus.subscribe(() => order.push("after-failure"), { name: "after-failure" });

  const first = await emitter.emit("run.started", { status: "started" });
  revision = 1;
  const second = await emitter.emit("workspace.status_changed", { from: "created", to: "running" });
  assert.equal(first.sequence, 1);
  assert.equal(second.sequence, 2);
  assert.equal(first.eventId, "event.1");
  assert.equal(first.occurredAt, "2026-07-28T10:00:00.000Z");
  assert.equal(first.runId, "run.one");
  assert.equal(first.taskId, "task.one");
  assert.equal(first.workspaceId, "workspace.one");
  assert.equal(first.traceId, "trace.one");
  assert.equal(second.workspaceRevision, 1);
  assert.deepEqual(order.slice(0, 4), ["first", "second", "non-critical-failure", "after-failure"]);
  assert.equal(seenStatus[0], "started");
  assert.equal(bus.failures().length, 2);

  unsubscribe();
  order.length = 0;
  await emitter.emit("agent.started", { agentId: "coder", roleId: "coder", attempt: 1 });
  assert.equal(order.includes("first"), false);
  assert.equal(new Set(collector.eventsForRun("run.one").map((event) => event.sequence)).size, 3);
  await assert.rejects(
    emitter.emit("agent.completed", { agentId: "coder", roleId: "coder", attempt: 1, success: true }, { workspaceRevision: 2 }),
    /future workspace revision/
  );

  const secondRunBus = new InMemoryRuntimeEventBus();
  const secondRunCollector = new InMemoryRuntimeEventCollector(secondRunBus);
  const secondRun = new RunEventEmitter(
    secondRunBus,
    { runId: "run.two", taskId: "task.two", workspaceId: "workspace.two" },
    () => 0,
    { now: () => "2026-07-28T10:00:00.000Z" },
    { createEventId: () => "event.run-two.1" }
  );
  assert.equal((await secondRun.emit("run.started", { status: "started" })).sequence, 1);
  assert.equal(secondRunCollector.eventsForRun("run.two").length, 1);

  const concurrentBus = new InMemoryRuntimeEventBus();
  const concurrentCollector = new InMemoryRuntimeEventCollector(concurrentBus);
  const concurrentEmitter = new RunEventEmitter(
    concurrentBus,
    { runId: "run.concurrent", taskId: "task.concurrent", workspaceId: "workspace.concurrent" },
    () => 0
  );
  await Promise.all([
    concurrentEmitter.emit("agent.started", { agentId: "coder", roleId: "coder", attempt: 1 }),
    concurrentEmitter.emit("agent.completed", { agentId: "coder", roleId: "coder", attempt: 1, success: true })
  ]);
  assert.deepEqual(concurrentCollector.allEvents().map((event) => event.sequence), [1, 2]);

  const returned = collector.allEvents();
  returned[0].payload.status = "outside";
  returned.push(returned[0]);
  assert.equal(collector.allEvents().length, 3);
  assert.equal(collector.allEvents()[0].payload.status, "started");

  const isolationBus = new InMemoryRuntimeEventBus();
  const isolationCollector = new InMemoryRuntimeEventCollector(isolationBus);
  let frozenDelivery = false;
  isolationBus.subscribe((event) => {
    frozenDelivery =
      Object.isFrozen(event) &&
      Object.isFrozen(event.payload) &&
      Object.isFrozen(event.payload.ruleIds) &&
      Object.isFrozen(event.payload.severitySummary);
  });
  const isolationEmitter = new RunEventEmitter(
    isolationBus,
    { runId: "run.isolation", taskId: "task.isolation", workspaceId: "workspace.isolation" },
    () => 2
  );
  await isolationEmitter.emit("verifier.completed", {
    verificationId: "verification.one",
    result: "reject",
    ruleIds: ["RULE_ONE"],
    severitySummary: { error: 1, review: 0 },
    relatedMutationId: "mutation.one"
  });
  assert.equal(frozenDelivery, true);
  const filteredEvents = isolationCollector.eventsForRun("run.isolation");
  filteredEvents[0].eventId = "outside-event";
  filteredEvents[0].payload.ruleIds.push("OUTSIDE_RULE");
  filteredEvents[0].payload.severitySummary.error = 99;
  filteredEvents.pop();
  const filteredAgain = isolationCollector.eventsForRun("run.isolation");
  assert.equal(filteredAgain.length, 1);
  assert.notEqual(filteredAgain[0].eventId, "outside-event");
  assert.deepEqual(filteredAgain[0].payload.ruleIds, ["RULE_ONE"]);
  assert.deepEqual(filteredAgain[0].payload.severitySummary, { error: 1, review: 0 });
  const allIsolationEvents = isolationCollector.allEvents();
  allIsolationEvents.push(allIsolationEvents[0]);
  allIsolationEvents.pop();
  allIsolationEvents.pop();
  assert.equal(isolationCollector.allEvents().length, 1);

  collector.clear();
  assert.equal(collector.allEvents().length, 0);

  const criticalBus = new InMemoryRuntimeEventBus();
  let afterCritical = false;
  let criticalCalls = 0;
  criticalBus.subscribe(() => {
    criticalCalls += 1;
    throw new Error("raw critical secret");
  }, { critical: true, name: "critical" });
  criticalBus.subscribe(() => { afterCritical = true; });
  const criticalEmitter = new RunEventEmitter(
    criticalBus,
    { runId: "run.critical", taskId: "task.critical", workspaceId: "workspace.critical" },
    () => 0
  );
  await assert.rejects(
    criticalEmitter.emit("run.started", { status: "started" }),
    (error) => {
      assert.equal(error.code, "RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED");
      assert.equal(error.subscriberName, "critical");
      assert.equal(error.eventType, "run.started");
      assert.equal(error.workspaceCommitted, true);
      assert.equal(error.message.includes("raw critical secret"), false);
      return true;
    }
  );
  assert.equal(criticalCalls, 1);
  assert.equal(afterCritical, false);
  assert.equal(criticalBus.failures()[0].critical, true);
  assert.equal(criticalBus.failures()[0].eventType, "run.started");
  assert.equal(criticalBus.failures()[0].workspaceCommitted, true);
  assert.equal(criticalBus.failures()[0].message.includes("raw critical secret"), false);

  console.log(JSON.stringify({
    ok: true,
    checks: ["publish-order", "unsubscribe", "immutable-events", "subscriber-policy", "stable-critical-failure", "run-sequence", "envelope", "revision-bound", "collector-deep-isolation"]
  }));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
