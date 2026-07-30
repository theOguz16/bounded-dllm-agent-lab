#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const {
    E_LITE_WORKSPACE_BUILDER_VERSION,
    E_LITE_WORKSPACE_MANIFEST_VERSION,
    ELiteWorkspaceBuilder,
    TypeScriptJavaScriptSymbolResolver,
    hashCanonicalJson
  } = await import("../dist/packages/product-runtime/src/canonical-runtime.js");

  assert.equal(E_LITE_WORKSPACE_BUILDER_VERSION, "bounded.e-lite-workspace-builder/v1");
  assert.equal(E_LITE_WORKSPACE_MANIFEST_VERSION, "bounded.e-lite-workspace/v1");

  const roots = [];
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "e-lite-workspace-"));
  roots.push(root);
  const write = async (file, content) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
  };

  await write("src/types.ts", `export interface LimitOptions { concurrency: number }\n`);
  await write("src/runtime.config.ts", `export const multiplier = 2;\n`);
  await write("src/queue.ts", `
export function queueTransitive(): number { return 1; }
export class LimitQueue {
  push(value: number): number { return value + queueTransitive(); }
}
`);
  await write("src/limit.ts", `
import { LimitQueue } from "./queue";
import type { LimitOptions } from "./types";
import { multiplier } from "./runtime.config";
function localHelper(): number { return 1; }
export function limitMap(options: LimitOptions): number {
  return new LimitQueue().push(options.concurrency) * multiplier + localHelper();
}
`);
  await write("src/index.ts", `export { limitMap } from "./limit";\n`);
  await write("src/unused.ts", `export function unused(): boolean { return true; }\n`);
  await write("test/limit.test.ts", `
import { limitMap } from "../src";
void limitMap({ concurrency: 2 });
`);
  await write("test/false-positive.test.ts", `const text = "limitMap";\n`);
  await write("secret/private.ts", `export function privateLimit(): number { return 0; }\n`);

  const repository = {
    repositoryId: "repository.e-lite.fixture",
    commitSha: "0123456789abcdef0123456789abcdef01234567",
    rootPath: root
  };
  const taskContract = {
    taskId: "task.e-lite.fixture",
    objectiveHash: hashCanonicalJson({ objective: "Build a bounded limitMap context." }),
    allowedChangeFiles: ["src/limit.ts"],
    forbiddenFiles: ["secret"]
  };
  const symbolQuery = {
    name: "limitMap",
    candidatePaths: ["src/index.ts"],
    readablePaths: ["src", "test", "secret"],
    forbiddenPaths: []
  };
  const authority = {
    readablePaths: ["src", "test", "secret"],
    forbiddenPaths: ["secret"]
  };
  const executionBudget = {
    schemaVersion: "bounded.execution-budget/v1",
    maxRuntimeMs: 5_000,
    maxAgentIterations: 0,
    maxToolCalls: 10,
    maxChangedFiles: 0,
    maxChangedLines: 0,
    maxRemaskRounds: 0,
    maxContextExpansionRounds: 0,
    maxAdditionalContextTokens: 0
  };
  const workspaceBudget = {
    maxFiles: 10,
    maxSymbols: 10,
    maxEvidenceEdges: 20
  };
  const resolver = new TypeScriptJavaScriptSymbolResolver();
  const builder = new ELiteWorkspaceBuilder();
  const request = {
    repository,
    taskContract,
    symbolQuery,
    resolver,
    authority,
    executionBudget,
    workspaceBudget
  };

  const built = await builder.build(request);
  assert.equal(built.status, "built", JSON.stringify(built));
  assert.equal(built.diagnostics.length, 0);
  assert.notEqual(built.manifest, null);
  assert.equal(built.manifest.repositoryId, repository.repositoryId);
  assert.equal(built.manifest.commitSha, repository.commitSha);
  assert.equal(built.manifest.targetSymbol.name, "limitMap");
  assert.deepEqual(built.manifest.selectedFiles, [
    "src/limit.ts",
    "src/queue.ts",
    "src/runtime.config.ts",
    "src/types.ts",
    "test/limit.test.ts"
  ]);
  assert.equal(built.manifest.selectedFiles.includes("src/unused.ts"), false);
  assert.equal(built.manifest.selectedFiles.includes("test/false-positive.test.ts"), false);
  assert.equal(built.manifest.selectedFiles.includes("secret/private.ts"), false);
  assert.deepEqual(built.manifest.excludedCandidates, [{
    candidate: "src/index.ts",
    reasonCode: "RESOLUTION_INDIRECTION_ONLY"
  }]);
  assert.equal(new Set(built.manifest.selectedFiles).size, built.manifest.selectedFiles.length);
  assert.equal(
    new Set(built.manifest.selectedSymbols.map((symbol) => symbol.symbolId)).size,
    built.manifest.selectedSymbols.length
  );
  assert.deepEqual(
    built.manifest.selectedSymbols.map((symbol) => symbol.name).sort(),
    ["LimitOptions", "LimitQueue", "limitMap", "localHelper", "multiplier"]
  );
  assert.equal(built.manifest.selectedSymbols.some((symbol) => symbol.name === "queueTransitive"), false);
  assert.deepEqual(built.manifest.selectedTests, ["test/limit.test.ts"]);

  assert.equal(built.manifest.evidenceReceipts.length, built.manifest.selectedFiles.length);
  assert.equal(
    new Set(built.manifest.evidenceReceipts.map((receipt) => receipt.receiptId)).size,
    built.manifest.evidenceReceipts.length
  );
  assert.equal(
    built.manifest.evidenceReceipts.some((receipt) =>
      receipt.filePath === "src/limit.ts" &&
      receipt.reasonCode === "DECLARATION" &&
      receipt.selectionDepth === 0
    ),
    true
  );
  assert.equal(
    built.manifest.evidenceReceipts.some((receipt) =>
      receipt.filePath === "src/queue.ts" &&
      receipt.reasonCode === "DIRECT_DEPENDENCY" &&
      receipt.selectionDepth === 1
    ),
    true
  );
  assert.equal(
    built.manifest.evidenceReceipts.some((receipt) =>
      receipt.filePath === "src/runtime.config.ts" &&
      receipt.reasonCode === "REQUIRED_CONFIG"
    ),
    true
  );
  assert.equal(
    built.manifest.evidenceReceipts.some((receipt) =>
      receipt.filePath === "src/types.ts" &&
      receipt.reasonCode === "SHARED_TYPE"
    ),
    true
  );
  assert.equal(
    built.manifest.evidenceReceipts.some((receipt) =>
      receipt.filePath === "test/limit.test.ts" &&
      receipt.reasonCode === "REFERENCING_TEST"
    ),
    true
  );
  assert.equal(built.manifest.evidenceGraph.some((edge) => edge.reasonCode === "TASK_TARGET"), true);
  assert.equal(built.manifest.evidenceGraph.some((edge) => edge.reasonCode === "DECLARATION"), true);
  assert.equal(built.manifest.evidenceGraph.some((edge) => edge.reasonCode === "DIRECT_DEPENDENCY"), true);
  assert.equal(built.manifest.evidenceGraph.some((edge) => edge.reasonCode === "REQUIRED_CONFIG"), true);
  assert.equal(built.manifest.evidenceGraph.some((edge) => edge.reasonCode === "REFERENCING_TEST"), true);
  assert.equal(
    new Set(built.manifest.evidenceGraph.map((edge) => edge.edgeId)).size,
    built.manifest.evidenceGraph.length
  );

  assert.deepEqual(built.manifest.workspaceSummary.files, built.manifest.selectedFiles);
  assert.deepEqual(built.manifest.workspaceSummary.tests, built.manifest.selectedTests);
  assert.equal(built.manifest.workspaceSummary.dependencyChain.includes("limitMap -> LimitQueue"), true);
  assert.equal(built.manifest.workspaceSummary.dependencyChain.includes("limitMap -> LimitOptions"), true);
  assert.equal(built.manifest.workspaceCompressionRatio > 0, true);
  assert.equal(built.manifest.workspaceCompressionRatio < 1, true);
  assert.equal(built.manifest.repositorySourceFileCount, 9);

  assert.deepEqual(built.manifest.authority.readablePaths, built.manifest.selectedFiles);
  assert.deepEqual(built.manifest.authority.forbiddenPaths, ["secret"]);
  assert.equal(built.manifest.authority.changeAuthoritySource, "task_contract");
  assert.equal(
    built.manifest.authority.taskAllowedChangeFilesHash,
    hashCanonicalJson(["src/limit.ts"])
  );
  assert.equal("allowedChangeFiles" in built.manifest.authority, false);
  assert.deepEqual(taskContract.allowedChangeFiles, ["src/limit.ts"]);
  assert.equal(built.manifest.selectedFiles.includes("src/queue.ts"), true);

  const repeated = await builder.build(request);
  assert.deepEqual(repeated, built);
  assert.equal(repeated.manifest.manifestHash, built.manifest.manifestHash);
  assert.deepEqual(repeated.manifest.evidenceReceipts, built.manifest.evidenceReceipts);
  assert.deepEqual(repeated.manifest.workspaceSummary, built.manifest.workspaceSummary);

  const lowerFileBudget = await builder.build({
    ...request,
    workspaceBudget: { ...workspaceBudget, maxFiles: 1 }
  });
  assert.equal(lowerFileBudget.status, "not_built");
  assert.equal(lowerFileBudget.manifest, null);
  assert.equal(lowerFileBudget.diagnostics[0].code, "WORKSPACE_BUDGET_EXCEEDED");

  const lowerSymbolBudget = await builder.build({
    ...request,
    workspaceBudget: { ...workspaceBudget, maxSymbols: 1 }
  });
  assert.equal(lowerSymbolBudget.status, "not_built");
  assert.equal(lowerSymbolBudget.manifest, null);
  assert.equal(lowerSymbolBudget.diagnostics[0].code, "WORKSPACE_BUDGET_EXCEEDED");

  const lowerEdgeBudget = await builder.build({
    ...request,
    workspaceBudget: { ...workspaceBudget, maxEvidenceEdges: 1 }
  });
  assert.equal(lowerEdgeBudget.status, "not_built");
  assert.equal(lowerEdgeBudget.manifest, null);
  assert.equal(lowerEdgeBudget.diagnostics[0].code, "WORKSPACE_BUDGET_EXCEEDED");

  const toolBudget = await builder.build({
    ...request,
    executionBudget: { ...executionBudget, maxToolCalls: 1 }
  });
  assert.equal(toolBudget.status, "not_built");
  assert.equal(toolBudget.manifest, null);
  assert.equal(toolBudget.diagnostics[0].code, "WORKSPACE_BUDGET_EXCEEDED");

  await write("src/duplicate.ts", `export function limitMap(): number { return 0; }\n`);
  const ambiguous = await builder.build({
    ...request,
    symbolQuery: { ...symbolQuery, candidatePaths: undefined }
  });
  assert.equal(ambiguous.status, "not_built");
  assert.equal(ambiguous.manifest, null);
  assert.equal(ambiguous.diagnostics[0].code, "WORKSPACE_AMBIGUOUS_SYMBOL");

  const missing = await builder.build({
    ...request,
    symbolQuery: { ...symbolQuery, name: "missingSymbol", candidatePaths: ["src/index.ts"] }
  });
  assert.equal(missing.status, "not_built");
  assert.equal(missing.manifest, null);
  assert.equal(missing.diagnostics[0].code, "WORKSPACE_TARGET_NOT_FOUND");

  const forbidden = await builder.build({
    ...request,
    symbolQuery: {
      ...symbolQuery,
      name: "privateLimit",
      candidatePaths: ["secret/private.ts"]
    }
  });
  assert.equal(forbidden.status, "not_built");
  assert.equal(forbidden.manifest, null);
  assert.equal(forbidden.diagnostics[0].code, "WORKSPACE_OUTSIDE_SCOPE");

  const otherSnapshot = {
    ...repository,
    commitSha: "1123456789abcdef0123456789abcdef01234567"
  };
  const otherBuild = await builder.build({
    ...request,
    repository: otherSnapshot
  });
  assert.equal(otherBuild.status, "built");
  assert.equal(otherBuild.manifest.commitSha, otherSnapshot.commitSha);
  assert.notEqual(otherBuild.manifest.manifestHash, built.manifest.manifestHash);
  assert.notEqual(otherBuild.manifest.targetSymbol.symbolId, built.manifest.targetSymbol.symbolId);

  assert.equal(Object.isFrozen(built), true);
  assert.equal(Object.isFrozen(built.manifest), true);
  assert.equal(Object.isFrozen(built.manifest.evidenceGraph), true);
  assert.equal(Object.isFrozen(built.manifest.evidenceReceipts), true);

  console.log(JSON.stringify({
    ok: true,
    decision: "e_lite_workspace_builder_ready",
    checks: [
      "deterministic-build",
      "duplicate-elimination",
      "authority-preservation",
      "selection-receipts",
      "evidence-graph",
      "workspace-budgets",
      "execution-budget",
      "ambiguity",
      "forbidden-scope",
      "missing-target",
      "snapshot-binding",
      "compression-ratio"
    ]
  }));

  await Promise.all(roots.map((directory) => fs.rm(directory, { recursive: true, force: true })));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
