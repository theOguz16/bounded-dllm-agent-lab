import {
  EnvironmentExecutorCredentialProvider,
  OpenAIResponsesProductionModelClient,
  ProductionCodingExecutorAdapter,
  type CodingExecutorEventSink,
  type ExecutorCredentialProvider,
  type ProductionModelClient
} from "../../../packages/integrations/src/index.js";
import type { OperatorExecutionAdapter } from "../../../packages/operator-workflow/src/index.js";
import { FixtureOperatorExecutionAdapter } from "./operator-fixture-executor.js";

export class ProductionOperatorExecutionAdapter implements OperatorExecutionAdapter {
  private readonly client: ProductionModelClient;
  private readonly credentials: ExecutorCredentialProvider;

  constructor(
    client?: ProductionModelClient,
    credentials: ExecutorCredentialProvider = new EnvironmentExecutorCredentialProvider(),
    private readonly events?: CodingExecutorEventSink
  ) {
    this.credentials = credentials;
    this.client = client ?? new OpenAIResponsesProductionModelClient(credentials);
  }

  async execute(input: Parameters<OperatorExecutionAdapter["execute"]>[0]) {
    const modelId = input.request.executor?.modelId?.trim();
    if (!modelId) {
      throw Object.assign(new Error("Production executor modelId is required."), {
        code: "EXECUTOR_CONFIGURATION_INVALID"
      });
    }
    const codingExecutor = new ProductionCodingExecutorAdapter(
      {
        adapterId: "production-coding-executor",
        modelId,
        transportRetries: 0
      },
      this.client,
      this.credentials,
      this.events
    );
    return new FixtureOperatorExecutionAdapter(codingExecutor).execute(input);
  }
}
