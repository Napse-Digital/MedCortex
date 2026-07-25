import { config } from "../../../config.js";
import type { WorkerProcessor } from "./worker-processor.js";

export class AiProcessingProcessor implements WorkerProcessor {
  readonly queueName = "ai-processing" as const;
  readonly processorName = "AiProcessingProcessor";
  readonly concurrency = config.workerAiConcurrency;

  async process() {
    return {
      accepted: true,
      handledBy: this.processorName,
      mode: "event-validated",
    };
  }
}
