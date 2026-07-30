"use strict";

const { appendFileSync } = require("node:fs");
const { createHash } = require("node:crypto");

globalThis.fetch = async (url, init) => {
  const request = url instanceof Request ? url : new Request(url, init);
  if (request.headers.get("idempotency-key")?.startsWith("sha256:") !== true) {
    throw new Error("fake provider received no stable idempotency key");
  }
  const rawBody = await request.text();
  const providerRequest = JSON.parse(rawBody);
  const mode = process.env.BOUNDED_FAKE_PROVIDER_MODE ?? "success";
  if (mode === "wait_for_abort") {
    return new Promise((_resolve, reject) => {
      request.signal.addEventListener("abort", () => {
        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
      }, { once: true });
    });
  }
  if (mode === "malformed") {
    return new Response(JSON.stringify({
      id: "resp_local_fixture",
      object: "response",
      created_at: 1,
      status: "completed",
      model: "fixture-model",
      output: [{
        id: "msg_local_fixture",
        type: "message",
        status: "completed",
        role: "assistant",
        content: [{ type: "output_text", text: "{not-json", annotations: [] }]
      }],
      usage: { input_tokens: 10, output_tokens: 2, total_tokens: 12 }
    }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  }
  const isChatCompletions = request.url.endsWith("/chat/completions");
  const instruction = JSON.parse(isChatCompletions
    ? providerRequest.messages[1].content
    : providerRequest.input[0].content[0].text);
  const target = instruction.workspaceFiles.find((file) =>
    file.authority === "change_allowed"
  );
  if (!target) throw new Error("fake provider received no change-allowed file");
  const output = {
    schemaVersion: "bounded.executor-model-output/v1",
    mutations: [{
      path: target.path,
      operation: "replace",
      expectedContentHash: target.contentHash,
      newContent: target.content.includes("normalizeName")
        ? mode === "verifier_fail"
          ? target.content
          : target.content.replace("return value;", "return value.trim();")
        : `${target.content.replace(/\s+$/, "")}\n// local provider update\n`,
      relatedPlanStepIds: [instruction.existingPlan.steps[0].stepId],
      relatedSymbolIds: target.relatedSymbols
    }],
    summary: "Local fake provider.",
    assumptions: [],
    unresolvedQuestions: []
  };
  const callLog = process.env.BOUNDED_FAKE_PROVIDER_CALL_LOG;
  if (callLog) appendFileSync(callLog, `${createHash("sha256").update(rawBody).digest("hex")}\n`);
  if (isChatCompletions) {
    return new Response(JSON.stringify({
      id: "chatcmpl_local_fixture",
      object: "chat.completion",
      created: 1,
      model: "fixture-model",
      choices: [{
        index: 0,
        message: {
          role: "assistant",
          content: JSON.stringify(output)
        },
        finish_reason: "stop",
        logprobs: null
      }],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 }
    }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "x-request-id": "req_runpod_local_fixture"
      }
    });
  }
  return new Response(JSON.stringify({
    id: "resp_local_fixture",
    object: "response",
    created_at: 1,
    status: "completed",
    model: "fixture-model",
    output: [{
      id: "msg_local_fixture",
      type: "message",
      status: "completed",
      role: "assistant",
      content: [{
        type: "output_text",
        text: JSON.stringify(output),
        annotations: []
      }]
    }],
    usage: { input_tokens: 10, output_tokens: 10, total_tokens: 20 }
  }), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
};
