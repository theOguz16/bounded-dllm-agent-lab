import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";

import { hashCanonicalJson } from "../../../packages/product-runtime/src/agent-event-ledger.js";
import {
  RealRepositoryBenchmarkError,
  type PreparedRepositorySnapshot,
  type RealRepositoryBenchmarkLimits,
  type RealRepositoryDefinition
} from "../../../packages/product-runtime/src/real-repository-benchmark.js";
import { canonicalizeRepositoryRelativePath } from "../../../packages/product-runtime/src/runtime-contract-foundation.js";

const IGNORED_DIRECTORIES = new Set([".git", "node_modules", "dist", "build", "coverage"]);
const ALLOWED_LICENSES = new Set(["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"]);

export interface LoadedRepositorySnapshot {
  identity: PreparedRepositorySnapshot;
  rootPath: string;
  sourceFiles: string[];
}

function git(cwd: string, args: string[], errorCode: "REAL_REPO_FETCH_FAILED" | "REAL_REPO_COMMIT_MISMATCH"): string {
  try {
    return execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "submodule.recurse=false", ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GIT_LFS_SKIP_SMUDGE: "1" }
    }).trim();
  } catch {
    throw new RealRepositoryBenchmarkError(errorCode, "Pinned repository Git operation failed.");
  }
}

function sha256(content: Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function extensionAllowed(filePath: string, definition: RealRepositoryDefinition): boolean {
  return definition.supportedExtensions.includes(path.posix.extname(filePath).toLowerCase()) ||
    filePath === definition.license.licenseFilePath;
}

export async function loadPreparedRepositorySnapshot(
  checkoutPath: string,
  definition: RealRepositoryDefinition,
  limits: RealRepositoryBenchmarkLimits
): Promise<LoadedRepositorySnapshot> {
  let checkoutRoot: string;
  try {
    checkoutRoot = await realpath(checkoutPath);
  } catch {
    throw new RealRepositoryBenchmarkError("REAL_REPO_SNAPSHOT_UNAVAILABLE", "Prepared repository snapshot is unavailable.");
  }
  let root = checkoutRoot;
  if (definition.repositoryRoot !== undefined) {
    const repositoryRoot = canonicalizeRepositoryRelativePath(definition.repositoryRoot);
    try {
      root = await realpath(path.join(checkoutRoot, ...repositoryRoot.split("/")));
    } catch {
      throw new RealRepositoryBenchmarkError("REAL_REPO_SNAPSHOT_UNAVAILABLE", "Declared repository root is unavailable.");
    }
    if (root !== checkoutRoot && !root.startsWith(`${checkoutRoot}${path.sep}`)) {
      throw new RealRepositoryBenchmarkError("REAL_REPO_SYMLINK_ESCAPE", "Declared repository root escapes checkout.");
    }
  }
  const actualCommit = git(checkoutRoot, ["rev-parse", "HEAD"], "REAL_REPO_COMMIT_MISMATCH");
  if (actualCommit !== definition.commitSha) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_COMMIT_MISMATCH", "Prepared repository commit does not match corpus.");
  }
  if (!ALLOWED_LICENSES.has(definition.license.spdxId)) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_LICENSE_NOT_ALLOWED", "Repository license is not allowed.");
  }
  const records: { path: string; contentHash: string; bytes: number }[] = [];
  const sourceFiles: string[] = [];
  let totalBytes = 0;
  const visit = async (relativeDirectory: string): Promise<void> => {
    const absoluteDirectory = path.join(root, ...relativeDirectory.split("/").filter(Boolean));
    const entries = await readdir(absoluteDirectory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const relativePath = canonicalizeRepositoryRelativePath(
        relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name
      );
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) await visit(relativePath);
        continue;
      }
      const absolutePath = path.join(root, ...relativePath.split("/"));
      const stat = await lstat(absolutePath);
      if (stat.isSymbolicLink()) {
        let target: string;
        try {
          target = await realpath(absolutePath);
        } catch {
          // Dangling fixture symlinks cannot be followed and therefore cannot
          // leak bytes outside the checkout. They are excluded from the source snapshot.
          continue;
        }
        if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
          throw new RealRepositoryBenchmarkError("REAL_REPO_SYMLINK_ESCAPE", "Repository symlink escapes checkout root.");
        }
        continue;
      }
      if (!stat.isFile() || !extensionAllowed(relativePath, definition)) continue;
      if (stat.size > limits.maxSingleFileBytes) {
        throw new RealRepositoryBenchmarkError("REAL_REPO_SINGLE_FILE_TOO_LARGE", "Repository file exceeds benchmark limit.");
      }
      const content = await readFile(absolutePath);
      if (content.includes(0)) continue;
      totalBytes += content.byteLength;
      if (totalBytes > limits.maxBytesPerRepository) {
        throw new RealRepositoryBenchmarkError("REAL_REPO_BYTE_LIMIT_EXCEEDED", "Repository bytes exceed benchmark limit.");
      }
      records.push({ path: relativePath, contentHash: sha256(content), bytes: content.byteLength });
      if (relativePath !== definition.license.licenseFilePath) sourceFiles.push(relativePath);
      if (records.length > limits.maxFilesPerRepository) {
        throw new RealRepositoryBenchmarkError("REAL_REPO_FILE_LIMIT_EXCEEDED", "Repository files exceed benchmark limit.");
      }
    }
  };
  await visit("");
  if (!records.some((record) => record.path === definition.license.licenseFilePath)) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_LICENSE_NOT_ALLOWED", "Declared repository license file is missing.");
  }
  records.sort((left, right) => left.path.localeCompare(right.path));
  const contentTreeHash = hashCanonicalJson(records);
  const dirty = git(checkoutRoot, ["status", "--porcelain=v1", "--untracked-files=all"], "REAL_REPO_COMMIT_MISMATCH");
  if (dirty.length > 0) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_INTEGRITY_MISMATCH", "Prepared repository contains changes outside the pinned commit.");
  }
  if (definition.snapshotIntegrity.treeHash !== undefined &&
      definition.snapshotIntegrity.treeHash !== contentTreeHash) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_INTEGRITY_MISMATCH", "Repository content tree hash does not match corpus.");
  }
  if (definition.snapshotIntegrity.archiveSha256 !== undefined) {
    let archive: Buffer;
    try {
      archive = execFileSync("git", ["-c", "core.hooksPath=/dev/null", "archive", "--format=tar", definition.commitSha], {
        cwd: checkoutRoot,
        stdio: ["ignore", "pipe", "pipe"]
      });
    } catch {
      throw new RealRepositoryBenchmarkError("REAL_REPO_INTEGRITY_MISMATCH", "Pinned repository archive could not be verified.");
    }
    if (sha256(archive) !== definition.snapshotIntegrity.archiveSha256) {
      throw new RealRepositoryBenchmarkError("REAL_REPO_INTEGRITY_MISMATCH", "Repository archive hash does not match corpus.");
    }
  }
  return {
    identity: {
      repositoryId: definition.repositoryId,
      commitSha: definition.commitSha,
      canonicalRootId: hashCanonicalJson({
        repositoryId: definition.repositoryId,
        commitSha: definition.commitSha,
        repositoryRoot: definition.repositoryRoot ?? ""
      }),
      contentTreeHash,
      fileCount: records.length,
      totalBytes
    },
    rootPath: root,
    sourceFiles: sourceFiles.sort()
  };
}

