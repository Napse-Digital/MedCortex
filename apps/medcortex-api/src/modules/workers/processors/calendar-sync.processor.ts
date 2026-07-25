import { config } from "../../../config.js";
import type { WorkerProcessor } from "./worker-processor.js";

export class CalendarSyncProcessor implements WorkerProcessor {
  readonly queueName = "calendar-sync-events" as const;
  readonly processorName = "CalendarSyncProcessor";
  readonly concurrency = config.workerCalendarConcurrency;

  async process() {
    return {
      accepted: true,
      handledBy: this.processorName,
      mode: "event-validated",
    };
  }
}
