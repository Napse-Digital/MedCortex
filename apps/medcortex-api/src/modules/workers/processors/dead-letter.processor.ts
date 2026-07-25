import type { WorkerProcessor } from "./worker-processor.js";

export class DeadLetterProcessor implements WorkerProcessor {
  readonly queueName = "dead-letter" as const;
  readonly processorName = "DeadLetterProcessor";
  readonly concurrency = 1;

  async process() {
    return {
      accepted: true,
      handledBy: this.processorName,
      mode: "dead-letter-triage-placeholder",
    };
  }
}
