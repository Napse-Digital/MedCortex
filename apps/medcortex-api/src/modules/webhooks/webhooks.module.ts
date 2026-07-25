import { Module } from "@nestjs/common";
import { BillingModule } from "../billing/billing.module.js";
import { GoogleCalendarIntegrationModule } from "../integrations/google-calendar/google-calendar-integration.module.js";
import { QueueModule } from "../queues/queue.module.js";
import { WhatsAppModule } from "../whatsapp/whatsapp.module.js";
import { WebhooksController } from "./http/webhooks.controller.js";

@Module({
  imports: [
    WhatsAppModule,
    BillingModule,
    GoogleCalendarIntegrationModule,
    QueueModule,
  ],
  controllers: [WebhooksController],
})
export class WebhooksModule {}
