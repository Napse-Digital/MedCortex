import { Module } from "@nestjs/common";
import { AsaasIntegrationModule } from "./asaas/asaas-integration.module.js";
import { EvolutionIntegrationModule } from "./evolution/evolution-integration.module.js";
import { GeminiIntegrationModule } from "./gemini/gemini-integration.module.js";
import { GoogleCalendarIntegrationModule } from "./google-calendar/google-calendar-integration.module.js";
import { MetaIntegrationModule } from "./meta/meta-integration.module.js";

@Module({
  imports: [
    MetaIntegrationModule,
    EvolutionIntegrationModule,
    GeminiIntegrationModule,
    AsaasIntegrationModule,
    GoogleCalendarIntegrationModule,
  ],
  exports: [
    MetaIntegrationModule,
    EvolutionIntegrationModule,
    GeminiIntegrationModule,
    AsaasIntegrationModule,
    GoogleCalendarIntegrationModule,
  ],
})
export class IntegrationsModule {}
