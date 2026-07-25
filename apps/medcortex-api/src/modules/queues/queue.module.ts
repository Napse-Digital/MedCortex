import { Module } from "@nestjs/common";
import { QUEUE_PUBLISHER, QueuePublisher } from "./queue.publisher.js";
import { QUEUE_PORT } from "./queue.port.js";
import { QueueService } from "./queue.service.js";

@Module({
  providers: [
    QueueService,
    QueuePublisher,
    {
      provide: QUEUE_PORT,
      useExisting: QueueService,
    },
    {
      provide: QUEUE_PUBLISHER,
      useExisting: QueuePublisher,
    },
  ],
  exports: [QUEUE_PORT, QUEUE_PUBLISHER, QueueService, QueuePublisher],
})
export class QueueModule {}