export async function prepareRepository(
  cacheRoot: string,
  definition: RealRepositoryDefinition,
  limits: RealRepositoryBenchmarkLimits
): Promise<LoadedRepositorySnapshot> {
  const checkoutPath = path.resolve(cacheRoot, definition.repositoryId);
  if (path.dirname(checkoutPath) !== path.resolve(cacheRoot)) {
    throw new RealRepositoryBenchmarkError("REAL_REPO_FETCH_FAILED", "Repository ID is not a safe cache segment.");
  }
  await mkdir(checkoutPath, { recursive: true });
  try {
    git(checkoutPath, ["init", "--quiet"], "REAL_REPO_FETCH_FAILED");
    const remotes = git(checkoutPath, ["remote"], "REAL_REPO_FETCH_FAILED").split("\n").filter(Boolean);
    if (!remotes.includes("origin")) {
      git(checkoutPath, ["remote", "add", "origin", definition.source.remoteUrl], "REAL_REPO_FETCH_FAILED");
    } else {
      git(checkoutPath, ["remote", "set-url", "origin", definition.source.remoteUrl], "REAL_REPO_FETCH_FAILED");
    }
    git(checkoutPath, ["fetch", "--depth=1", "--no-tags", "origin", definition.commitSha], "REAL_REPO_FETCH_FAILED");
    git(checkoutPath, ["checkout", "--detach", "--force", definition.commitSha], "REAL_REPO_FETCH_FAILED");
  } catch (error) {
    if (error instanceof RealRepositoryBenchmarkError) throw error;
    throw new RealRepositoryBenchmarkError("REAL_REPO_FETCH_FAILED", "Pinned repository fetch failed.");
  }
  return loadPreparedRepositorySnapshot(checkoutPath, definition, limits);
}
