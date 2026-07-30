#!/usr/bin/env node
"use strict";

if (!process.argv.includes("--provider")) {
  process.argv.push("--provider", "runpod");
}

const { baseResult, deepFreeze, main } = require("./production-executor-live.cjs");

main().catch(() => {
  const result = deepFreeze(baseResult({
    status: "failed",
    providerType: "runpod",
    diagnostics: [{ code: "LIVE_ACCEPTANCE_PROVIDER_FAILED", phase: "internal" }]
  }));
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exitCode = 1;
});
