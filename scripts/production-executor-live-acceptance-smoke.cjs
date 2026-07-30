#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn, spawnSync } = require("node:child_process");
const { mkdir, mkdtemp, readFile, readdir, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

(async () => {
  const temporary = await mkdtemp(join(tmpdir(), "production-live-harness-"));
  const liveScript = join(process.cwd(), "scripts", "production-executor-live.cjs");
  const preload = join(process.cwd(), "scripts", "production-executor-fake-fetch.cjs");
  const baseEnvironment = {
    ...process.env,
    OPENAI_API_KEY: "",
    OPENAI_MODEL: "",
    NODE_OPTIONS: ""
  };
  const run = (args, environment = {}) => {
    const execution = spawnSync(process.execPath, [liveScript, ...args], {
      cwd: process.cwd(),
      encoding: "utf8",
      env: { ...baseEnvironment, ...environment }
    });
    assert.equal(execution.stderr.includes("sk-acceptance-secret"), false);
    return {
      ...execution,
      result: JSON.parse(execution.stdout.trim())
    };
  };

  const noFlags = run([]);
  assert.equal(noFlags.status, 0);
  assert.equal(noFlags.result.status, "skipped");
  assert.equal(
    noFlags.result.diagnostics[0].code,
    "LIVE_ACCEPTANCE_EXPLICIT_CONFIRMATION_REQUIRED"
  );

  const noCredential = run(["--execute-provider", "--confirm-live"], {
    OPENAI_MODEL: "fixture-model"
  });
  assert.equal(noCredential.status, 0);
  assert.equal(noCredential.result.status, "skipped");
  assert.equal(
    noCredential.result.diagnostics[0].code,
    "LIVE_ACCEPTANCE_CREDENTIAL_MISSING"
  );

  const noModel = run(["--execute-provider", "--confirm-live"], {
    OPENAI_API_KEY: "sk-acceptance-secret"
  });
  assert.equal(noModel.status, 0);
  assert.equal(noModel.result.status, "skipped");
  assert.equal(noModel.result.diagnostics[0].code, "LIVE_ACCEPTANCE_MODEL_MISSING");

  const externalRepository = run([
    "--execute-provider", "--confirm-live", "--repository", temporary
  ], {
    OPENAI_API_KEY: "sk-acceptance-secret",
    OPENAI_MODEL: "fixture-model"
  });
  assert.equal(externalRepository.status, 1);
  assert.equal(
    externalRepository.result.diagnostics[0].code,
    "LIVE_ACCEPTANCE_REPOSITORY_NOT_ALLOWED"
  );
  assert.equal(externalRepository.result.executor.providerCallCount, 0);

  const interceptedEnvironment = {
    OPENAI_API_KEY: "sk-acceptance-secret",
    OPENAI_MODEL: "fixture-model",
    OPENAI_BASE_URL: "https://fixture.invalid/v1",
    NODE_OPTIONS: `--require=${preload}`
  };
  const successOutput = join(temporary, "success");
  const success = run([
    "--execute-provider", "--confirm-live", "--output", successOutput
  ], interceptedEnvironment);
  assert.equal(success.status, 0, `${success.stdout}\n${success.stderr}`);
  assert.equal(success.result.status, "passed");
  assert.equal(success.result.executor.providerCallCount, 1);
  assert.equal(success.result.workspace.selectedFileCount, 2);
  assert.equal(success.result.mutation.changedFileCount, 1);
  assert.equal(success.result.verification.passed, true);
  assert.equal(success.result.artifact.produced, true);
  assert.equal(success.result.artifact.valid, true);
  assert.equal(success.result.budget.exceeded, false);
  assert.deepEqual((await readdir(successOutput)).sort(), [
    "production-executor-live-result.json",
    "production-executor-live-summary.md"
  ]);
  const safeJson = await readFile(
    join(successOutput, "production-executor-live-result.json"),
    "utf8"
  );
  const safeMarkdown = await readFile(
    join(successOutput, "production-executor-live-summary.md"),
    "utf8"
  );
  for (const unsafe of [
    "sk-acceptance-secret",
    "Authorization",
    "export function normalizeName",
    "UNTRUSTED_REPOSITORY_DATA",
    temporary
  ]) {
    assert.equal(safeJson.includes(unsafe), false);
    assert.equal(safeMarkdown.includes(unsafe), false);
  }

  const malformed = run([
    "--execute-provider", "--confirm-live", "--output", join(temporary, "malformed")
  ], {
    ...interceptedEnvironment,
    BOUNDED_FAKE_PROVIDER_MODE: "malformed"
  });
  assert.equal(malformed.status, 1);
  assert.equal(malformed.result.status, "failed");
  assert.equal(malformed.result.executor.providerCallCount, 1);
  assert.equal(malformed.result.artifact.produced, false);
  assert.ok(malformed.result.diagnostics.some((item) =>
    item.code === "LIVE_ACCEPTANCE_RESPONSE_INVALID"
  ));

  const verifierFailure = run([
    "--execute-provider", "--confirm-live", "--output", join(temporary, "verifier")
  ], {
    ...interceptedEnvironment,
    BOUNDED_FAKE_PROVIDER_MODE: "verifier_fail"
  });
  assert.equal(verifierFailure.status, 1);
  assert.equal(verifierFailure.result.status, "failed");
  assert.equal(verifierFailure.result.executor.providerCallCount, 1);
  assert.equal(verifierFailure.result.artifact.produced, false);
  assert.ok(verifierFailure.result.diagnostics.some((item) =>
    item.code === "LIVE_ACCEPTANCE_VERIFIER_FAILED"
  ));

  const abortOutput = join(temporary, "abort");
  const abortExecution = await new Promise((resolveExecution) => {
    const child = spawn(process.execPath, [
      liveScript, "--execute-provider", "--confirm-live", "--output", abortOutput
    ], {
      cwd: process.cwd(),
      env: {
        ...baseEnvironment,
        ...interceptedEnvironment,
        BOUNDED_FAKE_PROVIDER_MODE: "wait_for_abort"
      }
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    setTimeout(() => child.kill("SIGTERM"), 1_000);
    child.on("close", (status) => {
      resolveExecution({ status, stdout, stderr, result: JSON.parse(stdout.trim()) });
    });
  });
  assert.equal(abortExecution.status, 1);
  assert.equal(abortExecution.result.executor.providerCallCount, 1);
  assert.equal(abortExecution.result.artifact.produced, false);
  assert.ok(abortExecution.result.diagnostics.some((item) =>
    item.code === "LIVE_ACCEPTANCE_ABORTED"
  ));

  const liveModule = require("./production-executor-live.cjs");
  assert.equal(Object.isFrozen(liveModule.deepFreeze(liveModule.baseResult())), true);
  const worktree = join(temporary, "worktree-check");
  await mkdir(join(worktree, "src"), { recursive: true });
  await mkdir(join(worktree, "test"), { recursive: true });
  await writeFile(join(worktree, "src", "service.ts"), "export const value = 1;\n");
  await writeFile(join(worktree, "test", "service.test.ts"), "void 1;\n");
  execFileSync("git", ["init", "-q", "-b", "fixture", worktree]);
  execFileSync("git", ["config", "user.name", "Fixture"], { cwd: worktree });
  execFileSync("git", ["config", "user.email", "fixture@example.invalid"], {
    cwd: worktree
  });
  execFileSync("git", ["add", "."], { cwd: worktree });
  execFileSync("git", ["commit", "-qm", "fixture"], { cwd: worktree });
  const before = await (async () => {
    const status = execFileSync("git", ["status", "--porcelain"], {
      cwd: worktree,
      encoding: "utf8"
    }).trim();
    assert.equal(status, "");
    return {
      status: "",
      head: execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: worktree, encoding: "utf8"
      }).trim(),
      branches: "fixture",
      commitCount: "1",
      serviceHash: `sha256:${require("node:crypto").createHash("sha256")
        .update("export const value = 1;\n").digest("hex")}`,
      testHash: `sha256:${require("node:crypto").createHash("sha256")
        .update("void 1;\n").digest("hex")}`
    };
  })();
  await writeFile(join(worktree, "src", "service.ts"), "export const value = 2;\n");
  assert.equal((await liveModule.verifySnapshot(worktree, before)).unchanged, false);

  console.log(JSON.stringify({
    ok: true,
    checks: [
      "two-flag-guard",
      "credential-skip",
      "model-skip",
      "fixture-allowlist",
      "preflight-no-call",
      "single-provider-call",
      "bounded-workspace",
      "structured-mutation",
      "semantic-verifier",
      "artifact-validation",
      "safe-output-files",
      "malformed-response",
      "abort",
      "worktree-mutation-detection"
    ]
  }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
