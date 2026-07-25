import type { IntegrationQueueName } from "./queue.names.js";

export const QUEUE_PORT = Symbol("QUEUE_PORT");

export type QueueJobInput<T = unknown> = {
  queueName: IntegrationQueueName;
  jobName: string;
  payload: T;
  idempotencyKey?: string | null;
  attempts?: number;
};

export type QueueJobResult = {
  queued: boolean;
  queueName: IntegrationQueueName;
  jobId: string | null;
  reason?: "disabled";
};

export interface QueuePort {
  enqueue<T = unknown>(input: QueueJobInput<T>): Promise<QueueJobResult>;
  enqueueRequired<T = unknown>(input: QueueJobInput<T>): Promise<QueueJobResult>;
}
