import { Module } from "@nestjs/common";
import { config } from "../../../config.js";
import { EvolutionWhatsAppAdapter } from "./evolution-whatsapp.adapter.js";
import { EVOLUTION_WHATSAPP_ADAPTER } from "./evolution.tokens.js";

@Module({
  providers: [
    {
      provide: EVOLUTION_WHATSAPP_ADAPTER,
      useFactory: () =>
        new EvolutionWhatsAppAdapter({
          baseUrl: config.evolutionApiBaseUrl,
          apiKey: config.evolutionApiKey,
        }),
    },
  ],
  exports: [EVOLUTION_WHATSAPP_ADAPTER],
})
export class EvolutionIntegrationModule {}
