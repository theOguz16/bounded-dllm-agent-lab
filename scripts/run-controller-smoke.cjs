#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");

async function main() {
  const {
    InMemoryRunController,
    RunAbortedError,
    RunCleanupRegistrationError,
    raceWithRunAbort
  } = await import("../dist/packages/product-runtime/src/canonical-runtime.js");

  const controller = new InMemoryRunController("run.abort");
  controller.abort({ code: "RUN_CANCELLED_BY_USER", message: "first" });
  controller.abort({ code: "RUN_INTERNAL_FAILURE", message: "second" });
  assert.equal(controller.aborted, true);
  assert.equal(controller.signal.aborted, true);
  assert.equal(controller.abortReason.code, "RUN_CANCELLED_BY_USER");
  const exposedReason = controller.abortReason;
  exposedReason.code = "RUN_INTERNAL_FAILURE";
  assert.equal(controller.abortReason.code, "RUN_CANCELLED_BY_USER");
  assert.throws(
    () => controller.throwIfAborted(),
    (error) => error instanceof RunAbortedError && error.code === "RUN_ABORTED" && error.abortReason.code === "RUN_CANCELLED_BY_USER"
  );

  const cleanupOrder = [];
  const cleanupController = new InMemoryRunController(
    "run.cleanup",
    (() => {
      let tick = 0;
      return () => `2026-07-28T10:00:0${tick++}.000Z`;
    })()
  );
  cleanupController.registerCleanup(() => cleanupOrder.push("first"), { name: "first" });
  cleanupController.registerCleanup(() => {
    cleanupOrder.push("critical-failure");
    const error = new Error("sensitive cleanup detail");
    error.code = "FIXTURE_CLEANUP_FAILED";
    throw error;
  }, { name: "critical-failure", critical: true });
  cleanupController.registerCleanup(async () => cleanupOrder.push("last"), { name: "last" });
  const removedCleanup = cleanupController.registerCleanup(() => cleanupOrder.push("removed"), { name: "removed" });
  removedCleanup();
  const firstReport = await cleanupController.cleanup();
  const secondReport = await cleanupController.cleanup();
  assert.deepEqual(cleanupOrder, ["last", "critical-failure", "first"]);
  assert.strictEqual(firstReport, secondReport);
  assert.equal(firstReport.attempted, 3);
  assert.equal(firstReport.succeeded, 2);
  assert.equal(firstReport.failed, 1);
  assert.equal(firstReport.entries.find((entry) => entry.name === "critical-failure").critical, true);
  assert.equal(firstReport.entries.find((entry) => entry.name === "critical-failure").errorCode, "FIXTURE_CLEANUP_FAILED");
  assert.equal(firstReport.entries.find((entry) => entry.name === "critical-failure").message.includes("sensitive"), false);
  assert.throws(
    () => cleanupController.registerCleanup(() => {}),
    (error) => error instanceof RunCleanupRegistrationError && error.code === "RUN_CLEANUP_ALREADY_STARTED"
  );

  const timeoutController = new InMemoryRunController("run.timeout");
  const timeout = setTimeout(() => timeoutController.abort({ code: "RUN_TIMEOUT_EXCEEDED", timeoutMs: 5 }), 5);
  timeoutController.registerCleanup(() => clearTimeout(timeout), { name: "timeout" });
  await assert.rejects(
    raceWithRunAbort(new Promise((resolve) => setTimeout(resolve, 30)), timeoutController),
    (error) => error instanceof RunAbortedError && error.abortReason.code === "RUN_TIMEOUT_EXCEEDED"
  );
  assert.equal(timeoutController.abortReason.timeoutMs, 5);
  assert.equal((await timeoutController.cleanup()).attempted, 1);

  console.log(JSON.stringify({
    ok: true,
    checks: ["abort-idempotence", "abort-signal", "stable-abort-error", "cleanup-lifo", "cleanup-continues", "critical-cleanup-report", "cleanup-once", "closed-registration", "abort-race"]
  }));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
