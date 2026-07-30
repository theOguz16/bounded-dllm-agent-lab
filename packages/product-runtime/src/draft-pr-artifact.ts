import { hashCanonicalJson } from "./agent-event-ledger.js";
import type { BudgetSnapshot } from "./execution-budget.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";

export const DRAFT_PR_ARTIFACT_VERSION = "bounded.draft-pr-artifact/v1" as const;

export type DraftPrDiagnostic = Readonly<{
  code: string;
  severity: "warning" | "error";
  message: string;
}>;

export type DraftPrChangedFile = Readonly<{
  path: string;
  changeType: "added" | "modified" | "deleted" | "renamed";
  addedLines?: number;
  removedLines?: number;
  contentBeforeHash?: string;
  contentAfterHash?: string;
  authorityStatus: "allowed" | "forbidden" | "outside_allowed_scope";
  relatedSymbols: string[];
  evidenceReceiptIds: string[];
}>;

export type DraftPrChangeSummary = Readonly<{
  changedFiles: DraftPrChangedFile[];
  changedFileCount: number;
  changedLineCount: number | null;
  allowedChangePathsHash: string;
  authorityCompliance: "pass" | "fail";
  forbiddenChangeCount: number;
  unauthorizedChangeCount: number;
}>;

export type DraftPrWorkspaceSummary = Readonly<{
  initialManifestHash: string;
  finalManifestHash: string;
  selectedFiles: string[];
  selectedSymbols: string[];
  selectedTests: string[];
  evidenceReceiptIds: string[];
  initialFileCount: number;
  finalFileCount: number;
  expansionAttempted: boolean;
  expansionCompleted: boolean;
  expansionRounds: number;
  addedFiles: string[];
  addedSymbols: string[];
  workspaceCompressionRatio?: number | null;
}>;

export type DraftPrVerificationFinding = Readonly<{
  code: string;
  severity: string;
  summary: string;
  relatedPaths: string[];
  resolved: boolean;
}>;

export type DraftPrVerificationSummary = Readonly<{
  finalStatus: "passed" | "needs_human_review" | "failed";
  verifierId?: string;
  findings: DraftPrVerificationFinding[];
  finalPassRequired: boolean;
  finalPassObserved: boolean;
  retryCount: number;
}>;

export type DraftPrGovernanceSummary = Readonly<{
  outcome: "approved" | "needs_human_review" | "rejected" | "terminated";
  authorityCompliant: boolean;
  policyCodes: string[];
  humanReviewReasons: string[];
  artifactAllowed: boolean;
}>;

export type DraftPrBudgetSummary = Readonly<{
  limits: Record<string, number | null>;
  consumed: Record<string, number>;
  remaining: Record<string, number | null>;
  exceeded: boolean;
  exceededType?: string;
  failureCode?: string;
}>;

export type DraftPrArtifactProvenance = Readonly<{
  repositoryId: string;
  commitSha: string;
  runId: string;
  workspaceManifestHash: string;
  mutationSetHash: string;
  verifierResultHash: string;
  governanceResultHash: string;
  budgetSnapshotHash: string;
  artifactContentHash: string;
}>;

export interface DraftPrArtifactPackage {
  schemaVersion: typeof DRAFT_PR_ARTIFACT_VERSION;
  artifactId: string;
  repository: { repositoryId: string; commitSha: string };
  run: {
    runId: string;
    traceId?: string;
    terminalOutcome: string;
    completedAt?: string;
  };
  draftPr: { title: string; body: string };
  changes: DraftPrChangeSummary;
  workspace: DraftPrWorkspaceSummary;
  verification: DraftPrVerificationSummary;
  governance: DraftPrGovernanceSummary;
  executionBudget: DraftPrBudgetSummary;
  provenance: DraftPrArtifactProvenance;
  diagnostics: DraftPrDiagnostic[];
}

