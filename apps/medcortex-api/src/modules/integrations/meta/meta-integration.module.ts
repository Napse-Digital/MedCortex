import { Module } from "@nestjs/common";
import { config } from "../../../config.js";
import { MetaCrypto } from "../../../integrations/meta/MetaCrypto.js";
import { MetaGraphClient } from "../../../integrations/meta/MetaGraphClient.js";
import { MetaWebhookVerifier } from "../../../integrations/meta/MetaWebhookVerifier.js";
import { MESSAGING_PROVIDER } from "./messaging-provider.port.js";
import { MetaWhatsAppAdapter } from "./meta-whatsapp.adapter.js";
import {
  META_CRYPTO,
  META_GRAPH_CLIENT,
  META_WEBHOOK_VERIFIER,
} from "./meta.tokens.js";

@Module({
  providers: [
    {
      provide: META_GRAPH_CLIENT,
      useFactory: () =>
        new MetaGraphClient(
          config.metaGraphVersion,
          config.metaAppId,
          config.metaAppSecret
        ),
    },
    {
      provide: META_WEBHOOK_VERIFIER,
      useFactory: () => new MetaWebhookVerifier(config.metaWebhookAppSecret),
    },
    {
      provide: META_CRYPTO,
      useFactory: () =>
        config.whatsappTokenEncryptionKey
          ? new MetaCrypto(config.whatsappTokenEncryptionKey)
          : null,
    },
    MetaWhatsAppAdapter,
    {
      provide: MESSAGING_PROVIDER,
      useExisting: MetaWhatsAppAdapter,
    },
  ],
  exports: [
    META_GRAPH_CLIENT,
    META_WEBHOOK_VERIFIER,
    META_CRYPTO,
    MESSAGING_PROVIDER,
  ],
})
export class MetaIntegrationModule {}

