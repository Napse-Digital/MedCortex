import { Module } from "@nestjs/common";
import { CacheModule } from "../cache/cache.module.js";
import { QueueModule } from "../queues/queue.module.js";
import { HealthController } from "./health.controller.js";
import { PostgresModule } from "../persistence/postgres/postgres.module.js";

@Module({
  imports: [CacheModule, QueueModule, PostgresModule],
  controllers: [HealthController],
})
export class HealthModule {}
