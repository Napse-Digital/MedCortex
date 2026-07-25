import { Inject, Injectable } from "@nestjs/common";
import type { CortexEvent } from "../events/cortex-event.js";
import type { IntegrationQueueName } from "./queue.names.js";
import type { QueueJobResult } from "./queue.port.js";
import { QueueService } from "./queue.service.js";

export const QUEUE_PUBLISHER = Symbol("QUEUE_PUBLISHER");

export interface QueuePublisherPort {
  publishEvent(
    queueName: IntegrationQueueName,
    event: CortexEvent
  ): Promise<QueueJobResult>;
}

@Injectable()
export class QueuePublisher implements QueuePublisherPort {
  constructor(@Inject(QueueService) private readonly queues: QueueService) {}

  publishEvent(queueName: IntegrationQueueName, event: CortexEvent) {
    return this.queues.enqueueRequired({
      queueName,
      jobName: event.type,
      payload: event,
      idempotencyKey: event.idempotencyKey,
    });
  }
}
