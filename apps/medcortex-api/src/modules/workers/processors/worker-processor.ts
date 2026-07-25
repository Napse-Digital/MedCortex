import type { Job } from "bullmq";
import type pino from "pino";
import type { CortexEvent } from "../../events/cortex-event.js";
import type { IntegrationQueueName } from "../../queues/queue.names.js";

export type WorkerProcessContext = {
  job: Job;
  logger: pino.Logger;
};

export interface WorkerProcessor {
  readonly queueName: IntegrationQueueName;
  readonly processorName: string;
  readonly concurrency: number;
  process(
    event: CortexEvent,
    context: WorkerProcessContext
  ): Promise<Record<string, unknown>>;
}
