import { config } from "../../../config.js";
import type { WorkerProcessor } from "./worker-processor.js";

export class WhatsAppEventProcessor implements WorkerProcessor {
  readonly queueName = "whatsapp-events" as const;
  readonly processorName = "WhatsAppEventProcessor";
  readonly concurrency = config.workerWhatsappConcurrency;

  async process() {
    return {
      accepted: true,
      handledBy: this.processorName,
      mode: "event-validated",
    };
  }
}
