import { Module } from "@nestjs/common";
import { ObservabilityModule } from "../../common/observability/observability.module.js";
import { BillingModule } from "../billing/billing.module.js";
import { InfrastructureModule } from "../infrastructure/infrastructure.module.js";
import { QueueModule } from "../queues/queue.module.js";
import { WorkerRuntimeService } from "./worker-runtime.service.js";

@Module({
  imports: [InfrastructureModule, ObservabilityModule, QueueModule, BillingModule],
  providers: [WorkerRuntimeService],
  exports: [WorkerRuntimeService],
})
export class WorkerModule {}