export interface DraftPrArtifactBuildInput {
  repository: { repositoryId: string; commitSha: string };
  run: {
    runId: string;
    traceId?: string;
    terminalOutcome: string;
    completedAt?: string;
    aborted: boolean;
  };
  task: { summary?: string; primaryTarget?: string; primaryFile?: string };
  changedFiles: readonly Omit<DraftPrChangedFile, "authorityStatus">[];
  authority: { allowedChangePaths: readonly string[]; forbiddenPaths: readonly string[] };
  workspace: DraftPrWorkspaceSummary;
  verification: DraftPrVerificationSummary;
  governance: DraftPrGovernanceSummary & { producedAfterFinalVerifier: boolean };
  executionBudget: BudgetSnapshot;
  provenance: Omit<DraftPrArtifactProvenance, "artifactContentHash">;
  allowEmptyChanges?: boolean;
}

export type DraftPrArtifactValidationResult = Readonly<{
  valid: boolean;
  artifactIdMatched: boolean;
  contentHashMatched: boolean;
  provenanceMatched: boolean;
  diagnosticCodes: string[];
}>;

export interface DraftPrArtifactBuilder {
  build(input: DraftPrArtifactBuildInput): DraftPrArtifactPackage;
}

export interface DraftPrArtifactValidator {
  validate(artifact: DraftPrArtifactPackage): DraftPrArtifactValidationResult;
}

export class DraftPrArtifactError extends Error {
  constructor(
    public readonly code:
      | "DRAFT_PR_ARTIFACT_NOT_ELIGIBLE"
      | "DRAFT_PR_FINAL_VERIFICATION_REQUIRED"
      | "DRAFT_PR_AUTHORITY_VIOLATION"
      | "DRAFT_PR_BUDGET_FAILURE"
      | "DRAFT_PR_EMPTY_CHANGESET"
      | "DRAFT_PR_PROVENANCE_INVALID"
      | "DRAFT_PR_SERIALIZATION_FAILED",
    message: string
  ) {
    super(message);
    this.name = "DraftPrArtifactError";
  }
}

