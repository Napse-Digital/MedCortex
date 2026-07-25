import { Module } from "@nestjs/common";
import type pino from "pino";
import type { MetaCrypto } from "../../integrations/meta/MetaCrypto.js";
import type { MetaGraphClient } from "../../integrations/meta/MetaGraphClient.js";
import type { MetaWebhookVerifier } from "../../integrations/meta/MetaWebhookVerifier.js";
import {
  IDENTITY_ACCESS_PORT,
  type IdentityAccessPort,
} from "../identity-access/domain/identity-access.port.js";
import { MESSAGING_PORT, type MessagingPort } from "../messaging/domain/messaging.port.js";
import { AuthModule } from "../auth/auth.module.js";
import {
  AI_MODEL_PROVIDER,
  type AiModelPort,
} from "../integrations/gemini/ai-model.port.js";
import type { EvolutionWhatsAppAdapter } from "../integrations/evolution/evolution-whatsapp.adapter.js";
import { EVOLUTION_WHATSAPP_ADAPTER } from "../integrations/evolution/evolution.tokens.js";
import { IntegrationsModule } from "../integrations/integrations.module.js";
import {
  META_CRYPTO,
  META_GRAPH_CLIENT,
  META_WEBHOOK_VERIFIER,
} from "../integrations/meta/meta.tokens.js";
import {
  InfrastructureModule,
  CORTEXOS_API_LOGGER,
} from "../infrastructure/infrastructure.module.js";
import { createWhatsAppService, WhatsAppService } from "./service.js";
import { WhatsAppController } from "./http/whatsapp.controller.js";
import { WHATSAPP_SERVICE } from "./whatsapp.tokens.js";

@Module({
  imports: [InfrastructureModule, IntegrationsModule, AuthModule],
  controllers: [WhatsAppController],
  providers: [
    {
      provide: WHATSAPP_SERVICE,
      useFactory: (
        repository: MessagingPort,
        teamRepository: IdentityAccessPort,
        graphClient: MetaGraphClient,
        webhookVerifier: MetaWebhookVerifier,
        crypto: MetaCrypto | null,
        evolutionAdapter: EvolutionWhatsAppAdapter,
        aiModelProvider: AiModelPort,
        logger: pino.Logger
      ) =>
        createWhatsAppService({
          repository,
          teamRepository,
          graphClient,
          webhookVerifier,
          crypto,
          evolutionAdapter,
          aiModelProvider,
          logger: logger.child({ scope: "whatsapp" }),
        }),
      inject: [
        MESSAGING_PORT,
        IDENTITY_ACCESS_PORT,
        META_GRAPH_CLIENT,
        META_WEBHOOK_VERIFIER,
        META_CRYPTO,
        EVOLUTION_WHATSAPP_ADAPTER,
        AI_MODEL_PROVIDER,
        CORTEXOS_API_LOGGER,
      ],
    },
    {
      provide: WhatsAppService,
      useExisting: WHATSAPP_SERVICE,
    },
  ],
  exports: [WHATSAPP_SERVICE, WhatsAppService],
})
export class WhatsAppModule {}
