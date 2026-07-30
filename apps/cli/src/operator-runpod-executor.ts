import {
  ProductionCodingExecutorAdapter,
  RUNPOD_MODEL_CLIENT_VERSION,
  RunpodEnvironmentCredentialProvider,
  RunpodModelClientError,
  RunpodOpenAICompatibleModelClient,
  type CodingExecutorEventSink,
  type ExecutorCredentialProvider,
  type ProductionModelClient,
  type RunpodModelClientConfiguration
} from "../../../packages/integrations/src/index.js";
import type {
  OperatorExecutionAdapter,
  OperatorWorkflowRequest
} from "../../../packages/operator-workflow/src/index.js";
import { FixtureOperatorExecutionAdapter } from "./operator-fixture-executor.js";

function configurationFor(request: OperatorWorkflowRequest): RunpodModelClientConfiguration {
  const executor = request.executor;
  if (!executor?.modelId) throw new RunpodModelClientError("RUNPOD_MODEL_MISSING");
  let endpoint: RunpodModelClientConfiguration["endpoint"];
  if (executor.endpointType === "serverless") {
    const endpointId = process.env.RUNPOD_ENDPOINT_ID;
    if (!endpointId) throw new RunpodModelClientError("RUNPOD_ENDPOINT_MISSING");
    endpoint = { type: "serverless", endpointId };
  } else if (
    executor.endpointType === "custom_openai_compatible" &&
    executor.baseUrlFromEnvironment === "RUNPOD_BASE_URL"
  ) {
    const baseUrl = process.env.RUNPOD_BASE_URL;
    if (!baseUrl) throw new RunpodModelClientError("RUNPOD_ENDPOINT_MISSING");
    endpoint = { type: "custom_openai_compatible", baseUrl };
  } else {
    throw new RunpodModelClientError("RUNPOD_ENDPOINT_MISSING");
  }
  return {
    schemaVersion: RUNPOD_MODEL_CLIENT_VERSION,
    modelId: executor.modelId,
    endpoint,
    structuredOutputMode: executor.structuredOutputMode!,
    requestTimeoutMs: executor.requestTimeoutMs!,
    maxOutputTokens: executor.maxOutputTokens!,
    temperature: 0
  };
}

export class RunpodOperatorExecutionAdapter implements OperatorExecutionAdapter {
  constructor(
    private readonly credentials: ExecutorCredentialProvider =
      new RunpodEnvironmentCredentialProvider(),
    private readonly clientFactory: (
      configuration: RunpodModelClientConfiguration,
      credentials: ExecutorCredentialProvider
    ) => ProductionModelClient = (configuration, credentialProvider) =>
      new RunpodOpenAICompatibleModelClient(configuration, credentialProvider),
    private readonly events?: CodingExecutorEventSink
  ) {}

  async preflightConfiguration(request: OperatorWorkflowRequest) {
    const diagnosticCodes: string[] = [];
    if (!await this.credentials.getCredential()) {
      diagnosticCodes.push("RUNPOD_CREDENTIAL_MISSING");
    }
    try {
      configurationFor(request);
    } catch (error) {
      diagnosticCodes.push(
        error instanceof RunpodModelClientError ? error.code : "RUNPOD_INTERNAL_ERROR"
      );
    }
    return {
      ready: diagnosticCodes.length === 0,
      diagnosticCodes: [...new Set(diagnosticCodes)].sort()
    };
  }

  async execute(input: Parameters<OperatorExecutionAdapter["execute"]>[0]) {
    const configuration = configurationFor(input.request);
    const client = this.clientFactory(configuration, this.credentials);
    const codingExecutor = new ProductionCodingExecutorAdapter({
      adapterId: "runpod-coding-executor",
      modelId: configuration.modelId,
      transportRetries: 0
    }, client, this.credentials, this.events);
    return new FixtureOperatorExecutionAdapter(codingExecutor).execute(input);
  }
}