const HASH = /^sha256:[0-9a-f]{64}$/;
const SENSITIVE = [
  /bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /authorization\s*:\s*[^\n]+/gi,
  /\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*[^\s,;]+/gi,
  /\bsk-[A-Za-z0-9_-]{12,}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\/(?:Users|home|private\/tmp|tmp)\/[^\s)`]+/g
] as const;

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function cleanText(value: string): { value: string; redacted: boolean } {
  let result = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  let redacted = false;
  for (const pattern of SENSITIVE) {
    result = result.replace(pattern, () => {
      redacted = true;
      return "[REDACTED]";
    });
  }
  return { value: result.trim(), redacted };
}

function canonicalPaths(values: readonly string[], label: string): string[] {
  const normalized = values.map((value) => {
    try {
      return canonicalizeRepositoryRelativePath(value);
    } catch {
      throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", `${label} contains an invalid path.`);
    }
  });
  if (new Set(normalized).size !== normalized.length) {
    throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", `${label} contains duplicate paths.`);
  }
  return [...normalized].sort();
}

function containsPath(scopes: readonly string[], candidate: string): boolean {
  return scopes.some((scope) => candidate === scope || candidate.startsWith(`${scope}/`));
}

function budgetSummary(snapshot: BudgetSnapshot): DraftPrBudgetSummary {
  return {
    limits: {
      runtimeMs: snapshot.limit.maxRuntimeMs,
      agentIterations: snapshot.limit.maxAgentIterations,
      toolCalls: snapshot.limit.maxToolCalls,
      changedFiles: snapshot.limit.maxChangedFiles,
      changedLines: snapshot.limit.maxChangedLines ?? null,
      remaskRounds: snapshot.limit.maxRemaskRounds,
      contextExpansionRounds: snapshot.limit.maxContextExpansionRounds,
      additionalContextTokens: snapshot.limit.maxAdditionalContextTokens ?? null
    },
    consumed: {
      runtimeMs: snapshot.consumed.runtimeMs,
      agentIterations: snapshot.consumed.iterations,
      toolCalls: snapshot.consumed.toolCalls,
      changedFiles: snapshot.consumed.changedFiles,
      changedLines: snapshot.consumed.changedLines,
      remaskRounds: snapshot.consumed.remaskRounds,
      contextExpansionRounds: snapshot.consumed.contextExpansionRounds,
      additionalContextTokens: snapshot.consumed.additionalContextTokens
    },
    remaining: {
      runtimeMs: snapshot.remaining.runtimeMs,
      agentIterations: snapshot.remaining.iterations,
      toolCalls: snapshot.remaining.toolCalls,
      changedFiles: snapshot.remaining.changedFiles,
      changedLines: snapshot.remaining.changedLines ?? null,
      remaskRounds: snapshot.remaining.remaskRounds,
      contextExpansionRounds: snapshot.remaining.contextExpansionRounds,
      additionalContextTokens: snapshot.remaining.additionalContextTokens ?? null
    },
    exceeded: snapshot.exceeded,
    ...(snapshot.exceededState === undefined
      ? {}
      : {
          exceededType: snapshot.exceededState.budgetType,
          failureCode: snapshot.exceededState.code
        })
  };
}

function shortHash(value: string): string {
  return value.startsWith("sha256:") ? value.slice(7, 19) : value.slice(0, 12);
}

function titleFor(input: DraftPrArtifactBuildInput, files: readonly DraftPrChangedFile[]): { value: string; redacted: boolean } {
  const raw = input.task.summary?.trim()
    ? `${input.task.summary.trim()}: update ${input.task.primaryTarget?.trim() || "bounded change"}`
    : `Draft agent change for ${input.task.primaryFile ?? files[0]?.path ?? "bounded change"}`;
  const cleaned = cleanText(raw.replace(/[\r\n]+/g, " "));
  return { ...cleaned, value: cleaned.value.slice(0, 80).trim() };
}

function bodyFor(
  input: DraftPrArtifactBuildInput,
  files: readonly DraftPrChangedFile[],
  title: string,
  artifactId: string
): { value: string; redacted: boolean } {
  const findingsResolved = input.verification.findings.filter((value) => value.resolved).length;
  const findingsUnresolved = input.verification.findings.length - findingsResolved;
  const review = input.governance.outcome === "needs_human_review"
    ? "This draft requires human review before merge."
    : "No additional human-review requirement was recorded.";
  const limits = input.executionBudget.limit;
  const consumed = input.executionBudget.consumed;
  const lines = [
    "## Summary", "", title, "",
    "## Changes", "",
    ...(files.length === 0 ? ["- No changed files."] : files.map((file) => `- \`${file.path}\` — ${file.changeType}`)),
    "", "## Workspace Evidence", "",
    `- Initial workspace files: ${input.workspace.initialFileCount}`,
    `- Final workspace files: ${input.workspace.finalFileCount}`,
    `- Expansion rounds: ${input.workspace.expansionRounds}`,
    `- Evidence receipts: ${input.workspace.evidenceReceiptIds.length}`,
    "", "## Verification", "",
    `- Final status: ${input.verification.finalStatus}`,
    `- Findings resolved: ${findingsResolved}`,
    `- Findings unresolved: ${findingsUnresolved}`,
    "", "## Governance", "",
    `- Outcome: ${input.governance.outcome}`,
    `- Authority compliance: ${input.governance.authorityCompliant ? "pass" : "fail"}`,
    "", "## Execution Budget", "",
    `- Agent iterations: ${consumed.iterations} / ${limits.maxAgentIterations}`,
    `- Tool calls: ${consumed.toolCalls} / ${limits.maxToolCalls}`,
    `- Changed files: ${consumed.changedFiles} / ${limits.maxChangedFiles}`,
    `- Expansion rounds: ${consumed.contextExpansionRounds} / ${limits.maxContextExpansionRounds}`,
    "- Provider tokens: Not reported",
    "", "## Human Review", "", review,
    "", "## Artifact Provenance", "",
    `- Repository snapshot: \`${shortHash(input.repository.commitSha)}\``,
    `- Workspace manifest: \`${shortHash(input.workspace.finalManifestHash)}\``,
    `- Artifact ID: \`${artifactId}\``,
    "", "## Known Limitations", "",
    "- This package does not create a branch, commit, push, or GitHub pull request.",
    ""
  ];
  return cleanText(lines.join("\n"));
}

