import { Module } from "@nestjs/common";
import { CacheModule } from "../cache/cache.module.js";
import { QueueModule } from "../queues/queue.module.js";
import { HealthController } from "./health.controller.js";
import { PostgresModule } from "../persistence/postgres/postgres.module.js";
import { HealthDiagnosticsService } from "./health-diagnostics.service.js";

@Module({
  imports: [CacheModule, QueueModule, PostgresModule],
  controllers: [HealthController],
  providers: [HealthDiagnosticsService],
})
export class HealthModule {}
