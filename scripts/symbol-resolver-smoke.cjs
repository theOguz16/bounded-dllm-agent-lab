#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const {
    RESOLVED_SYMBOL_SCHEMA_VERSION,
    SYMBOL_RESOLVER_VERSION,
    TypeScriptJavaScriptSymbolResolver
  } = await import("../dist/packages/product-runtime/src/canonical-runtime.js");
  assert.equal(RESOLVED_SYMBOL_SCHEMA_VERSION, "bounded.resolved-symbol/v1");
  assert.equal(SYMBOL_RESOLVER_VERSION, "bounded.symbol-resolver/v1");

  const roots = [];
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "symbol-resolver-"));
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), "symbol-resolver-outside-"));
  roots.push(root, outside);
  const write = async (file, content) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
  };

  await write("src/types.ts", `
export interface QueueOptions { concurrency: number }
export type LimitValue = number | string;
`);
  await write("src/queue.ts", `
export function transitiveOnly(): number { return 1; }
export function helper(): number { return transitiveOnly(); }
export class Queue {
  size = 0;
  enqueue(value: number): number { this.size += value; return this.size; }
}
`);
  await write("src/limiter.ts", `
import externalThing from "external-package";
import { Queue, helper } from "./queue";
import type { QueueOptions } from "./types";
export function limitMap(options: QueueOptions): number {
  void externalThing;
  const queue = new Queue();
  return queue.enqueue(options.concurrency) + helper();
}
export class Limiter {
  count = 0;
  run(): number { return limitMap({ concurrency: 1 }); }
}
export default class DefaultLimiter {
  execute(): number { return limitMap({ concurrency: 1 }); }
}
`);
  await write("src/index.ts", `
export { limitMap, default as DefaultLimiter } from "./limiter";
export * from "./queue";
`);
  await write("src/duplicate.ts", `export function limitMap(): number { return 0; }\n`);
  await write("src/kinds.ts", `
export interface Shared { value: number }
export const Shared = 1;
export enum Mode { Fast, Safe }
`);
  await write("src/consumer.ts", `
import DefaultAlias, { limitMap as mapped } from "./limiter";
import { Queue, limitMap } from "./index";
export const values = [DefaultAlias, mapped, Queue, limitMap];
`);
  await write("src/javascript.js", `
export const jsValue = 1;
export function jsFunction() { return jsValue; }
`);
  await write("src/broken.ts", `export function broken(\n`);
  await write("secret/hidden.ts", `export function secretSymbol(): string { return "hidden"; }\n`);
  await write("test/limiter.test.ts", `
import { limitMap } from "../src";
void limitMap({ concurrency: 1 });
`);
  await write("test/similar.test.ts", `const unrelated = "limitMap filename-only false positive";\n`);
  await write("test/default.spec.tsx", `
import DefaultLimiter from "../src/limiter";
void new DefaultLimiter();
`);
  await write("tests/queue.spec.js", `
import { Queue } from "../src/index.js";
void new Queue();
`);
  await write("__tests__/namespace.test.ts", `
import * as runtime from "../src";
void runtime.limitMap({ concurrency: 1 });
`);
  await write("README.md", "# fixture\n");
  await fs.writeFile(path.join(outside, "escape.ts"), `export function escaped() { return true; }\n`, "utf8");
  await fs.symlink(path.join(outside, "escape.ts"), path.join(root, "src", "escape.ts"));

  const snapshot = {
    repositoryId: "repository.fixture",
    commitSha: "0123456789abcdef0123456789abcdef01234567",
    rootPath: root
  };
  const readablePaths = ["src", "test", "tests", "__tests__"];
  const forbiddenPaths = ["secret"];
  const resolver = new TypeScriptJavaScriptSymbolResolver();
  const resolve = (name, extra = {}) => resolver.resolveSymbol(snapshot, {
    name,
    readablePaths,
    forbiddenPaths,
    ...extra
  });

  const namedFunction = await resolve("limitMap", { candidatePaths: ["src/limiter.ts"] });
  assert.equal(namedFunction.status, "resolved");
  assert.equal(namedFunction.matches[0].kind, "function");
  assert.equal(namedFunction.matches[0].exported, true);
  assert.equal(namedFunction.matches[0].repositoryId, snapshot.repositoryId);
  assert.equal(namedFunction.matches[0].commitSha, snapshot.commitSha);
  assert.equal(path.isAbsolute(namedFunction.matches[0].filePath), false);

  const exportedClass = await resolve("Queue", { candidatePaths: ["src/queue.ts"] });
  assert.equal(exportedClass.status, "resolved");
  assert.equal(exportedClass.matches[0].kind, "class");

  const interfaceResult = await resolve("QueueOptions");
  assert.equal(interfaceResult.status, "resolved");
  assert.equal(interfaceResult.matches[0].kind, "interface");
  const typeResult = await resolve("LimitValue");
  assert.equal(typeResult.status, "resolved");
  assert.equal(typeResult.matches[0].kind, "type");

  const defaultResult = await resolve("DefaultAlias", { importerPath: "src/consumer.ts" });
  assert.equal(defaultResult.status, "resolved");
  assert.equal(defaultResult.matches[0].name, "DefaultLimiter");
  assert.equal(defaultResult.matches[0].defaultExport, true);

  const methodResult = await resolve("run", {
    candidatePaths: ["src/limiter.ts"],
    preferredKinds: ["method"]
  });
  assert.equal(methodResult.status, "resolved");
  assert.equal(methodResult.matches[0].kind, "method");
  const propertyResult = await resolve("count", { candidatePaths: ["src/limiter.ts"] });
  assert.equal(propertyResult.status, "resolved");
  assert.equal(propertyResult.matches[0].kind, "property");
  const enumResult = await resolve("Mode");
  assert.equal(enumResult.status, "resolved");
  assert.equal(enumResult.matches[0].kind, "enum");

  const ambiguous = await resolve("limitMap");
  assert.equal(ambiguous.status, "ambiguous");
  assert.equal(ambiguous.matches.length, 2, JSON.stringify(ambiguous.matches));
  assert.equal(ambiguous.diagnostics.some((entry) => entry.code === "SYMBOL_AMBIGUOUS"), true);

  const preferredKind = await resolve("Shared", {
    candidatePaths: ["src/kinds.ts"],
    preferredKinds: ["variable"]
  });
  assert.equal(preferredKind.status, "resolved");
  assert.equal(preferredKind.matches[0].kind, "variable");

  const candidateNarrowing = await resolve("limitMap", { candidatePaths: ["src/duplicate.ts"] });
  assert.equal(candidateNarrowing.status, "resolved");
  assert.equal(candidateNarrowing.matches[0].filePath, "src/duplicate.ts");

  const namedImport = await resolve("mapped", { importerPath: "src/consumer.ts" });
  assert.equal(namedImport.status, "resolved");
  assert.equal(namedImport.matches[0].filePath, "src/limiter.ts");
  const reexport = await resolve("limitMap", {
    candidatePaths: ["src/index.ts"],
    preferredKinds: ["function"]
  });
  assert.equal(reexport.status, "resolved");
  assert.equal(reexport.matches[0].filePath, "src/limiter.ts");
  const exportStar = await resolve("Queue", { candidatePaths: ["src/index.ts"] });
  assert.equal(exportStar.status, "resolved");
  assert.equal(exportStar.matches[0].filePath, "src/queue.ts");
  const relativeIndex = await resolve("limitMap", { importerPath: "test/limiter.test.ts" });
  assert.equal(relativeIndex.status, "resolved");
  assert.equal(relativeIndex.matches[0].filePath, "src/limiter.ts");
  const namespaceImport = await resolve("runtime.limitMap", {
    importerPath: "__tests__/namespace.test.ts"
  });
  assert.equal(namespaceImport.status, "resolved");
  assert.equal(namespaceImport.matches[0].filePath, "src/limiter.ts");

  const javascript = await resolve("jsFunction");
  assert.equal(javascript.status, "resolved");
  assert.equal(javascript.matches[0].language, "javascript");

  const forbidden = await resolve("secretSymbol", {
    readablePaths: ["src", "secret"],
    forbiddenPaths: ["secret"]
  });
  assert.equal(forbidden.status, "outside_scope");
  assert.deepEqual(forbidden.matches, []);
  assert.equal(JSON.stringify(forbidden).includes(root), false);
  assert.equal(JSON.stringify(forbidden).includes("hidden"), false);

  const unreadable = await resolver.resolveSymbol(snapshot, {
    name: "secretSymbol",
    readablePaths: ["src"],
    forbiddenPaths: []
  });
  assert.equal(unreadable.status, "outside_scope");
  assert.deepEqual(unreadable.matches, []);

  const traversal = await resolve("escaped", { candidatePaths: ["../escape.ts"] });
  assert.equal(traversal.status, "outside_scope");
  assert.equal(JSON.stringify(traversal).includes(outside), false);
  const symlink = await resolve("escaped", { candidatePaths: ["src/escape.ts"] });
  assert.equal(symlink.status, "outside_scope");
  assert.deepEqual(symlink.matches, []);
  const unsupported = await resolve("readme", { candidatePaths: ["README.md"], readablePaths: ["README.md"] });
  assert.equal(unsupported.status, "unsupported_file");
  const parseFailed = await resolve("broken", { candidatePaths: ["src/broken.ts"] });
  assert.equal(parseFailed.status, "parse_failed");
  const notFound = await resolve("doesNotExist", { candidatePaths: ["src/limiter.ts"] });
  assert.equal(notFound.status, "not_found");

  assert.equal(
    namedFunction.diagnostics.some((entry) => entry.code === "SYMBOL_EXTERNAL_DEPENDENCY"),
    true
  );
  const dependencies = await resolver.resolveDirectDependencies(
    snapshot,
    namedFunction.matches[0],
    { readablePaths, forbiddenPaths }
  );
  assert.deepEqual(
    dependencies.map((entry) => entry.name).sort(),
    ["Queue", "QueueOptions", "helper"]
  );
  assert.equal(dependencies.some((entry) => entry.name === "transitiveOnly"), false);

  const tests = await resolver.findReferencingTests(
    snapshot,
    namedFunction.matches[0],
    { readablePaths, forbiddenPaths }
  );
  assert.deepEqual(tests, ["__tests__/namespace.test.ts", "test/limiter.test.ts"]);
  assert.equal(tests.includes("test/similar.test.ts"), false);

  const queueTests = await resolver.findReferencingTests(
    snapshot,
    exportedClass.matches[0],
    { readablePaths, forbiddenPaths }
  );
  assert.deepEqual(queueTests, ["tests/queue.spec.js"]);
  const defaultTests = await resolver.findReferencingTests(
    snapshot,
    defaultResult.matches[0],
    { readablePaths, forbiddenPaths }
  );
  assert.deepEqual(defaultTests, ["test/default.spec.tsx"]);

  const repeated = await resolve("limitMap", { candidatePaths: ["src/limiter.ts"] });
  assert.deepEqual(repeated, namedFunction);
  assert.equal(repeated.matches[0].symbolId, namedFunction.matches[0].symbolId);
  const otherSnapshot = { ...snapshot, commitSha: "1123456789abcdef0123456789abcdef01234567" };
  const otherCommit = await resolver.resolveSymbol(otherSnapshot, {
    name: "limitMap",
    candidatePaths: ["src/limiter.ts"],
    readablePaths,
    forbiddenPaths
  });
  assert.equal(otherCommit.status, "resolved");
  assert.notEqual(otherCommit.matches[0].symbolId, namedFunction.matches[0].symbolId);
  assert.equal(otherCommit.matches[0].commitSha, otherSnapshot.commitSha);

  const fileBudget = new TypeScriptJavaScriptSymbolResolver({
    maxFilesScanned: 1,
    maxBytesRead: 1024 * 1024,
    maxSymbolsReturned: 10
  });
  const fileBudgetResult = await fileBudget.resolveSymbol(snapshot, {
    name: "limitMap",
    readablePaths,
    forbiddenPaths
  });
  assert.equal(fileBudgetResult.status, "not_found");
  assert.deepEqual(fileBudgetResult.matches, []);
  assert.equal(fileBudgetResult.diagnostics.some((entry) => entry.code === "SYMBOL_RESOLVER_FILE_BUDGET_EXCEEDED"), true);
  assert.equal(fileBudgetResult.diagnostics.some((entry) => entry.code === "SYMBOL_RESOLVER_BUDGET_EXCEEDED"), true);

  const byteBudget = new TypeScriptJavaScriptSymbolResolver({
    maxFilesScanned: 100,
    maxBytesRead: 1,
    maxSymbolsReturned: 10
  });
  const byteBudgetResult = await byteBudget.resolveSymbol(snapshot, {
    name: "limitMap",
    readablePaths,
    forbiddenPaths
  });
  assert.equal(byteBudgetResult.status, "not_found");
  assert.equal(byteBudgetResult.diagnostics.some((entry) => entry.code === "SYMBOL_RESOLVER_BYTE_BUDGET_EXCEEDED"), true);

  const resultBudget = new TypeScriptJavaScriptSymbolResolver({
    maxFilesScanned: 100,
    maxBytesRead: 1024 * 1024,
    maxSymbolsReturned: 1
  });
  const resultBudgetResult = await resultBudget.resolveSymbol(snapshot, {
    name: "limitMap",
    readablePaths,
    forbiddenPaths
  });
  assert.equal(resultBudgetResult.status, "not_found");
  assert.deepEqual(resultBudgetResult.matches, []);
  assert.equal(resultBudgetResult.diagnostics.some((entry) => entry.code === "SYMBOL_RESOLVER_RESULT_BUDGET_EXCEEDED"), true);

  assert.equal(Object.isFrozen(namedFunction), true);
  assert.equal(Object.isFrozen(namedFunction.matches), true);
  assert.equal(Object.isFrozen(namedFunction.matches[0]), true);

  console.log(JSON.stringify({
    ok: true,
    decision: "canonical_symbol_resolver_ready",
    checks: [
      "declarations",
      "ambiguity",
      "imports-exports",
      "scope-symlink-traversal",
      "direct-dependencies",
      "referencing-tests",
      "snapshot-determinism",
      "resolver-budgets",
      "immutability"
    ]
  }));

  await Promise.all(roots.map((directory) => fs.rm(directory, { recursive: true, force: true })));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
