#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");

async function main() {
  const runtime = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  const internal = await import("../dist/packages/product-runtime/src/draft-pr-artifact.js");
  const {
    DeterministicDraftPrArtifactBuilder,
    DeterministicDraftPrArtifactValidator,
    DraftPrArtifactError,
    hashCanonicalJson
  } = runtime;
  const { deriveDraftPrArtifactProvenance } = internal;
  const builder = new DeterministicDraftPrArtifactBuilder();
  const validator = new DeterministicDraftPrArtifactValidator();
  const manifestA = hashCanonicalJson({ manifest: "initial" });
  const manifestB = hashCanonicalJson({ manifest: "final" });
  const receiptId = hashCanonicalJson({ receipt: "src/service.ts" });
  const budget = (runtimeMs = 15) => ({
    limit: {
      schemaVersion: "bounded.execution-budget/v1",
      maxRuntimeMs: 5000,
      maxAgentIterations: 4,
      maxToolCalls: 10,
      maxChangedFiles: 5,
      maxChangedLines: 100,
      maxRemaskRounds: 1,
      maxContextExpansionRounds: 1,
      maxAdditionalContextTokens: 1000
    },
    consumed: {
      runtimeMs,
      iterations: 2,
      toolCalls: 3,
      changedFiles: 1,
      changedLines: 2,
      remaskRounds: 0,
      contextExpansionRounds: 1,
      additionalContextTokens: 0
    },
    remaining: {
      runtimeMs: 5000 - runtimeMs,
      iterations: 2,
      toolCalls: 7,
      changedFiles: 4,
      changedLines: 98,
      remaskRounds: 1,
      contextExpansionRounds: 0,
      additionalContextTokens: 1000
    },
    exceeded: false
  });
  const source = (overrides = {}) => ({
    repository: { repositoryId: "repository.fixture", commitSha: "fixture-commit" },
    run: {
      runId: "run.fixture",
      traceId: "trace.fixture",
      terminalOutcome: "verified_draft_ready",
      completedAt: "2026-01-01T00:00:00.000Z",
      aborted: false
    },
    task: {
      summary: "Improve queue safety",
      primaryTarget: "LimitQueue",
      primaryFile: "src/service.ts"
    },
    changedFiles: [{
      path: "src/service.ts",
      changeType: "modified",
      addedLines: 1,
      removedLines: 1,
      contentBeforeHash: hashCanonicalJson({ content: "before" }),
      contentAfterHash: hashCanonicalJson({ content: "after" }),
      relatedSymbols: ["LimitQueue"],
      evidenceReceiptIds: [receiptId]
    }],
    authority: {
      allowedChangePaths: ["src/service.ts"],
      forbiddenPaths: ["secret"]
    },
    workspace: {
      initialManifestHash: manifestA,
      finalManifestHash: manifestB,
      selectedFiles: ["src/queue.ts", "src/service.ts", "test/service.test.ts"],
      selectedSymbols: ["LimitQueue", "service"],
      selectedTests: ["test/service.test.ts"],
      evidenceReceiptIds: [receiptId],
      initialFileCount: 2,
      finalFileCount: 3,
      expansionAttempted: true,
      expansionCompleted: true,
      expansionRounds: 1,
      addedFiles: ["src/queue.ts"],
      addedSymbols: ["LimitQueue"],
      workspaceCompressionRatio: 0.5
    },
    verification: {
      finalStatus: "passed",
      verifierId: "deterministic-verifier/v2",
      findings: [{
        code: "MISSING_DIRECT_DEPENDENCY",
        severity: "review",
        summary: "Dependency was added by one-hop expansion.",
        relatedPaths: ["src/queue.ts"],
        resolved: true
      }],
      finalPassRequired: true,
      finalPassObserved: true,
      retryCount: 1
    },
    governance: {
      outcome: "approved",
      authorityCompliant: true,
      policyCodes: ["governance_passed"],
      humanReviewReasons: [],
      artifactAllowed: true,
      producedAfterFinalVerifier: true
    },
    executionBudget: budget(),
    allowEmptyChanges: false,
    ...overrides
  });
  const build = (overrides = {}) => {
    const value = source(overrides);
    return builder.build({ ...value, provenance: deriveDraftPrArtifactProvenance(value) });
  };
  const artifact = build();
  assert.equal(Object.isFrozen(artifact), true);
  assert.equal(artifact.changes.authorityCompliance, "pass");
  assert.equal(artifact.changes.changedLineCount, 2);
  assert.equal(artifact.verification.finalStatus, "passed");
  assert.equal(artifact.workspace.finalManifestHash, manifestB);
  assert.equal(artifact.draftPr.title.length <= 80, true);
  assert.equal(artifact.draftPr.title.includes("\n"), false);
  for (const heading of [
    "Summary", "Changes", "Workspace Evidence", "Verification", "Governance",
    "Execution Budget", "Human Review", "Artifact Provenance", "Known Limitations"
  ]) assert.equal(artifact.draftPr.body.includes(`## ${heading}`), true);
  assert.equal(validator.validate(artifact).valid, true, JSON.stringify(validator.validate(artifact)));
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(artifact)));

  const repeated = build();
  assert.equal(repeated.artifactId, artifact.artifactId);
  assert.equal(repeated.draftPr.title, artifact.draftPr.title);
  assert.equal(repeated.draftPr.body, artifact.draftPr.body);
  const durationChanged = build({
    run: {
      ...source().run,
      traceId: "trace.random-other-value",
      completedAt: "2030-01-01T00:00:00.000Z"
    },
    executionBudget: budget(999)
  });
  assert.equal(durationChanged.artifactId, artifact.artifactId);
  const reordered = source({
    workspace: {
      ...source().workspace,
      selectedFiles: [...source().workspace.selectedFiles].reverse(),
      selectedSymbols: [...source().workspace.selectedSymbols].reverse()
    }
  });
  const reorderedArtifact = builder.build({
    ...reordered,
    provenance: deriveDraftPrArtifactProvenance(reordered)
  });
  assert.equal(reorderedArtifact.artifactId, artifact.artifactId);

  const humanReviewSource = source({
    verification: {
      ...source().verification,
      finalStatus: "needs_human_review",
      finalPassRequired: false,
      finalPassObserved: false
    },
    governance: {
      ...source().governance,
      outcome: "needs_human_review",
      policyCodes: ["human_review_required"],
      humanReviewReasons: ["Review semantic behavior"],
      artifactAllowed: true
    }
  });
  const humanReview = builder.build({
    ...humanReviewSource,
    provenance: deriveDraftPrArtifactProvenance(humanReviewSource)
  });
  assert.equal(humanReview.draftPr.body.includes("This draft requires human review before merge."), true);
  assert.equal(humanReview.governance.outcome, "needs_human_review");
  assert.equal(validator.validate(humanReview).valid, true);

  const secret = "sk-test-secret-1234567890";
  const sensitiveSource = source({
    task: {
      ...source().task,
      summary: `Authorization: Bearer ${secret}`
    },
    verification: {
      ...source().verification,
      findings: [{
        ...source().verification.findings[0],
        summary: `api_key=${secret} /Users/alice/private/source.ts`
      }]
    },
    governance: {
      ...source().governance,
      humanReviewReasons: ["-----BEGIN PRIVATE KEY-----\nsecret\n-----END PRIVATE KEY-----"]
    }
  });
  const sensitive = builder.build({
    ...sensitiveSource,
    provenance: deriveDraftPrArtifactProvenance(sensitiveSource)
  });
  const serialized = JSON.stringify(sensitive);
  assert.equal(serialized.includes(secret), false);
  assert.equal(serialized.includes("/Users/alice"), false);
  assert.equal(serialized.includes("PRIVATE KEY-----"), false);
  assert.equal(sensitive.diagnostics.some((value) => value.code === "DRAFT_PR_SENSITIVE_DATA_REDACTED"), true);
  assert.equal(validator.validate(sensitive).valid, true, JSON.stringify(validator.validate(sensitive)));
  const alternateSensitiveSource = source({
    task: { ...source().task, summary: "Authorization: Bearer sk-other-secret-9876543210" },
    verification: {
      ...source().verification,
      findings: [{
        ...source().verification.findings[0],
        summary: "api_key=sk-other-secret-9876543210 /home/bob/private/source.ts"
      }]
    },
    governance: {
      ...source().governance,
      humanReviewReasons: ["-----BEGIN PRIVATE KEY-----\nother\n-----END PRIVATE KEY-----"]
    }
  });
  const alternateSensitive = builder.build({
    ...alternateSensitiveSource,
    provenance: deriveDraftPrArtifactProvenance(alternateSensitiveSource)
  });
  assert.equal(alternateSensitive.artifactId, sensitive.artifactId);

  const rejected = [
    ["DRAFT_PR_FINAL_VERIFICATION_REQUIRED", {
      verification: { ...source().verification, finalStatus: "failed", finalPassObserved: false }
    }],
    ["DRAFT_PR_BUDGET_FAILURE", {
      executionBudget: {
        ...budget(),
        exceeded: true,
        exceededState: {
          budgetType: "toolCalls",
          code: "BUDGET_TOOL_CALL_EXCEEDED",
          limit: 10,
          consumed: 11
        }
      }
    }],
    ["DRAFT_PR_ARTIFACT_NOT_ELIGIBLE", { run: { ...source().run, aborted: true } }],
    ["DRAFT_PR_AUTHORITY_VIOLATION", {
      changedFiles: [{ ...source().changedFiles[0], path: "secret/key.ts" }]
    }],
    ["DRAFT_PR_EMPTY_CHANGESET", { changedFiles: [] }]
  ];
  for (const [code, override] of rejected) {
    const value = source(override);
    assert.throws(
      () => builder.build({ ...value, provenance: deriveDraftPrArtifactProvenance(value) }),
      (error) => error instanceof DraftPrArtifactError && error.code === code,
      code
    );
  }

  const tampered = structuredClone(artifact);
  tampered.repository.commitSha = "tampered";
  assert.equal(validator.validate(tampered).valid, false);
  assert.equal(validator.validate(tampered).diagnosticCodes.includes("DRAFT_PR_PROVENANCE_INVALID"), true);
  for (const field of [
    "workspaceManifestHash", "mutationSetHash", "verifierResultHash", "governanceResultHash",
    "budgetSnapshotHash", "artifactContentHash"
  ]) {
    const value = structuredClone(artifact);
    value.provenance[field] = hashCanonicalJson({ tampered: field });
    assert.equal(validator.validate(value).valid, false, field);
  }

  console.log(JSON.stringify({
    ok: true,
    artifactId: artifact.artifactId,
    checks: [
      "eligibility",
      "authority",
      "determinism",
      "duration-excluded",
      "stable-ordering",
      "provenance",
      "redaction",
      "markdown-sections",
      "human-review-warning",
      "deep-freeze",
      "json-serialization"
    ]
  }));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
