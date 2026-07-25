import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { InfrastructureModule } from "../infrastructure/infrastructure.module.js";
import { AsaasIntegrationModule } from "../integrations/asaas/asaas-integration.module.js";
import { QueueModule } from "../queues/queue.module.js";
import { BillingModuleService } from "./application/billing.service.js";
import { BillingController } from "./http/billing.controller.js";

@Module({
  imports: [
    AuthModule,
    InfrastructureModule,
    AsaasIntegrationModule,
    QueueModule,
  ],
  controllers: [BillingController],
  providers: [BillingModuleService],
  exports: [BillingModuleService],
})
export class BillingModule {}