function contentCore(artifact: Omit<DraftPrArtifactPackage, "artifactId">): unknown {
  const {
    artifactContentHash: _artifactContentHash,
    ...provenance
  } = artifact.provenance;
  return {
    ...artifact,
    draftPr: {
      ...artifact.draftPr,
      body: artifact.draftPr.body.replace(
        /- Artifact ID: `sha256:[0-9a-f]{64}`/,
        "- Artifact ID: `[ARTIFACT_ID]`"
      )
    },
    run: {
      runId: artifact.run.runId,
      terminalOutcome: artifact.run.terminalOutcome
    },
    executionBudget: {
      ...artifact.executionBudget,
      consumed: { ...artifact.executionBudget.consumed, runtimeMs: 0 },
      remaining: { ...artifact.executionBudget.remaining, runtimeMs: 0 }
    },
    provenance
  };
}

function budgetSnapshotHash(snapshot: DraftPrBudgetSummary): string {
  return hashCanonicalJson({
    ...snapshot,
    consumed: { ...snapshot.consumed, runtimeMs: 0 },
    remaining: { ...snapshot.remaining, runtimeMs: 0 }
  });
}

export function deriveDraftPrArtifactProvenance(
  input: Omit<DraftPrArtifactBuildInput, "provenance">
): Omit<DraftPrArtifactProvenance, "artifactContentHash"> {
  const allowed = canonicalPaths(input.authority.allowedChangePaths, "allowedChangePaths");
  const forbidden = canonicalPaths(input.authority.forbiddenPaths, "forbiddenPaths");
  const changedFiles = input.changedFiles.map((file) => {
    const filePath = canonicalPaths([file.path], "changedFiles")[0];
    return {
      ...structuredClone(file),
      path: filePath,
      authorityStatus: containsPath(forbidden, filePath)
        ? "forbidden" as const
        : containsPath(allowed, filePath)
          ? "allowed" as const
          : "outside_allowed_scope" as const,
      relatedSymbols: [...new Set(file.relatedSymbols)].sort(),
      evidenceReceiptIds: [...new Set(file.evidenceReceiptIds)].sort()
    };
  }).sort((left, right) => left.path.localeCompare(right.path));
  const verification: DraftPrVerificationSummary = {
    ...structuredClone(input.verification),
    findings: input.verification.findings.map((finding) => ({
      ...finding,
      summary: cleanText(finding.summary).value,
      relatedPaths: canonicalPaths(finding.relatedPaths, "finding.relatedPaths")
    })).sort((left, right) => left.code.localeCompare(right.code) || left.summary.localeCompare(right.summary))
  };
  const governance: DraftPrGovernanceSummary = {
    outcome: input.governance.outcome,
    authorityCompliant: input.governance.authorityCompliant,
    policyCodes: [...new Set(input.governance.policyCodes)].sort(),
    humanReviewReasons: input.governance.humanReviewReasons.map((value) => cleanText(value).value).sort(),
    artifactAllowed: input.governance.artifactAllowed
  };
  return deepFreeze({
    repositoryId: input.repository.repositoryId,
    commitSha: input.repository.commitSha,
    runId: input.run.runId,
    workspaceManifestHash: input.workspace.finalManifestHash,
    mutationSetHash: hashCanonicalJson(changedFiles),
    verifierResultHash: hashCanonicalJson(verification),
    governanceResultHash: hashCanonicalJson(governance),
    budgetSnapshotHash: budgetSnapshotHash(budgetSummary(input.executionBudget))
  });
}

function contentHashFor(artifact: Omit<DraftPrArtifactPackage, "artifactId">): string {
  return hashCanonicalJson(contentCore(artifact));
}

