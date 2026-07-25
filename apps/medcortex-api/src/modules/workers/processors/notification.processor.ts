import { config } from "../../../config.js";
import type { WorkerProcessor } from "./worker-processor.js";

export class NotificationProcessor implements WorkerProcessor {
  readonly queueName = "notifications" as const;
  readonly processorName = "NotificationProcessor";
  readonly concurrency = config.workerNotificationsConcurrency;

  async process() {
    return {
      accepted: true,
      handledBy: this.processorName,
      mode: "event-validated",
    };
  }
}
