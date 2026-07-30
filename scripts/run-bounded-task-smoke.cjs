#!/usr/bin/env node

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const {
    createAcceptanceCriteriaContract,
    createPreventiveMinimalityPolicy,
    DeterministicDraftPrArtifactBuilder,
    DeterministicDraftPrArtifactValidator,
    hashCanonicalJson,
    InMemoryRuntimeEventBus,
    InMemoryRuntimeEventCollector,
    InMemoryRunController,
    InMemoryWorkspaceStore,
    runBoundedTask,
    verifyPatchDraftMutationV2,
    verifyBoundedTaskReceipt
  } = runtime;

  const roots = [];
  const checks = [];
  let firstGeneratedTraceId;
  const check = async (name, fn) => {
    process.stdout.write(`[run] ${name}\n`);
    await fn();
    checks.push(name);
    process.stdout.write(`[ok] ${name}\n`);
  };

  const assertEventBindings = (events, result, workspace) => {
    assert.equal(events.length, result.runtimeTrace.eventCount);
    assert.equal(events[0].sequence, 1);
    assert.deepEqual(events.map((event) => event.sequence), events.map((_, index) => index + 1));
    assert.equal(new Set(events.map((event) => event.runId)).size, 1);
    assert.equal(new Set(events.map((event) => event.taskId)).size, 1);
    assert.equal(new Set(events.map((event) => event.workspaceId)).size, 1);
    assert.equal(events[0].runId, workspace.runId);
    assert.equal(events[0].taskId, workspace.taskId);
    assert.equal(events[0].workspaceId, workspace.workspaceId);
    assert.equal(typeof result.eventTraceId, "string");
    assert.equal(new Set(events.map((event) => event.traceId)).size, 1);
    assert.equal(events[0].traceId, result.eventTraceId);
    const revisions = events.map((event) => event.workspaceRevision).filter((value) => value !== undefined);
    assert.equal(revisions.every((value, index) => index === 0 || value >= revisions[index - 1]), true);
    assert.equal(revisions.every((value) => value <= workspace.revision), true);
    assert.equal(result.runtimeTrace.lastSequence, events.at(-1).sequence);
    assert.equal(result.runtimeTrace.terminalEventType, events.at(-1).type);
  };

  const write = async (root, file, content) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
  };

  const contentHash = (content) => `sha256:${createHash("sha256").update(content).digest("hex")}`;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const defaultRunId = (input) => `run:${input.taskId}:${input.objectiveHash.slice(-12)}`;
  const executionBudget = (overrides = {}) => ({
    schemaVersion: "bounded.execution-budget/v1",
    maxRuntimeMs: 5_000,
    maxAgentIterations: 10,
    maxToolCalls: 20,
    maxChangedFiles: 10,
    maxChangedLines: 100,
    maxRemaskRounds: 5,
    maxContextExpansionRounds: 5,
    maxAdditionalContextTokens: 10_000,
    ...overrides
  });

  const fixture = async (mode = "approved") => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "bounded-task-"));
    roots.push(root);
    const files = {
      "src/service.ts": "export function compute(value: number): number { return value * 2; }\n",
      "tests/service.test.ts": "import { compute } from '../src/service.js';\nvoid compute(2);\n",
      "package.json": JSON.stringify({ type: "module" }, null, 2) + "\n"
    };
    for (const [file, content] of Object.entries(files)) await write(root, file, content);

    const objectiveHash = hashCanonicalJson({ task: "Update compute safely." });
    const authorityHash = hashCanonicalJson({ authority: "fixture" });
    const policyHash = hashCanonicalJson({ policy: "fixture" });
    const acceptanceCriteriaContract = createAcceptanceCriteriaContract({
      taskId: "task.gate2.fixture",
      objectiveHash,
      criteria: [{
        id: "service_test",
        description: "The service test remains required.",
        required: true,
        evidence: { kind: "test", commandId: "test.service" }
      }]
    });
    const minimalityPolicy = createPreventiveMinimalityPolicy({
      policyVersion: "1",
      policyId: "gate2.default",
      preferExistingCode: true,
      preferStandardLibrary: true,
      preferNativePlatform: true,
      preferInstalledDependencies: true,
      newDependencyRequiresJustification: true,
      newDependencyRequiresAlternatives: true,
      newAbstractionRequiresJustification: true,
      newAbstractionMinReuseSites: 2,
      unrequestedDependencyBehavior: "human_review",
      unrequestedAbstractionBehavior: "human_review",
      unrequestedRefactorBehavior: "replan",
      highRiskBehavior: "disabled",
      maxPlannedFiles: 3,
      maxNewDependencies: 0,
      maxNewAbstractions: 0
    });
    const initialEvidence = Object.entries(files)
      .filter(([file]) => file !== "package.json")
      .map(([file, content]) => ({
        path: file,
        source: "gate2_fixture",
        content,
        contentHash: contentHash(content),
        byteLength: Buffer.byteLength(content),
        estimatedTokens: Math.ceil(content.length / 4),
        matchedSymbols: file === "src/service.ts" ? ["compute"] : []
      }));

    const plannerProposalCore = {
      proposalVersion: "1",
      taskId: "task.gate2.fixture",
      objectiveHash,
      acceptanceContractHash: acceptanceCriteriaContract.contractHash,
      authorityHash,
      policyHash,
      seedFiles: ["src/service.ts"],
      seedRationales: [{
        path: "src/service.ts",
        reasonHash: hashCanonicalJson({ reason: "Existing implementation boundary." })
      }],
      requiredSymbols: ["compute"],
      requiredTestFiles: ["tests/service.test.ts"],
      maxExpansionAttempts: 1
    };
    const plannerProposal = {
      ...plannerProposalCore,
      proposalHash: hashCanonicalJson(plannerProposalCore)
    };

    const input = {
      repositoryPath: root,
      taskId: "task.gate2.fixture",
      objectiveHash,
      acceptanceCriteriaContract,
      authorityHash,
      policyHash,
      proposalLimits: {
        maxSeedFiles: 1,
        maxRequiredSymbols: 1,
        maxRequiredTests: 1,
        maxExpansionAttempts: 1
      },
      minimalityPolicy,
      allowedChangeFiles: ["src/service.ts"],
      forbiddenFiles: ["package.json"],
      taskContext: { task: "Update compute safely." },
      initialEvidence,
      authorityPresent: true,
      policyPresent: true,
      hardTotalBudgetTokens: 4000,
      plannerMinimalityProvider: async () => ({
        proposal: plannerProposal,
        minimalityPlan: {
          planVersion: "1",
          riskClass: "low",
          taskExplicitlyRequestsRefactor: false,
          plannedFiles: [{ path: "src/service.ts", changeKind: "bugfix", requested: true, justification: null }],
          newDependencies: [],
          newAbstractions: []
        }
      }),
      contextRequestProvider: async () => ({ requestedFiles: [], requiredSymbols: [], reason: "unused" }),
      coderProvider: async () => mode === "blocked"
        ? {
            role: "coder",
            target: "patchDraft",
            summary: "Unsafe out-of-scope patch.",
            claims: [{ type: "patch_draft", file: "package.json", description: "Change package metadata.", proposedPatch: "{}" }],
            touchedFiles: ["package.json"],
            confidence: 0.9
          }
        : {
            role: "coder",
            target: "patchDraft",
            summary: "Update compute implementation.",
            claims: [{ type: "patch_draft", file: "src/service.ts", description: "Adjust compute behavior.", proposedPatch: "export function compute(value: number): number { return value * 3; }" }],
            touchedFiles: ["src/service.ts"],
            confidence: 0.9
          }
    };

    input.shadowObservation = {
      observationVersion: "1",
      runId: `run:${mode}`,
      traceHash: objectiveHash,
      riskLevel: "low",
      riskScore: 0,
      confidenceScore: 1,
      findings: [{ code: "fixture_observed", severity: "info", message: "Fixture observer finding.", evidenceEventIds: [], evidenceFilePaths: [], evidenceTraceFindingCodes: [] }],
      observedScopeDrift: false,
      observedPlanPatchMismatch: false,
      observedRepairLoop: false,
      observedSuspiciousRoleBehavior: false,
      observedEvidenceConflict: false,
      recommendation: "continue",
      rationaleCodes: ["fixture"],
      observationHash: hashCanonicalJson({ observation: mode })
    };

    if (mode === "applied") {
      input.applyExecutor = async ({ signal }) => {
        assert.equal(signal instanceof AbortSignal, true);
        assert.equal(signal.aborted, false);
        return {
          decision: "apply_completed",
          route: "contract_approved",
          receiptHash: hashCanonicalJson({ apply: "approved" })
        };
      };
    }
    return input;
  };

  try {
    await check("canonical runtime exports runBoundedTask", async () => {
      assert.equal(typeof runBoundedTask, "function");
      assert.equal(typeof verifyBoundedTaskReceipt, "function");
    });

    await check("verified draft flow completes through verifier v2 with hash-linked receipt", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({ ...(await fixture("approved")), workspaceStore, eventBus });
      assert.equal(result.decision, "bounded_task_completed", JSON.stringify(result));
      assert.equal(result.route, "verified_draft_ready");
      assert.equal(result.summary.verifierCalled, true);
      assert.equal(result.verifierResult.version, "deterministic-verifier/v2");
      assert.equal(result.summary.applyCalled, false);
      assert.equal(verifyBoundedTaskReceipt(result.receipt), true);
      assert.equal(typeof result.workspaceId, "string");
      assert.equal(typeof result.workspaceRevision, "number");
      const workspace = await workspaceStore.load(result.workspaceId);
      assert.equal(workspace.status, "completed");
      assert.equal(workspace.evidence.length, 2);
      assert.equal(workspace.mutations.length, 1);
      assert.equal(workspace.observations.length, 1);
      assert.equal(workspace.verificationResults.length, 1);
      assert.equal(workspace.governanceDecisions.length, 1);
      assert.equal(workspace.revision, result.workspaceRevision);
      const events = collector.allEvents();
      assertEventBindings(events, result, workspace);
      assert.deepEqual(events.slice(0, 3).map((event) => event.type), ["run.started", "workspace.created", "workspace.status_changed"]);
      assert.equal(events.some((event) => event.type === "mutation.proposed"), true);
      assert.equal(events.some((event) => event.type === "observer.finding_recorded"), true);
      assert.equal(events.some((event) => event.type === "verifier.completed"), true);
      assert.equal(events.some((event) => event.type === "governance.decided"), true);
      assert.equal(events.some((event) => event.type === "artifact.created"), true);
      assert.equal(events.filter((event) => event.type === "run.completed").length, 1);
      firstGeneratedTraceId = result.eventTraceId;
      assert.equal(result.runControl.aborted, false);
      assert.equal(result.executionBudget.exceeded, false);
      assert.equal(workspace.executionBudget.exceeded, false);
      assert.equal(events.some((event) => event.type === "budget.updated"), true);
    });

    await check("eligible run publishes validated draft PR artifact before terminal event", async () => {
      const input = await fixture("approved");
      delete input.shadowObservation;
      const receiptCore = {
        filePath: "src/service.ts",
        reasonCode: "DECLARATION",
        parentSelection: "symbol:compute",
        selectionDepth: 0,
        symbolIds: ["symbol:compute"]
      };
      const receiptHash = hashCanonicalJson(receiptCore);
      const manifestCore = {
        schemaVersion: "bounded.e-lite-workspace/v1",
        builderVersion: "bounded.e-lite-workspace-builder/v1",
        repositoryId: "repository.draft-pr.fixture",
        commitSha: "fixture-commit",
        taskId: input.taskId,
        objectiveHash: input.objectiveHash,
        targetSymbol: {
          symbolId: "symbol:compute",
          repositoryId: "repository.draft-pr.fixture",
          commitSha: "fixture-commit",
          name: "compute",
          kind: "function",
          filePath: "src/service.ts",
          startLine: 1,
          endLine: 1,
          declarationHash: hashCanonicalJson({ symbol: "compute" })
        },
        selectedFiles: ["src/service.ts"],
        selectedSymbols: [{
          symbolId: "symbol:compute",
          repositoryId: "repository.draft-pr.fixture",
          commitSha: "fixture-commit",
          name: "compute",
          kind: "function",
          filePath: "src/service.ts",
          startLine: 1,
          endLine: 1,
          declarationHash: hashCanonicalJson({ symbol: "compute" })
        }],
        selectedTests: [],
        workspaceSummary: { files: ["src/service.ts"], symbols: ["compute@src/service.ts"], dependencyChain: [], tests: [] },
        evidenceReceipts: [{
          receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash }),
          ...receiptCore,
          receiptHash
        }],
        evidenceGraph: [],
        excludedCandidates: [],
        diagnostics: [],
        authority: {
          readablePaths: ["src/service.ts"],
          forbiddenPaths: ["package.json"],
          changeAuthoritySource: "task_contract",
          taskAllowedChangeFilesHash: hashCanonicalJson(["src/service.ts"])
        },
        budget: { maxFiles: 2, maxSymbols: 2, maxEvidenceEdges: 2 },
        executionBudgetHash: hashCanonicalJson(executionBudget()),
        repositorySourceFileCount: 2,
        workspaceCompressionRatio: 0.5
      };
      const manifest = { ...manifestCore, manifestHash: hashCanonicalJson(manifestCore) };
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const validator = new DeterministicDraftPrArtifactValidator();
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        eventBus,
        draftPrArtifact: {
          builder: new DeterministicDraftPrArtifactBuilder(),
          validator,
          repository: {
            repositoryId: "repository.draft-pr.fixture",
            commitSha: "fixture-commit"
          },
          initialWorkspaceManifest: manifest,
          taskSummary: "Improve compute safety",
          primaryTarget: "compute",
          changeDetails: {
            "src/service.ts": {
              changeType: "modified",
              addedLines: 1,
              removedLines: 1
            }
          }
        }
      });
      assert.equal(result.decision, "bounded_task_completed", JSON.stringify(result));
      assert.equal(typeof result.draftPrArtifact.artifactId, "string");
      assert.equal(result.draftPrArtifact.authorityCompliance, "pass");
      assert.equal(validator.validate(result.draftPrArtifactPackage).valid, true);
      const events = collector.allEvents();
      const started = events.findIndex((event) => event.type === "artifact.draft_pr_started");
      const completed = events.findIndex((event) => event.type === "artifact.draft_pr_completed");
      const terminal = events.findIndex((event) => event.type === "run.completed");
      assert.equal(started >= 0 && completed > started && terminal > completed, true);
      assert.equal(events[completed].payload.artifactId, result.draftPrArtifact.artifactId);
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);

      const rejectedBus = new InMemoryRuntimeEventBus();
      const rejectedCollector = new InMemoryRuntimeEventCollector(rejectedBus);
      const rejected = await runBoundedTask({
        ...(await fixture("blocked")),
        eventBus: rejectedBus,
        draftPrArtifact: {
          builder: new DeterministicDraftPrArtifactBuilder(),
          validator,
          repository: {
            repositoryId: "repository.draft-pr.fixture",
            commitSha: "fixture-commit"
          },
          initialWorkspaceManifest: manifest,
          taskSummary: "Unsafe package change",
          primaryTarget: "package"
        }
      });
      assert.equal(rejected.draftPrArtifact, undefined);
      assert.equal(rejectedCollector.allEvents().some((event) =>
        event.type === "artifact.draft_pr_rejected" &&
        event.payload.failureCode === "DRAFT_PR_FINAL_VERIFICATION_REQUIRED"
      ), true);
      assert.equal(rejectedCollector.allEvents().some((event) =>
        event.type === "artifact.draft_pr_completed"
      ), false);

      const reviewInput = await fixture("approved");
      delete reviewInput.shadowObservation;
      reviewInput.verifierExecutor = async (verificationInput) => {
        const canonical = await verifyPatchDraftMutationV2(verificationInput);
        return {
          ...canonical,
          ok: false,
          decision: "needs_review",
          issues: [{
            ruleId: "DV2_LOW_CONFIDENCE",
            severity: "review",
            disposition: "needs_review",
            message: "Human review is required."
          }]
        };
      };
      const reviewResult = await runBoundedTask({
        ...reviewInput,
        draftPrArtifact: {
          builder: new DeterministicDraftPrArtifactBuilder(),
          validator,
          repository: {
            repositoryId: "repository.draft-pr.fixture",
            commitSha: "fixture-commit"
          },
          initialWorkspaceManifest: manifest,
          taskSummary: "Review compute safety",
          primaryTarget: "compute"
        }
      });
      assert.equal(reviewResult.decision, "bounded_task_stopped");
      assert.equal(reviewResult.draftPrArtifact.verifierStatus, "needs_human_review");
      assert.equal(reviewResult.draftPrArtifactPackage.governance.outcome, "needs_human_review");
      assert.equal(
        reviewResult.draftPrArtifact.body.includes("This draft requires human review before merge."),
        true
      );

      const budgetBus = new InMemoryRuntimeEventBus();
      const budgetCollector = new InMemoryRuntimeEventCollector(budgetBus);
      const budgetResult = await runBoundedTask({
        ...(await fixture("approved")),
        eventBus: budgetBus,
        executionBudget: executionBudget({ maxAgentIterations: 0 }),
        draftPrArtifact: {
          builder: new DeterministicDraftPrArtifactBuilder(),
          validator,
          repository: {
            repositoryId: "repository.draft-pr.fixture",
            commitSha: "fixture-commit"
          },
          initialWorkspaceManifest: manifest,
          taskSummary: "Budget blocked change",
          primaryTarget: "compute"
        }
      });
      assert.equal(budgetResult.draftPrArtifact, undefined);
      assert.equal(budgetCollector.allEvents().some((event) =>
        event.type === "artifact.draft_pr_started" ||
        event.type === "artifact.draft_pr_completed"
      ), false);
    });

    await check("verifier v2 stable rule blocks forbidden coder mutation", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({ ...(await fixture("blocked")), workspaceStore, eventBus });
      assert.equal(result.decision, "bounded_task_invalid", JSON.stringify(result));
      assert.equal(result.route, "human_review_required");
      assert.equal(result.failure.stage, "verification");
      assert.equal(result.failure.code, "dv2_allowlist_violation");
      assert.equal(result.failure.details.ruleId, "DV2_ALLOWLIST_VIOLATION");
      assert.equal(result.verifierResult.version, "deterministic-verifier/v2");
      assert.equal(result.receipt, null);
      const workspace = await workspaceStore.load(result.workspaceId);
      assert.equal(workspace.status, "needs_human_review");
      assert.equal(workspace.mutations.length, 1);
      assert.equal(workspace.observations.length, 1);
      assert.equal(workspace.verificationResults.length, 1);
      assert.equal(workspace.governanceDecisions.length, 1);
      assert.equal(workspace.revision, result.workspaceRevision);
      const events = collector.allEvents();
      assertEventBindings(events, result, workspace);
      assert.equal(events.some((event) => event.type === "mutation.rejected"), true);
      assert.equal(events.some((event) => event.type === "artifact.created"), false);
      assert.equal(events.some((event) => event.type === "run.completed"), false);
      assert.equal(events.filter((event) => event.type === "run.blocked").length, 1);
    });

    await check("approved apply executor produces applied receipt", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({ ...(await fixture("applied")), workspaceStore, eventBus });
      assert.equal(result.decision, "bounded_task_completed", JSON.stringify(result));
      assert.equal(result.route, "contract_approved");
      assert.equal(result.receipt.outcome, "applied_and_validated");
      assert.equal(result.summary.applyCalled, true);
      assert.equal(result.verifierResult.version, "deterministic-verifier/v2");
      assert.equal(verifyBoundedTaskReceipt(result.receipt), true);
      const workspace = await workspaceStore.load(result.workspaceId);
      assert.equal(workspace.status, "completed");
      assert.equal(workspace.revision, result.workspaceRevision);
      assertEventBindings(collector.allEvents(), result, workspace);
      assert.notEqual(result.eventTraceId, firstGeneratedTraceId);
    });

    await check("recorded remask lifecycle publishes requested and completed in order", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({
        ...(await fixture("approved")),
        workspaceStore,
        eventBus,
        remaskRecord: { reasonCodes: ["fixture_remask"], affectedRegions: ["patchDraft"], attempt: 1 }
      });
      const workspace = await workspaceStore.load(result.workspaceId);
      const events = collector.allEvents();
      assertEventBindings(events, result, workspace);
      const requestedIndex = events.findIndex((event) => event.type === "remask.requested");
      const completedIndex = events.findIndex((event) => event.type === "remask.completed");
      assert.equal(requestedIndex > -1, true);
      assert.equal(completedIndex > requestedIndex, true);
      assert.equal(events[requestedIndex].payload.remaskId, events[completedIndex].payload.remaskId);
      assert.deepEqual(events[requestedIndex].payload.reasonCodes, ["fixture_remask"]);
      assert.deepEqual(events[requestedIndex].payload.affectedRegions, ["patchDraft"]);
      assert.equal(events[completedIndex].payload.relatedMutationId, events.find((event) => event.type === "mutation.proposed").payload.mutationId);
    });

    await check("critical event subscriber failure is stable and non-recursive", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const input = await fixture("approved");
      const runController = new InMemoryRunController("run.critical-subscriber");
      let cleanupCalls = 0;
      runController.registerCleanup(() => {
        cleanupCalls += 1;
      }, { name: "critical-event-cleanup" });
      const attemptedTypes = [];
      eventBus.subscribe((event) => {
        attemptedTypes.push(event.type);
        throw new Error("raw subscriber detail");
      }, { critical: true, name: "critical-fixture" });
      const workspaceId = "workspace.critical-subscriber";
      await assert.rejects(
        runBoundedTask({
          ...input,
          workspaceStore,
          workspaceId,
          runId: "run.critical-subscriber",
          eventBus,
          runController
        }),
        (error) => {
          assert.equal(error.code, "RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED");
          assert.equal(error.subscriberName, "critical-fixture");
          assert.equal(error.eventType, "run.started");
          assert.equal(error.workspaceCommitted, true);
          assert.equal(error.message.includes("raw subscriber detail"), false);
          return true;
        }
      );
      assert.deepEqual(attemptedTypes, ["run.started"]);
      assert.equal(attemptedTypes.includes("run.failed"), false);
      assert.equal(runController.abortReason.code, "RUN_CRITICAL_EVENT_SUBSCRIBER_FAILED");
      assert.equal(runController.abortReason.subscriberName, "critical-fixture");
      assert.equal(cleanupCalls, 1);
      const committedWorkspace = await workspaceStore.load(workspaceId);
      assert.equal(committedWorkspace.status, "created");
      assert.equal(committedWorkspace.revision, 0);
    });

    await check("timeout aborts before mutation and suppresses artifact", async () => {
      const input = await fixture("approved");
      const originalProvider = input.plannerMinimalityProvider;
      input.plannerMinimalityProvider = async (...args) => {
        await delay(30);
        return originalProvider(...args);
      };
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({ ...input, workspaceStore, eventBus, timeoutMs: 5 });
      assert.equal(result.decision, "bounded_task_stopped");
      assert.equal(result.failure.code, "run_aborted");
      assert.equal(result.runControl.aborted, true);
      assert.equal(result.runControl.abortCode, "RUN_TIMEOUT_EXCEEDED");
      assert.equal(result.runControl.cleanupAttempted, 2);
      const workspace = await workspaceStore.load(result.workspaceId);
      assert.equal(workspace.status, "terminated");
      assert.equal(workspace.mutations.length, 0);
      assert.equal(workspace.revision, result.workspaceRevision);
      const events = collector.allEvents();
      assertEventBindings(events, result, workspace);
      assert.equal(events.some((event) => event.type === "artifact.created"), false);
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);
      assert.equal(events.at(-1).type, "run.failed");
      assert.equal(events.findIndex((event) => event.type === "workspace.status_changed" && event.payload.to === "terminated") < events.length - 1, true);
      await delay(35);
    });

    await check("non-positive timeout is rejected before workspace creation", async () => {
      const input = await fixture("approved");
      const workspaceStore = new InMemoryWorkspaceStore();
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        timeoutMs: 0
      });
      assert.equal(result.decision, "bounded_task_invalid");
      assert.equal(result.failure.code, "bounded_task_input_invalid");
      await assert.rejects(
        workspaceStore.load(`workspace:${input.taskId}:${input.objectiveHash.slice(-12)}`),
        (error) => error.code === "WORKSPACE_NOT_FOUND"
      );
    });

    await check("external signal aborts run and listener is removed after success", async () => {
      const cancelledInput = await fixture("approved");
      const originalProvider = cancelledInput.plannerMinimalityProvider;
      cancelledInput.plannerMinimalityProvider = async (...args) => {
        await delay(30);
        return originalProvider(...args);
      };
      const external = new AbortController();
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      setTimeout(() => external.abort(), 5);
      const cancelled = await runBoundedTask({
        ...cancelledInput,
        workspaceStore,
        eventBus,
        abortSignal: external.signal
      });
      assert.equal(cancelled.runControl.abortCode, "RUN_CANCELLED_BY_USER");
      assert.equal(cancelled.runControl.aborted, true);
      assert.equal((await workspaceStore.load(cancelled.workspaceId)).mutations.length, 0);
      assert.equal(eventBus.failures().length, 0);
      await delay(35);

      const successInput = await fixture("approved");
      const successExternal = new AbortController();
      const successController = new InMemoryRunController(defaultRunId(successInput));
      const success = await runBoundedTask({
        ...successInput,
        runController: successController,
        abortSignal: successExternal.signal
      });
      assert.equal(success.runControl.aborted, false);
      assert.equal(success.runControl.cleanupAttempted, 2);
      successExternal.abort();
      assert.equal(successController.aborted, false);
    });

    await check("pre-aborted external signal creates only terminal diagnostics", async () => {
      const input = await fixture("approved");
      const external = new AbortController();
      external.abort();
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        eventBus,
        abortSignal: external.signal
      });
      const workspace = await workspaceStore.load(result.workspaceId);
      const events = collector.allEvents();
      assert.equal(result.runControl.abortCode, "RUN_CANCELLED_BY_USER");
      assert.equal(workspace.status, "terminated");
      assert.equal(workspace.evidence.length, 0);
      assert.equal(workspace.mutations.length, 0);
      assert.equal(events.some((event) => event.type === "agent.started"), false);
      assert.equal(events.some((event) => event.type === "artifact.created"), false);
      assert.equal(events.at(-1).type, "run.failed");
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);
    });

    await check("governance terminate prevents remask apply and artifact", async () => {
      const input = await fixture("applied");
      let applyCalls = 0;
      input.applyExecutor = async () => {
        applyCalls += 1;
        return {
          decision: "apply_completed",
          route: "contract_approved",
          receiptHash: hashCanonicalJson({ apply: "should-not-run" })
        };
      };
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        eventBus,
        governanceDecision: {
          decision: "terminate",
          decisionId: "governance.terminate.fixture",
          reasonCodes: ["fixture_terminate"]
        },
        remaskRecord: { reasonCodes: ["should_not_remask"], affectedRegions: ["patchDraft"] }
      });
      const workspace = await workspaceStore.load(result.workspaceId);
      const events = collector.allEvents();
      assertEventBindings(events, result, workspace);
      assert.equal(result.runControl.abortCode, "RUN_TERMINATED_BY_GOVERNANCE");
      assert.equal(workspace.status, "terminated");
      assert.equal(workspace.remaskRequests.length, 0);
      assert.equal(applyCalls, 0);
      assert.equal(events.some((event) => event.type === "remask.requested"), false);
      assert.equal(events.some((event) => event.type === "artifact.created"), false);
      assert.equal(events.at(-1).type, "run.failed");
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);
      assert.equal(workspace.revision, result.workspaceRevision);
    });

    await check("cleanup failure is reported and remaining cleanups continue", async () => {
      const input = await fixture("approved");
      const cleanupOrder = [];
      const runController = new InMemoryRunController(defaultRunId(input));
      runController.registerCleanup(() => cleanupOrder.push("first"), { name: "first" });
      runController.registerCleanup(() => {
        cleanupOrder.push("critical");
        throw new Error("cleanup fixture failure");
      }, { name: "critical", critical: true });
      runController.registerCleanup(() => cleanupOrder.push("last"), { name: "last" });
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({ ...input, runController, eventBus });
      assert.deepEqual(cleanupOrder, ["last", "critical", "first"]);
      assert.equal(result.runControl.cleanupAttempted, 4);
      assert.equal(result.runControl.cleanupFailed, 1);
      assert.equal(result.runControl.aborted, true);
      assert.equal(result.runControl.abortCode, "RUN_INTERNAL_FAILURE");
      assert.equal(result.receipt, null);
      assert.equal(collector.allEvents().some((event) => event.type === "artifact.created"), false);
      assert.equal(collector.allEvents().at(-1).type, "run.failed");
      const report = await runController.cleanup();
      assert.equal(report.entries.find((entry) => entry.name === "critical").critical, true);
      assert.equal(report.entries.find((entry) => entry.name === "critical").success, false);
    });

    await check("successful timeout timer is cleared during cleanup", async () => {
      const input = await fixture("approved");
      const runController = new InMemoryRunController(defaultRunId(input));
      const result = await runBoundedTask({ ...input, runController, timeoutMs: 50 });
      assert.equal(result.runControl.aborted, false);
      assert.equal(result.runControl.cleanupAttempted, 2);
      await delay(60);
      assert.equal(runController.aborted, false);
    });

    await check("explicit execution budget completes and returns immutable summary", async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({
        ...(await fixture("approved")),
        workspaceStore,
        eventBus,
        executionBudget: executionBudget()
      });
      const workspace = await workspaceStore.load(result.workspaceId);
      const events = collector.allEvents();
      assert.equal(result.decision, "bounded_task_completed");
      assert.equal(result.executionBudget.exceeded, false);
      assert.equal(result.executionBudget.consumed.iterations, 2);
      assert.equal(result.executionBudget.consumed.changedFiles, 1);
      assert.equal(Object.isFrozen(result.executionBudget), true);
      assert.equal(workspace.executionBudget.consumed.iterations, 2);
      assert.equal(events.some((event) => event.type === "budget.updated"), true);
      assert.equal(events.some((event) => event.type === "budget.exceeded"), false);
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);
    });

    const assertBudgetAbort = async ({
      name,
      input,
      budget,
      code,
      budgetType,
      assertWorkspace
    }) => check(name, async () => {
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        eventBus,
        executionBudget: budget
      });
      const workspace = await workspaceStore.load(result.workspaceId);
      const events = collector.allEvents();
      assert.equal(result.decision, "bounded_task_stopped", JSON.stringify(result));
      assert.equal(result.failure.code, code);
      assert.equal(result.runControl.aborted, true);
      assert.equal(result.runControl.abortCode, "RUN_BUDGET_EXCEEDED");
      assert.equal(result.executionBudget.exceeded, true);
      assert.equal(result.executionBudget.exceededState.budgetType, budgetType);
      assert.equal(workspace.executionBudget.exceeded, true);
      assert.equal(workspace.status, "terminated");
      assert.equal(events.some((event) => event.type === "budget.exceeded" && event.payload.failureCode === code), true);
      assert.equal(events.some((event) => event.type === "artifact.created"), false);
      assert.equal(events.filter((event) => ["run.completed", "run.blocked", "run.failed"].includes(event.type)).length, 1);
      assert.equal(events.at(-1).type, "run.failed");
      assert.equal(workspace.revision, result.workspaceRevision);
      if (assertWorkspace) assertWorkspace(workspace, events);
    });

    await assertBudgetAbort({
      name: "iteration budget aborts before agent execution",
      input: await fixture("approved"),
      budget: executionBudget({ maxAgentIterations: 0 }),
      code: "BUDGET_ITERATION_EXCEEDED",
      budgetType: "agentIterations",
      assertWorkspace: (workspace, events) => {
        assert.equal(workspace.mutations.length, 0);
        assert.equal(events.some((event) => event.type === "agent.started"), false);
      }
    });

    await assertBudgetAbort({
      name: "tool-call budget aborts before provider execution",
      input: await fixture("approved"),
      budget: executionBudget({ maxToolCalls: 0 }),
      code: "BUDGET_TOOL_CALL_EXCEEDED",
      budgetType: "toolCalls",
      assertWorkspace: (workspace) => assert.equal(workspace.mutations.length, 0)
    });

    await assertBudgetAbort({
      name: "changed-file budget aborts before mutation commit",
      input: await fixture("approved"),
      budget: executionBudget({ maxChangedFiles: 0 }),
      code: "BUDGET_CHANGED_FILES_EXCEEDED",
      budgetType: "changedFiles",
      assertWorkspace: (workspace, events) => {
        assert.equal(workspace.mutations.length, 0);
        assert.equal(events.some((event) => event.type === "mutation.proposed"), false);
      }
    });

    await assertBudgetAbort({
      name: "changed-line budget aborts before mutation commit",
      input: await fixture("approved"),
      budget: executionBudget({ maxChangedLines: 0 }),
      code: "BUDGET_CHANGED_LINES_EXCEEDED",
      budgetType: "changedLines",
      assertWorkspace: (workspace) => assert.equal(workspace.mutations.length, 0)
    });

    await assertBudgetAbort({
      name: "remask budget aborts before remask record",
      input: {
        ...(await fixture("approved")),
        remaskRecord: { reasonCodes: ["budget"], affectedRegions: ["patchDraft"], attempt: 1 }
      },
      budget: executionBudget({ maxRemaskRounds: 0 }),
      code: "BUDGET_REMASK_EXCEEDED",
      budgetType: "remaskRounds",
      assertWorkspace: (workspace, events) => {
        assert.equal(workspace.remaskRequests.length, 0);
        assert.equal(events.some((event) => event.type === "remask.requested"), false);
      }
    });

    const contextLimitedInput = await fixture("approved");
    contextLimitedInput.initialEvidence = [];
    await assertBudgetAbort({
      name: "context expansion budget aborts before expansion provider call",
      input: contextLimitedInput,
      budget: executionBudget({ maxContextExpansionRounds: 0 }),
      code: "BUDGET_CONTEXT_EXPANSION_EXCEEDED",
      budgetType: "contextExpansionRounds",
      assertWorkspace: (workspace) => assert.equal(workspace.mutations.length, 0)
    });

    const runtimeLimitedInput = await fixture("approved");
    const runtimeLimitedProvider = runtimeLimitedInput.plannerMinimalityProvider;
    runtimeLimitedInput.plannerMinimalityProvider = async (...args) => {
      await delay(20);
      return runtimeLimitedProvider(...args);
    };
    await assertBudgetAbort({
      name: "runtime budget aborts an in-flight provider without artifact",
      input: runtimeLimitedInput,
      budget: executionBudget({ maxRuntimeMs: 5 }),
      code: "BUDGET_RUNTIME_EXCEEDED",
      budgetType: "runtime",
      assertWorkspace: (workspace) => assert.equal(workspace.mutations.length, 0)
    });

    await check("adaptive expansion commits before one controlled retry and final artifact", async () => {
      const input = await fixture("approved");
      delete input.shadowObservation;
      const workspaceStore = new InMemoryWorkspaceStore();
      const eventBus = new InMemoryRuntimeEventBus();
      const collector = new InMemoryRuntimeEventCollector(eventBus);
      let coderCalls = 0;
      const originalCoder = input.coderProvider;
      input.coderProvider = async (...args) => {
        coderCalls += 1;
        return originalCoder(...args);
      };
      const adaptiveReceiptHash = hashCanonicalJson({
        filePath: "src/service.ts",
        reasonCode: "DECLARATION",
        parentSelection: "symbol:compute",
        selectionDepth: 0,
        symbolIds: ["symbol:compute"]
      });
      const initialManifest = {
        repositoryId: "repository.adaptive.fixture",
        commitSha: "fixture-commit",
        manifestHash: hashCanonicalJson({ manifest: "initial" }),
        selectedFiles: ["src/service.ts"],
        selectedSymbols: [{ symbolId: "symbol:compute", name: "compute", filePath: "src/service.ts" }],
        selectedTests: [],
        evidenceReceipts: [{
          receiptId: hashCanonicalJson({ type: "workspace-selection", receiptHash: adaptiveReceiptHash }),
          filePath: "src/service.ts",
          reasonCode: "DECLARATION",
          parentSelection: "symbol:compute",
          selectionDepth: 0,
          symbolIds: ["symbol:compute"],
          receiptHash: adaptiveReceiptHash
        }],
        evidenceGraph: [],
        targetSymbol: { symbolId: "symbol:compute", name: "compute" },
        authority: { forbiddenPaths: [], readablePaths: ["src/service.ts"] },
        workspaceSummary: { files: ["src/service.ts"], symbols: [], dependencyChain: [], tests: [] },
        repositorySourceFileCount: 2,
        workspaceCompressionRatio: 0.5
      };
      let verifierCalls = 0;
      input.verifierExecutor = async (verificationInput) => {
        verifierCalls += 1;
        const canonical = await verifyPatchDraftMutationV2(verificationInput);
        if (verifierCalls === 2) return canonical;
        return {
          ...canonical,
          ok: false,
          decision: "needs_review",
          issues: [{
            ruleId: "DV2_PATH_MISSING",
            severity: "review",
            disposition: "needs_review",
            message: "Direct dependency context is missing."
          }],
          expansionFindings: [{
            findingId: "finding:missing-dependency",
            verifierFindingCode: "MISSING_DIRECT_DEPENDENCY",
            candidatePaths: ["src/multiplier.ts"]
          }]
        };
      };
      input.adaptiveExpansion = {
        maxRetries: 1,
        workspaceManifest: initialManifest,
        repository: {
          repositoryId: "repository.adaptive.fixture",
          commitSha: "fixture-commit",
          rootPath: input.repositoryPath
        },
        resolver: {},
        authority: { readablePaths: ["src"], forbiddenPaths: [] },
        expansionBudget: { maxExpansionRounds: 1, maxAddedFiles: 1, maxAddedSymbols: 1 },
        coordinator: {
          expand: async (request) => {
            const expansionId = hashCanonicalJson({ expansion: request.workspaceManifest.manifestHash });
            await request.eventEmitter.emit("workspace.expansion_started", {
              expansionId,
              trigger: "finding:missing-dependency",
              addedFiles: [],
              addedSymbols: [],
              durationMs: 0,
              budget: request.expansionBudget,
              workspaceRevision: request.workspaceRevision,
              manifestHash: request.workspaceManifest.manifestHash
            });
            const manifest = {
              ...request.workspaceManifest,
              selectedFiles: ["src/multiplier.ts", "src/service.ts"],
              manifestHash: hashCanonicalJson({ manifest: "expanded" }),
              previousManifestHash: request.workspaceManifest.manifestHash,
              expansionId,
              expansionRound: 1,
              expansionReceipts: [{
                addedFile: "src/multiplier.ts",
                addedSymbolIds: ["symbol:multiply"]
              }]
            };
            const committed = await request.commitManifest(manifest);
            await request.eventEmitter.emit("workspace.expansion_completed", {
              expansionId,
              trigger: "finding:missing-dependency",
              addedFiles: ["src/multiplier.ts"],
              addedSymbols: ["multiply"],
              durationMs: 0,
              budget: request.expansionBudget,
              workspaceRevision: committed.workspaceRevision,
              manifestHash: manifest.manifestHash
            }, { workspaceRevision: committed.workspaceRevision });
            return {
              status: "expanded",
              manifest,
              previousManifestHash: request.workspaceManifest.manifestHash,
              expansionId,
              receipts: [],
              diagnostics: [],
              benchmark: {
                expansionRounds: 1,
                addedFiles: ["src/multiplier.ts"],
                addedSymbols: ["multiply"],
                initialCompression: 0.5,
                finalCompression: 1,
                expansionReasons: ["MISSING_DIRECT_DEPENDENCY"]
              }
            };
          }
        }
      };
      input.draftPrArtifact = {
        builder: new DeterministicDraftPrArtifactBuilder(),
        validator: new DeterministicDraftPrArtifactValidator(),
        repository: {
          repositoryId: "repository.adaptive.fixture",
          commitSha: "fixture-commit"
        },
        initialWorkspaceManifest: initialManifest,
        taskSummary: "Improve compute with bounded context",
        primaryTarget: "compute"
      };
      const result = await runBoundedTask({
        ...input,
        workspaceStore,
        eventBus,
        executionBudget: executionBudget()
      });
      assert.equal(result.decision, "bounded_task_completed", JSON.stringify(result));
      assert.equal(coderCalls, 2);
      assert.equal(verifierCalls, 2);
      assert.equal(result.adaptiveExpansion.attempted, true);
      assert.equal(result.adaptiveExpansion.completed, true);
      assert.equal(result.adaptiveExpansion.retryCount, 1);
      assert.equal(result.draftPrArtifact.workspaceManifestHash, result.adaptiveExpansion.finalManifestHash);
      assert.equal(result.draftPrArtifactPackage.verification.findings.some((finding) =>
        finding.code === "MISSING_DIRECT_DEPENDENCY" && finding.resolved
      ), true);
      const workspace = await workspaceStore.load(result.workspaceId);
      assert.equal(workspace.mutations.length, 1);
      assert.equal(workspace.workspaceManifest.manifestHash, result.adaptiveExpansion.finalManifestHash);
      const events = collector.allEvents();
      const started = events.findIndex((event) => event.type === "workspace.expansion_started");
      const completed = events.findIndex((event) => event.type === "workspace.expansion_completed");
      const finalMutation = events.findIndex((event) => event.type === "mutation.proposed");
      const artifact = events.findIndex((event) => event.type === "artifact.created");
      assert.equal(started >= 0 && completed > started && finalMutation > completed && artifact > finalMutation, true);
      assert.equal(events[completed].workspaceRevision, events[completed].payload.workspaceRevision);
      assert.equal(events.filter((event) => event.type.startsWith("run.") && event.type !== "run.started").length, 1);

      verifierCalls = 0;
      coderCalls = 0;
      const rejectedStore = new InMemoryWorkspaceStore();
      const rejectedBus = new InMemoryRuntimeEventBus();
      const rejectedCollector = new InMemoryRuntimeEventCollector(rejectedBus);
      const rejectedResult = await runBoundedTask({
        ...input,
        workspaceStore: rejectedStore,
        eventBus: rejectedBus,
        adaptiveExpansion: {
          ...input.adaptiveExpansion,
          coordinator: {
            expand: async (request) => {
              const expansionId = hashCanonicalJson({ rejected: request.workspaceManifest.manifestHash });
              const payload = {
                expansionId,
                trigger: "finding:missing-dependency",
                addedFiles: [],
                addedSymbols: [],
                durationMs: 0,
                budget: request.expansionBudget,
                workspaceRevision: request.workspaceRevision,
                manifestHash: request.workspaceManifest.manifestHash
              };
              await request.eventEmitter.emit("workspace.expansion_started", payload);
              await request.eventEmitter.emit("workspace.expansion_rejected", payload);
              return {
                status: "rejected",
                manifest: null,
                previousManifestHash: request.workspaceManifest.manifestHash,
                expansionId,
                receipts: [],
                diagnostics: [{
                  code: "EXPANSION_BUDGET_EXCEEDED",
                  severity: "error",
                  message: "Expansion addition budget was exceeded."
                }],
                benchmark: null
              };
            }
          }
        }
      });
      assert.equal(rejectedResult.decision, "bounded_task_stopped");
      assert.equal(rejectedResult.adaptiveExpansion.completed, false);
      assert.equal(rejectedResult.adaptiveExpansion.retryCount, 0);
      assert.deepEqual(rejectedResult.adaptiveExpansion.diagnosticCodes, ["EXPANSION_BUDGET_EXCEEDED"]);
      assert.equal(coderCalls, 1);
      const rejectedWorkspace = await rejectedStore.load(rejectedResult.workspaceId);
      assert.equal(rejectedWorkspace.mutations.length, 0);
      const rejectedEvents = rejectedCollector.allEvents();
      assert.deepEqual(
        rejectedEvents
          .filter((event) => event.type.startsWith("workspace.expansion_"))
          .map((event) => event.type),
        ["workspace.expansion_started", "workspace.expansion_rejected"]
      );
      assert.equal(rejectedEvents.some((event) => event.type === "artifact.created"), false);
      assert.equal(
        rejectedEvents.filter((event) =>
          ["run.completed", "run.blocked", "run.failed"].includes(event.type)
        ).length,
        1
      );
    });

    console.log(JSON.stringify({
      ok: true,
      decision: "run_bounded_task_e2e_ready",
      checkCount: checks.length,
      checks
    }, null, 2));
  } finally {
    await Promise.all(roots.map((root) => fs.rm(root, { recursive: true, force: true })));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
