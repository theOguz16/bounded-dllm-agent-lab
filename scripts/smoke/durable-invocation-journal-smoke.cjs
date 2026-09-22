#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { mkdtempSync, rmSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const repoRoot = resolve(__dirname, "../..");
const delay = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function identity(runId, invocationId = runId, taskId = runId) {
  return { runId, taskId, arm: "bounded", stage: "coder", invocationId };
}

async function main() {
  const integrations = await import(pathToFileURL(
    resolve(repoRoot, "dist/packages/integrations/src/index.js")
  ).href);
  const directory = mkdtempSync(join(tmpdir(), "bounded-invocations-"));
  let tick = Date.parse("2026-09-22T00:00:00.000Z");
  const nowDate = () => new Date(tick += 10);

  try {
    const journal = integrations.createDurableInvocationJournal({ directory, now: nowDate });

    const completed = identity("run-completed");
    journal.prepare(completed, { deadlineAt: "2026-09-22T00:01:00.000Z" });
    journal.start(completed);
    journal.complete(completed, { sessionEvidence: "absent" });
    assert.equal(journal.recover(completed).state, "completed");
    assert.equal(journal.canInvoke(completed), false);
    assert.throws(() => journal.prepare(completed), /replay is forbidden/);
    assert.equal(journal.read(completed).invocationOccurred, true,
      "missing session evidence must not become no-invocation evidence");

    const preparedCrash = identity("run-prepared-crash");
    journal.prepare(preparedCrash);
    assert.equal(journal.recover(preparedCrash).state, "outcome_unknown");
    assert.equal(journal.canInvoke(preparedCrash), false);
    assert.throws(() => journal.prepare(preparedCrash), /replay is forbidden/);

    const startedCrash = identity("run-started-crash");
    journal.prepare(startedCrash);
    journal.start(startedCrash);
    assert.equal(journal.recover(startedCrash).state, "outcome_unknown");
    assert.equal(journal.canInvoke(startedCrash), false);
    assert.throws(() => journal.prepare(startedCrash), /replay is forbidden/);

    const failed = identity("run-failed");
    journal.prepare(failed);
    journal.start(failed);
    journal.fail(failed, {
      code: "provider_error",
      message: "Authorization: Bearer secret-token-value and sk-12345678901234567890",
      retryable: false
    });
    const failedRecord = journal.recover(failed);
    assert.equal(failedRecord.state, "failed");
    assert.match(failedRecord.error.message, /\[REDACTED\]/);
    assert.doesNotMatch(JSON.stringify(failedRecord), /secret-token-value|sk-12345678901234567890/);

    assert.throws(() => journal.recover(identity("missing")), /not evidence/);

    const firstAttempt = identity("run-first", "attempt-first", "retry-task");
    journal.prepare(firstAttempt);
    journal.start(firstAttempt);
    journal.complete(firstAttempt);
    const secondAttempt = identity("run-second", "attempt-second", "retry-task");
    assert.throws(() => journal.prepare(secondAttempt), /explicit decision/);
    assert.throws(() => journal.prepare(secondAttempt, {
      supersedesRunId: "not-a-prior-run", explicitRetryDecisionId: "decision-1"
    }), /persisted prior attempt/);
    assert.equal(journal.prepare(secondAttempt, {
      supersedesRunId: firstAttempt.runId, explicitRetryDecisionId: "decision-1"
    }).state, "prepared");

    let providerCalls = 0;
    const adapterDirectory = join(directory, "adapter");
    const adapterJournal = integrations.createDurableInvocationJournal({ directory: adapterDirectory });
    const adapterIdentity = {
      runId: "adapter-run", taskId: "adapter-task", arm: "bounded", stage: "coder", invocationId: "adapter-run"
    };
    const adapter = new integrations.CodexAgentAdapter({
      invocationJournalDirectory: adapterDirectory,
      clientFactory: () => ({
        startThread: () => ({
          runStreamed: async () => {
            assert.equal(adapterJournal.read(adapterIdentity).state, "started",
              "started must be durable before the provider boundary is entered");
            providerCalls += 1;
            return { events: (async function* () {
              yield { type: "turn.completed", usage: {} };
            })() };
          }
        })
      })
    });
    const request = {
      runId: "adapter-run", agentId: "codex", workingDirectory: directory,
      task: "Perform one bounded change.", model: "gpt-5.6-luna", reasoningEffort: "none",
      mode: "coder", timeoutMs: 1_000, networkAllowed: false, sandboxMode: "workspace_write",
      invocation: { taskId: "adapter-task", arm: "bounded", stage: "coder" }
    };
    assert.equal((await adapter.run(request)).status, "completed");
    assert.equal((await adapter.run(request)).status, "rejected");
    assert.equal(providerCalls, 1, "completed invocation must never replay");

    const timeoutDirectory = join(directory, "timeout-adapter");
    const timeoutJournal = integrations.createDurableInvocationJournal({ directory: timeoutDirectory });
    const timeoutIdentity = {
      runId: "timeout-run", taskId: "timeout-task", arm: "bounded", stage: "coder", invocationId: "timeout-run"
    };
    const timeoutAdapter = new integrations.CodexAgentAdapter({
      invocationJournalDirectory: timeoutDirectory,
      clientFactory: () => ({ startThread: () => ({ runStreamed: async () => ({
        events: (async function* () { await delay(15); })()
      }) }) })
    });
    const timeoutResult = await timeoutAdapter.run({
      ...request, runId: "timeout-run", timeoutMs: 5,
      invocation: { taskId: "timeout-task", arm: "bounded", stage: "coder" }
    });
    assert.equal(timeoutResult.status, "timed_out");
    const timeoutRecord = timeoutJournal.read(timeoutIdentity);
    assert.equal(timeoutRecord.state, "outcome_unknown");
    assert.equal(typeof timeoutRecord.abortRequestedAt, "string");
    assert.equal(timeoutRecord.exitedAt, null, "abort acknowledgement must not be reported as worker exit");

    const kills = [];
    const children = [];
    const supervisor = integrations.createOwnedWorkerSupervisor({
      spawnChild: () => {
        const child = new EventEmitter();
        child.pid = 4242;
        children.push(child);
        return child;
      },
      killGroup: (pid, signal) => kills.push([pid, signal]),
      now: nowDate
    });
    const timedRun = supervisor.run("fake", [], { timeoutMs: 5, graceMs: 5 });
    await delay(20);
    children[0].emit("exit", null, "SIGKILL");
    const timed = await timedRun;
    assert.deepEqual(kills, [[4242, "SIGTERM"], [4242, "SIGKILL"]]);
    assert.notEqual(timed.timeline.deadlineAt, timed.timeline.abortRequestedAt);
    assert.notEqual(timed.timeline.abortRequestedAt, timed.timeline.exitedAt);

    const shutdownKills = [];
    const shutdownChildren = [];
    const shutdownSupervisor = integrations.createOwnedWorkerSupervisor({
      spawnChild: () => {
        const child = new EventEmitter();
        child.pid = 4343;
        shutdownChildren.push(child);
        return child;
      },
      killGroup: (pid, signal) => shutdownKills.push([pid, signal]),
      now: nowDate
    });
    const shutdownRun = shutdownSupervisor.run("fake", [], { timeoutMs: 1_000, graceMs: 5 });
    shutdownSupervisor.shutdown();
    await delay(15);
    shutdownChildren[0].emit("exit", null, "SIGKILL");
    await shutdownRun;
    assert.deepEqual(shutdownKills, [[4343, "SIGTERM"], [4343, "SIGKILL"]]);
    await assert.rejects(() => shutdownSupervisor.run("fake", [], { timeoutMs: 5, graceMs: 5 }), /shut down/);
    assert.equal(shutdownChildren.length, 1, "shutdown must prevent later child creation");

    const persisted = readFileSync(join(adapterDirectory,
      require("node:crypto").createHash("sha256").update(JSON.stringify(adapterIdentity)).digest("hex") + ".json"), "utf8");
    assert.match(persisted, /"state": "completed"/);

    process.stdout.write(`${JSON.stringify({
      ok: true,
      version: integrations.DURABLE_INVOCATION_JOURNAL_VERSION,
      transitionsCrashRecovered: ["prepared", "started"],
      terminalReplayCount: 0,
      unknownRetryCount: 0,
      postShutdownInvocationCount: 0,
      ownedGroupSignals: ["SIGTERM", "SIGKILL"],
      redactedErrorDetailsPersisted: true,
      missingSessionMeansNoInvocation: false,
      explicitNewRunDecisionRequired: true,
      realAdapterBoundaryIntegrated: true
    }, null, 2)}\n`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
