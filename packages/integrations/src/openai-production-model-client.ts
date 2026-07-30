import OpenAI from "openai";

import type {
  ExecutorCredentialProvider,
  ProductionModelClient,
  ProductionModelRequest,
  ProductionModelResponse
} from "./coding-executor.js";

export class EnvironmentExecutorCredentialProvider implements ExecutorCredentialProvider {
  constructor(private readonly environmentName = "OPENAI_API_KEY") {}

  async getCredential(): Promise<string> {
    return process.env[this.environmentName] ?? "";
  }
}

export class OpenAIResponsesProductionModelClient implements ProductionModelClient {
  constructor(private readonly credentialProvider: ExecutorCredentialProvider) {}

  async execute(
    request: ProductionModelRequest,
    options: { abortSignal?: AbortSignal }
  ): Promise<ProductionModelResponse> {
    const apiKey = await this.credentialProvider.getCredential();
    const client = new OpenAI({ apiKey, maxRetries: 0 });
    const response = await client.responses.create({
      model: request.modelId,
      input: [{
        role: "developer",
        content: [{ type: "input_text", text: request.instruction }]
      }],
      text: {
        format: {
          type: "json_schema",
          name: "bounded_coding_executor_output",
          strict: true,
          schema: request.outputSchema
        }
      },
      ...(request.outputTokenLimit === undefined
        ? {}
        : { max_output_tokens: request.outputTokenLimit })
    }, {
      signal: options.abortSignal,
      idempotencyKey: request.requestKey,
      headers: { "Idempotency-Key": request.requestKey }
    });
    let output: unknown;
    try {
      output = JSON.parse(response.output_text);
    } catch {
      output = null;
    }
    return {
      output,
      usage: {
        inputTokens: response.usage?.input_tokens,
        outputTokens: response.usage?.output_tokens,
        totalTokens: response.usage?.total_tokens
      },
      providerRequestId: response.id
    };
  }
}