function safeSerialization(value: unknown): void {
  try {
    JSON.stringify(value);
    structuredClone(value);
  } catch {
    throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", "Artifact must be JSON-serializable.");
  }
}

export class DeterministicDraftPrArtifactBuilder implements DraftPrArtifactBuilder {
  build(input: DraftPrArtifactBuildInput): DraftPrArtifactPackage {
    if (
      /^\/|^[A-Za-z]:[\\/]/.test(input.repository.repositoryId) ||
      [input.repository.repositoryId, input.repository.commitSha, input.run.runId, input.run.traceId ?? ""]
        .some((value) => sensitiveText(value))
    ) {
      throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", "Artifact identity contains unsafe data.");
    }
    if (input.run.aborted) {
      throw new DraftPrArtifactError("DRAFT_PR_ARTIFACT_NOT_ELIGIBLE", "Aborted runs cannot produce a draft PR artifact.");
    }
    if (input.executionBudget.exceeded) {
      throw new DraftPrArtifactError("DRAFT_PR_BUDGET_FAILURE", "Budget-exceeded runs cannot produce a draft PR artifact.");
    }
    if (
      input.verification.finalStatus === "failed" ||
      (input.verification.finalPassRequired && !input.verification.finalPassObserved)
    ) {
      throw new DraftPrArtifactError("DRAFT_PR_FINAL_VERIFICATION_REQUIRED", "Final verification eligibility was not satisfied.");
    }
    if (
      !input.governance.producedAfterFinalVerifier ||
      !input.governance.artifactAllowed ||
      !["approved", "needs_human_review"].includes(input.governance.outcome)
    ) {
      throw new DraftPrArtifactError("DRAFT_PR_ARTIFACT_NOT_ELIGIBLE", "Governance did not allow a draft PR artifact.");
    }
    if (!input.governance.authorityCompliant) {
      throw new DraftPrArtifactError("DRAFT_PR_AUTHORITY_VIOLATION", "Governance authority compliance failed.");
    }
    const allowed = canonicalPaths(input.authority.allowedChangePaths, "allowedChangePaths");
    const forbidden = canonicalPaths(input.authority.forbiddenPaths, "forbiddenPaths");
    const workspaceReceiptIds = [...new Set(input.workspace.evidenceReceiptIds)].sort();
    const changedFiles = [...input.changedFiles].map((file) => {
      const filePath = canonicalPaths([file.path], "changedFiles")[0];
      const authorityStatus = containsPath(forbidden, filePath)
        ? "forbidden" as const
        : containsPath(allowed, filePath)
          ? "allowed" as const
          : "outside_allowed_scope" as const;
      for (const id of file.evidenceReceiptIds) {
        if (!workspaceReceiptIds.includes(id)) {
          throw new DraftPrArtifactError("DRAFT_PR_PROVENANCE_INVALID", "Changed file evidence receipt is not workspace-bound.");
        }
      }
      return {
        ...structuredClone(file),
        path: filePath,
        authorityStatus,
        relatedSymbols: [...new Set(file.relatedSymbols)].sort(),
        evidenceReceiptIds: [...new Set(file.evidenceReceiptIds)].sort()
      };
    }).sort((left, right) => left.path.localeCompare(right.path));
    if (new Set(changedFiles.map((value) => value.path)).size !== changedFiles.length) {
      throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", "Changed file paths must be unique.");
    }
    if (changedFiles.some((value) =>
      (value.contentBeforeHash !== undefined && !HASH.test(value.contentBeforeHash)) ||
      (value.contentAfterHash !== undefined && !HASH.test(value.contentAfterHash))
    )) {
      throw new DraftPrArtifactError("DRAFT_PR_SERIALIZATION_FAILED", "Content hashes must be canonical SHA-256 values.");
    }
    if (changedFiles.length === 0 && input.allowEmptyChanges !== true) {
      throw new DraftPrArtifactError("DRAFT_PR_EMPTY_CHANGESET", "Empty changesets are not eligible.");
    }
    const forbiddenChangeCount = changedFiles.filter((value) => value.authorityStatus === "forbidden").length;
    const unauthorizedChangeCount = changedFiles.filter((value) => value.authorityStatus === "outside_allowed_scope").length;
    if (forbiddenChangeCount > 0 || unauthorizedChangeCount > 0) {
      throw new DraftPrArtifactError("DRAFT_PR_AUTHORITY_VIOLATION", "Changed files exceed task authority.");
    }
    const workspace: DraftPrWorkspaceSummary = {
      ...structuredClone(input.workspace),
      selectedFiles: canonicalPaths(input.workspace.selectedFiles, "selectedFiles"),
      selectedSymbols: [...new Set(input.workspace.selectedSymbols)].sort(),
      selectedTests: canonicalPaths(input.workspace.selectedTests, "selectedTests"),
      evidenceReceiptIds: workspaceReceiptIds,
      addedFiles: canonicalPaths(input.workspace.addedFiles, "addedFiles"),
      addedSymbols: [...new Set(input.workspace.addedSymbols)].sort()
    };
    if (workspace.expansionAttempted && !workspace.expansionCompleted) {
      throw new DraftPrArtifactError("DRAFT_PR_ARTIFACT_NOT_ELIGIBLE", "Incomplete expansion cannot produce a draft PR artifact.");
    }
    if (workspace.selectedFiles.some((filePath) => containsPath(forbidden, filePath))) {
      throw new DraftPrArtifactError("DRAFT_PR_AUTHORITY_VIOLATION", "Workspace contains a forbidden path.");
    }
    if (
      workspace.finalManifestHash !== input.provenance.workspaceManifestHash ||
      input.repository.repositoryId !== input.provenance.repositoryId ||
      input.repository.commitSha !== input.provenance.commitSha ||
      input.run.runId !== input.provenance.runId
    ) {
      throw new DraftPrArtifactError("DRAFT_PR_PROVENANCE_INVALID", "Artifact provenance identity is stale.");
    }
    const verification: DraftPrVerificationSummary = {
      ...structuredClone(input.verification),
      ...(input.verification.verifierId === undefined
        ? {}
        : { verifierId: cleanText(input.verification.verifierId).value }),
      findings: input.verification.findings.map((finding) => {
        const summary = cleanText(finding.summary);
        return {
          ...finding,
          summary: summary.value,
          relatedPaths: canonicalPaths(finding.relatedPaths, "finding.relatedPaths")
        };
      }).sort((left, right) => left.code.localeCompare(right.code) || left.summary.localeCompare(right.summary))
    };
    const governance: DraftPrGovernanceSummary = {
      outcome: input.governance.outcome,
      authorityCompliant: input.governance.authorityCompliant,
      policyCodes: [...new Set(input.governance.policyCodes.map((value) => cleanText(value).value))].sort(),
      humanReviewReasons: input.governance.humanReviewReasons.map((value) => cleanText(value).value).sort(),
      artifactAllowed: input.governance.artifactAllowed
    };
    const executionBudget = budgetSummary(input.executionBudget);
    const mutationSetHash = hashCanonicalJson(changedFiles);
    const verifierResultHash = hashCanonicalJson(verification);
    const governanceResultHash = hashCanonicalJson(governance);
    const finalBudgetSnapshotHash = budgetSnapshotHash(executionBudget);
    if (
      mutationSetHash !== input.provenance.mutationSetHash ||
      verifierResultHash !== input.provenance.verifierResultHash ||
      governanceResultHash !== input.provenance.governanceResultHash ||
      finalBudgetSnapshotHash !== input.provenance.budgetSnapshotHash
    ) {
      throw new DraftPrArtifactError("DRAFT_PR_PROVENANCE_INVALID", "Artifact evidence hashes do not match canonical final inputs.");
    }
    const changes: DraftPrChangeSummary = {
      changedFiles,
      changedFileCount: changedFiles.length,
      changedLineCount: changedFiles.every((value) =>
        value.addedLines !== undefined && value.removedLines !== undefined
      )
        ? changedFiles.reduce((sum, value) => sum + (value.addedLines ?? 0) + (value.removedLines ?? 0), 0)
        : null,
      allowedChangePathsHash: hashCanonicalJson(allowed),
      authorityCompliance: "pass",
      forbiddenChangeCount,
      unauthorizedChangeCount
    };
    const title = titleFor(input, changedFiles);
    const redacted = title.redacted ||
      verification.verifierId !== input.verification.verifierId ||
      verification.findings.some((finding, index) => finding.summary !== input.verification.findings[index]?.summary) ||
      governance.policyCodes.some((value, index) => value !== [...new Set(input.governance.policyCodes)].sort()[index]) ||
      governance.humanReviewReasons.some((value, index) => value !== input.governance.humanReviewReasons[index]);
    const diagnostics: DraftPrDiagnostic[] = redacted
      ? [{ code: "DRAFT_PR_SENSITIVE_DATA_REDACTED", severity: "warning", message: "Sensitive input was omitted from the artifact." }]
      : [];
    const provisionalId = hashCanonicalJson({
      repository: input.repository,
      runId: input.run.runId,
      workspaceManifestHash: workspace.finalManifestHash,
      mutationSetHash,
      verifierResultHash,
      governanceResultHash,
      budgetSnapshotHash: finalBudgetSnapshotHash
    });
    const body = bodyFor(input, changedFiles, title.value, provisionalId);
    if (body.redacted && diagnostics.length === 0) {
      diagnostics.push({ code: "DRAFT_PR_SENSITIVE_DATA_REDACTED", severity: "warning", message: "Sensitive input was omitted from the artifact." });
    }
    const withoutId: Omit<DraftPrArtifactPackage, "artifactId"> = {
      schemaVersion: DRAFT_PR_ARTIFACT_VERSION,
      repository: structuredClone(input.repository),
      run: {
        runId: input.run.runId,
        ...(input.run.traceId === undefined ? {} : { traceId: input.run.traceId }),
        terminalOutcome: input.run.terminalOutcome,
        ...(input.run.completedAt === undefined ? {} : { completedAt: input.run.completedAt })
      },
      draftPr: { title: title.value, body: body.value },
      changes,
      workspace,
      verification,
      governance,
      executionBudget,
      provenance: {
        ...structuredClone(input.provenance),
        artifactContentHash: ""
      },
      diagnostics
    };
    const artifactContentHash = contentHashFor(withoutId);
    const artifactId = hashCanonicalJson({
      schemaVersion: DRAFT_PR_ARTIFACT_VERSION,
      artifactContentHash
    });
    const finalArtifact = {
      ...withoutId,
      artifactId,
      draftPr: {
        ...withoutId.draftPr,
        body: withoutId.draftPr.body.replaceAll(provisionalId, artifactId)
      },
      provenance: { ...withoutId.provenance, artifactContentHash }
    };
    safeSerialization(finalArtifact);
    return deepFreeze(finalArtifact);
  }
}

