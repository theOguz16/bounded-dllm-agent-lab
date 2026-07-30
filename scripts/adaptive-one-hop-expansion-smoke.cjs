#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const {
    ADAPTIVE_EXPANSION_VERSION,
    AdaptiveOneHopExpansionCoordinator,
    ELiteWorkspaceBuilder,
    InMemoryRuntimeEventBus,
    InMemoryRuntimeEventCollector,
    RunEventEmitter,
    TypeScriptJavaScriptSymbolResolver,
    VERIFIER_EXPANSION_FINDING_VERSION,
    createVerifierExpansionFinding,
    hashCanonicalJson,
    validateVerifierExpansionFinding
  } = runtime;
  assert.equal(ADAPTIVE_EXPANSION_VERSION, "bounded.adaptive-one-hop-expansion/v1");
  assert.equal(VERIFIER_EXPANSION_FINDING_VERSION, "bounded.verifier-expansion-finding/v1");

  const root = await fs.mkdtemp(path.join(os.tmpdir(), "adaptive-one-hop-"));
  const write = async (file, content) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
  };
  await write("src/types.ts", `export interface QueueState { size: number }\n`);
  await write("src/queue.ts", `
import type { QueueState } from "./types";
export class LimitQueue {
  state: QueueState = { size: 0 };
  push(value: number): number { this.state.size += value; return this.state.size; }
}
`);
  await write("src/limit.ts", `
import { LimitQueue } from "./queue";
export function limitMap(value: number): number {
  return new LimitQueue().push(value);
}
`);
  await write("test/limit.test.ts", `
import { limitMap } from "../src/limit";
void limitMap(2);
`);
  await write("secret/private.ts", `export class PrivateQueue {}\n`);

  const repository = {
    repositoryId: "repository.expansion.fixture",
    commitSha: "0123456789abcdef0123456789abcdef01234567",
    rootPath: root
  };
  const taskContract = {
    taskId: "task.expansion.fixture",
    objectiveHash: hashCanonicalJson({ task: "Expand limitMap context only when verified." }),
    allowedChangeFiles: ["src/limit.ts"],
    forbiddenFiles: ["secret"]
  };
  const executionBudget = {
    schemaVersion: "bounded.execution-budget/v1",
    maxRuntimeMs: 5_000,
    maxAgentIterations: 0,
    maxToolCalls: 10,
    maxChangedFiles: 0,
    maxChangedLines: 0,
    maxRemaskRounds: 0,
    maxContextExpansionRounds: 1,
    maxAdditionalContextTokens: 0
  };
  const canonicalResolver = new TypeScriptJavaScriptSymbolResolver();
  const initialResolver = {
    resolveSymbol: (...args) => canonicalResolver.resolveSymbol(...args),
    resolveDirectDependencies: async () => [],
    findReferencingTests: async () => []
  };
  const builder = new ELiteWorkspaceBuilder();
  const initial = await builder.build({
    repository,
    taskContract,
    symbolQuery: {
      name: "limitMap",
      candidatePaths: ["src/limit.ts"],
      readablePaths: ["src", "test", "secret"],
      forbiddenPaths: []
    },
    resolver: initialResolver,
    authority: {
      readablePaths: ["src", "test", "secret"],
      forbiddenPaths: ["secret"]
    },
    executionBudget,
    workspaceBudget: {
      maxFiles: 10,
      maxSymbols: 10,
      maxEvidenceEdges: 20
    }
  });
  assert.equal(initial.status, "built", JSON.stringify(initial));
  assert.deepEqual(initial.manifest.selectedFiles, ["src/limit.ts"]);
  assert.deepEqual(initial.manifest.selectedSymbols.map((symbol) => symbol.name), ["limitMap"]);
  const initialSnapshot = structuredClone(initial.manifest);

  const dependencyFinding = createVerifierExpansionFinding({
    findingId: "finding.missing-limit-queue",
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    currentManifestHash: initial.manifest.manifestHash,
    verifierFindingCode: "MISSING_DIRECT_DEPENDENCY",
    missingIdentifier: "LimitQueue",
    findingEvidence: { rule: "direct-import", file: "src/limit.ts" },
    parentSymbolId: initial.manifest.targetSymbol.symbolId,
    candidatePaths: ["src/queue.ts"]
  });
  assert.equal(validateVerifierExpansionFinding(dependencyFinding), true);

  const eventBus = new InMemoryRuntimeEventBus();
  const collector = new InMemoryRuntimeEventCollector(eventBus);
  const emitter = new RunEventEmitter(eventBus, {
    runId: "run.expansion.fixture",
    taskId: taskContract.taskId,
    workspaceId: "workspace.expansion.fixture",
    traceId: "trace.expansion.fixture"
  }, () => 0);
  const coordinator = new AdaptiveOneHopExpansionCoordinator();
  const expansionBudget = {
    maxExpansionRounds: 2,
    maxAddedFiles: 2,
    maxAddedSymbols: 2
  };
  const request = {
    repository,
    workspaceManifest: initial.manifest,
    verifierFindings: [dependencyFinding],
    resolver: canonicalResolver,
    authority: {
      readablePaths: ["src", "test"],
      forbiddenPaths: ["secret"]
    },
    expansionBudget
  };
  const expanded = await coordinator.expand({ ...request, eventEmitter: emitter });
  assert.equal(expanded.status, "expanded", JSON.stringify(expanded));
  assert.notEqual(expanded.manifest, null);
  assert.equal(expanded.previousManifestHash, initial.manifest.manifestHash);
  assert.equal(expanded.manifest.previousManifestHash, initial.manifest.manifestHash);
  assert.notEqual(expanded.manifest.manifestHash, initial.manifest.manifestHash);
  assert.equal(expanded.manifest.expansionId, expanded.expansionId);
  assert.equal(expanded.manifest.expansionRound, 1);
  assert.deepEqual(expanded.benchmark.addedFiles, ["src/queue.ts"]);
  assert.deepEqual(expanded.benchmark.addedSymbols, ["LimitQueue"]);
  assert.deepEqual(expanded.benchmark.expansionReasons, ["MISSING_DIRECT_DEPENDENCY"]);
  assert.equal(expanded.benchmark.finalCompression > expanded.benchmark.initialCompression, true);
  assert.deepEqual(expanded.manifest.selectedFiles, ["src/limit.ts", "src/queue.ts"]);
  assert.deepEqual(
    expanded.manifest.selectedSymbols.map((symbol) => symbol.name).sort(),
    ["LimitQueue", "limitMap"]
  );
  assert.equal(expanded.manifest.selectedFiles.includes("src/types.ts"), false);
  assert.deepEqual(expanded.manifest.authority.forbiddenPaths, initial.manifest.authority.forbiddenPaths);
  assert.equal(
    expanded.manifest.authority.taskAllowedChangeFilesHash,
    initial.manifest.authority.taskAllowedChangeFilesHash
  );
  assert.equal("allowedChangeFiles" in expanded.manifest.authority, false);
  assert.equal(expanded.receipts.length, 1);
  assert.equal(expanded.receipts[0].addedFile, "src/queue.ts");
  assert.equal(expanded.receipts[0].expandedBecause, "MISSING_DIRECT_DEPENDENCY");
  assert.equal(expanded.receipts[0].depth, 1);
  assert.equal(expanded.receipts[0].triggerFinding, dependencyFinding.findingId);
  assert.equal(
    expanded.receipts[0].parentReceipt,
    initial.manifest.evidenceReceipts[0].receiptId
  );
  assert.equal(
    expanded.manifest.evidenceGraph.some((edge) =>
      edge.from === initial.manifest.targetSymbol.symbolId &&
      edge.to === expanded.manifest.selectedSymbols.find((symbol) => symbol.name === "LimitQueue").symbolId
    ),
    true
  );
  assert.deepEqual(initial.manifest, initialSnapshot);
  assert.equal(Object.isFrozen(initial.manifest), true);
  assert.equal(Object.isFrozen(expanded.manifest), true);
  assert.equal(Object.isFrozen(expanded.manifest.expansionReceipts), true);

  const events = collector.allEvents();
  assert.deepEqual(events.map((event) => event.type), [
    "workspace.expansion_started",
    "workspace.expansion_completed"
  ]);
  assert.equal(events[0].payload.expansionId, expanded.expansionId);
  assert.deepEqual(events[1].payload.addedFiles, ["src/queue.ts"]);
  assert.deepEqual(events[1].payload.addedSymbols, ["LimitQueue"]);
  assert.equal(typeof events[1].payload.durationMs, "number");
  assert.deepEqual(events[1].payload.budget, expansionBudget);
  assert.equal(events.some((event) => event.type.startsWith("run.")), false);

  const repeated = await coordinator.expand(request);
  assert.deepEqual(repeated, {
    ...expanded,
    manifest: expanded.manifest,
    receipts: expanded.receipts
  });

  const queueSymbol = expanded.manifest.selectedSymbols.find((symbol) => symbol.name === "LimitQueue");
  const secondHopFinding = createVerifierExpansionFinding({
    findingId: "finding.missing-queue-state",
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    currentManifestHash: expanded.manifest.manifestHash,
    verifierFindingCode: "MISSING_DIRECT_DEPENDENCY",
    missingIdentifier: "QueueState",
    findingEvidence: { rule: "direct-import", file: "src/queue.ts" },
    parentSymbolId: queueSymbol.symbolId,
    candidatePaths: ["src/types.ts"]
  });
  const multiHop = await coordinator.expand({
    ...request,
    workspaceManifest: expanded.manifest,
    verifierFindings: [secondHopFinding]
  });
  assert.equal(multiHop.status, "rejected");
  assert.equal(multiHop.manifest, null);
  assert.equal(multiHop.diagnostics[0].code, "EXPANSION_MULTI_HOP_BLOCKED");
  assert.equal(expanded.manifest.selectedFiles.includes("src/types.ts"), false);

  const alreadyPresentFinding = createVerifierExpansionFinding({
    findingId: dependencyFinding.findingId,
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    currentManifestHash: expanded.manifest.manifestHash,
    verifierFindingCode: "MISSING_DIRECT_DEPENDENCY",
    missingIdentifier: "LimitQueue",
    findingEvidence: dependencyFinding.findingEvidence,
    parentSymbolId: initial.manifest.targetSymbol.symbolId,
    candidatePaths: ["src/queue.ts"]
  });
  const alreadyPresent = await coordinator.expand({
    ...request,
    workspaceManifest: expanded.manifest,
    verifierFindings: [alreadyPresentFinding]
  });
  assert.equal(alreadyPresent.status, "not_required");
  assert.equal(alreadyPresent.manifest, null);
  assert.equal(alreadyPresent.diagnostics[0].code, "EXPANSION_ALREADY_PRESENT");

  let rejectedCommitCount = 0;
  const fileBudgetExceeded = await coordinator.expand({
    ...request,
    commitManifest: async () => {
      rejectedCommitCount += 1;
      return { workspaceRevision: 99 };
    },
    expansionBudget: { ...expansionBudget, maxAddedFiles: 0 }
  });
  assert.equal(fileBudgetExceeded.status, "rejected");
  assert.equal(fileBudgetExceeded.manifest, null);
  assert.equal(fileBudgetExceeded.diagnostics[0].code, "EXPANSION_BUDGET_EXCEEDED");
  assert.equal(rejectedCommitCount, 0);
  assert.deepEqual(initial.manifest, initialSnapshot);

  const symbolBudgetExceeded = await coordinator.expand({
    ...request,
    expansionBudget: { ...expansionBudget, maxAddedSymbols: 0 }
  });
  assert.equal(symbolBudgetExceeded.status, "rejected");
  assert.equal(symbolBudgetExceeded.diagnostics[0].code, "EXPANSION_BUDGET_EXCEEDED");

  const testFinding = createVerifierExpansionFinding({
    findingId: "finding.missing-referencing-test",
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    currentManifestHash: initial.manifest.manifestHash,
    verifierFindingCode: "MISSING_REFERENCING_TEST",
    missingIdentifier: "test/limit.test.ts",
    findingEvidence: { rule: "referencing-test", symbol: "limitMap" },
    parentSymbolId: initial.manifest.targetSymbol.symbolId,
    candidatePaths: ["test/limit.test.ts"]
  });
  const testExpansion = await coordinator.expand({
    ...request,
    verifierFindings: [testFinding],
    expansionBudget: { ...expansionBudget, maxAddedSymbols: 0 }
  });
  assert.equal(testExpansion.status, "expanded");
  assert.deepEqual(testExpansion.benchmark.addedFiles, ["test/limit.test.ts"]);
  assert.deepEqual(testExpansion.benchmark.addedSymbols, []);
  assert.equal(testExpansion.receipts[0].expandedBecause, "MISSING_TEST");

  const roundBudget = await coordinator.expand({
    ...request,
    workspaceManifest: expanded.manifest,
    verifierFindings: [createVerifierExpansionFinding({
      findingId: testFinding.findingId,
      repositoryId: repository.repositoryId,
      commitSha: repository.commitSha,
      currentManifestHash: expanded.manifest.manifestHash,
      verifierFindingCode: "MISSING_REFERENCING_TEST",
      missingIdentifier: "test/limit.test.ts",
      findingEvidence: testFinding.findingEvidence,
      parentSymbolId: initial.manifest.targetSymbol.symbolId,
      candidatePaths: ["test/limit.test.ts"]
    })],
    expansionBudget: { ...expansionBudget, maxExpansionRounds: 1 }
  });
  assert.equal(roundBudget.status, "rejected");
  assert.equal(roundBudget.diagnostics[0].code, "EXPANSION_BUDGET_EXCEEDED");

  const forbidden = await coordinator.expand({
    ...request,
    commitManifest: async () => {
      rejectedCommitCount += 1;
      return { workspaceRevision: 99 };
    },
    authority: {
      readablePaths: ["src", "test"],
      forbiddenPaths: ["src/queue.ts", "secret"]
    }
  });
  assert.equal(forbidden.status, "rejected");
  assert.equal(forbidden.manifest, null);
  assert.equal(forbidden.diagnostics[0].code, "EXPANSION_FORBIDDEN_PATH");
  assert.equal(rejectedCommitCount, 0);
  assert.equal(JSON.stringify(forbidden).includes(root), false);

  const noVerifierTrigger = await coordinator.expand({
    ...request,
    verifierFindings: [{
      ...dependencyFinding,
      source: "planner"
    }]
  });
  assert.equal(noVerifierTrigger.status, "rejected");
  assert.equal(noVerifierTrigger.manifest, null);
  assert.equal(noVerifierTrigger.diagnostics[0].code, "EXPANSION_INVALID_PROVENANCE");

  const tamperedProvenance = await coordinator.expand({
    ...request,
    verifierFindings: [{
      ...dependencyFinding,
      currentManifestHash: hashCanonicalJson({ stale: true })
    }]
  });
  assert.equal(tamperedProvenance.status, "rejected");
  assert.equal(tamperedProvenance.manifest, null);
  assert.equal(tamperedProvenance.diagnostics[0].code, "EXPANSION_INVALID_PROVENANCE");

  const emptyFindings = await coordinator.expand({
    ...request,
    verifierFindings: []
  });
  assert.equal(emptyFindings.status, "not_required");
  assert.equal(emptyFindings.diagnostics[0].code, "EXPANSION_NOT_REQUIRED");

  const staleSnapshot = await coordinator.expand({
    ...request,
    repository: {
      ...repository,
      commitSha: "1123456789abcdef0123456789abcdef01234567"
    }
  });
  assert.equal(staleSnapshot.status, "rejected");
  assert.equal(staleSnapshot.diagnostics[0].code, "EXPANSION_INVALID_REQUEST");

  const commitOrder = [];
  const committed = await coordinator.expand({
    ...request,
    workspaceRevision: 7,
    commitManifest: async (manifest) => {
      commitOrder.push(`commit:${manifest.manifestHash}`);
      return { workspaceRevision: 8 };
    },
    eventEmitter: new RunEventEmitter({
      publish: async (event) => commitOrder.push(`event:${event.type}:${event.payload.workspaceRevision}`),
      subscribe: () => () => {}
    }, {
      runId: "run.expansion.commit-order",
      taskId: taskContract.taskId,
      workspaceId: "workspace.expansion.commit-order"
    }, () => 7)
  });
  assert.equal(committed.status, "expanded");
  assert.equal(commitOrder[0].startsWith("event:workspace.expansion_started:"), true);
  assert.equal(commitOrder[1], `commit:${committed.manifest.manifestHash}`);
  assert.equal(commitOrder[2].startsWith("event:workspace.expansion_completed:"), true);
  assert.equal(commitOrder[2].endsWith(":8"), true);

  const rejectedBus = new InMemoryRuntimeEventBus();
  const rejectedCollector = new InMemoryRuntimeEventCollector(rejectedBus);
  const rejectedEmitter = new RunEventEmitter(rejectedBus, {
    runId: "run.expansion.rejected",
    taskId: taskContract.taskId,
    workspaceId: "workspace.expansion.rejected"
  }, () => 0);
  await coordinator.expand({
    ...request,
    expansionBudget: { ...expansionBudget, maxAddedFiles: 0 },
    eventEmitter: rejectedEmitter
  });
  assert.deepEqual(rejectedCollector.allEvents().map((event) => event.type), [
    "workspace.expansion_started",
    "workspace.expansion_rejected"
  ]);
  assert.equal(
    rejectedCollector.allEvents().some((event) =>
      ["run.completed", "run.blocked", "run.failed"].includes(event.type)
    ),
    false
  );

  console.log(JSON.stringify({
    ok: true,
    decision: "adaptive_one_hop_expansion_ready",
    checks: [
      "verifier-only-trigger",
      "one-hop-expansion",
      "duplicate-prevention",
      "immutable-manifest",
      "expansion-receipts",
      "file-symbol-round-budgets",
      "forbidden-path",
      "already-present",
      "multi-hop-blocked",
      "determinism",
      "runtime-events",
      "terminal-event-isolation",
      "benchmark-deltas"
    ]
  }));

  await fs.rm(root, { recursive: true, force: true });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