function sensitiveText(value: string): boolean {
  return SENSITIVE.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(value);
  });
}

export class DeterministicDraftPrArtifactValidator implements DraftPrArtifactValidator {
  validate(artifact: DraftPrArtifactPackage): DraftPrArtifactValidationResult {
    const codes: string[] = [];
    let contentHashMatched = false;
    let artifactIdMatched = false;
    try {
      if (artifact.schemaVersion !== DRAFT_PR_ARTIFACT_VERSION) codes.push("DRAFT_PR_PROVENANCE_INVALID");
      const paths = artifact.changes.changedFiles.map((value) => canonicalizeRepositoryRelativePath(value.path));
      if (
        new Set(paths).size !== paths.length ||
        paths.some((value, index) => value !== artifact.changes.changedFiles[index].path)
      ) codes.push("DRAFT_PR_PROVENANCE_INVALID");
      if (
        artifact.changes.authorityCompliance !== "pass" ||
        artifact.changes.forbiddenChangeCount > 0 ||
        artifact.changes.unauthorizedChangeCount > 0 ||
        !artifact.governance.authorityCompliant ||
        !artifact.governance.artifactAllowed
      ) codes.push("DRAFT_PR_AUTHORITY_VIOLATION");
      if (artifact.workspace.expansionAttempted && !artifact.workspace.expansionCompleted) {
        codes.push("DRAFT_PR_ARTIFACT_NOT_ELIGIBLE");
      }
      if (
        artifact.verification.finalStatus === "failed" ||
        (artifact.verification.finalPassRequired && !artifact.verification.finalPassObserved)
      ) codes.push("DRAFT_PR_FINAL_VERIFICATION_REQUIRED");
      if (artifact.executionBudget.exceeded) codes.push("DRAFT_PR_BUDGET_FAILURE");
      if (sensitiveText(JSON.stringify(artifact))) codes.push("DRAFT_PR_SERIALIZATION_FAILED");
      const withoutId = { ...structuredClone(artifact) };
      delete (withoutId as Partial<DraftPrArtifactPackage>).artifactId;
      const expectedContent = contentHashFor({
        ...withoutId,
        provenance: { ...withoutId.provenance, artifactContentHash: "" }
      });
      contentHashMatched = expectedContent === artifact.provenance.artifactContentHash;
      artifactIdMatched = artifact.artifactId === hashCanonicalJson({
        schemaVersion: DRAFT_PR_ARTIFACT_VERSION,
        artifactContentHash: expectedContent
      });
      if (!contentHashMatched || !artifactIdMatched) codes.push("DRAFT_PR_PROVENANCE_INVALID");
      if (
        artifact.provenance.repositoryId !== artifact.repository.repositoryId ||
        artifact.provenance.commitSha !== artifact.repository.commitSha ||
        artifact.provenance.runId !== artifact.run.runId ||
        artifact.provenance.workspaceManifestHash !== artifact.workspace.finalManifestHash
      ) codes.push("DRAFT_PR_PROVENANCE_INVALID");
      if (
        artifact.provenance.mutationSetHash !== hashCanonicalJson(artifact.changes.changedFiles) ||
        artifact.provenance.verifierResultHash !== hashCanonicalJson(artifact.verification) ||
        artifact.provenance.governanceResultHash !== hashCanonicalJson(artifact.governance) ||
        artifact.provenance.budgetSnapshotHash !== budgetSnapshotHash(artifact.executionBudget)
      ) codes.push("DRAFT_PR_PROVENANCE_INVALID");
      const sortedChanged = [...artifact.changes.changedFiles].sort((left, right) => left.path.localeCompare(right.path));
      const sortedFindings = [...artifact.verification.findings].sort((left, right) =>
        left.code.localeCompare(right.code) || left.summary.localeCompare(right.summary)
      );
      if (
        JSON.stringify(sortedChanged) !== JSON.stringify(artifact.changes.changedFiles) ||
        JSON.stringify(sortedFindings) !== JSON.stringify(artifact.verification.findings) ||
        JSON.stringify([...artifact.workspace.evidenceReceiptIds].sort()) !== JSON.stringify(artifact.workspace.evidenceReceiptIds) ||
        artifact.changes.changedFiles.some((file) =>
          file.evidenceReceiptIds.some((id) => !artifact.workspace.evidenceReceiptIds.includes(id))
        )
      ) codes.push("DRAFT_PR_PROVENANCE_INVALID");
    } catch {
      codes.push("DRAFT_PR_SERIALIZATION_FAILED");
    }
    const diagnosticCodes = [...new Set(codes)].sort();
    return deepFreeze({
      valid: diagnosticCodes.length === 0,
      artifactIdMatched,
      contentHashMatched,
      provenanceMatched: diagnosticCodes.includes("DRAFT_PR_PROVENANCE_INVALID") === false,
      diagnosticCodes
    });
  }
}
