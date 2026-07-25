import { Inject, Injectable } from "@nestjs/common";
import { MetaGraphClient } from "../../../integrations/meta/MetaGraphClient.js";
import {
  type MessagingProviderPort,
  type SendTextMessageInput,
} from "./messaging-provider.port.js";
import { META_GRAPH_CLIENT } from "./meta.tokens.js";

@Injectable()
export class MetaWhatsAppAdapter implements MessagingProviderPort {
  constructor(
    @Inject(META_GRAPH_CLIENT)
    private readonly graphClient: MetaGraphClient
  ) {}

  sendTextMessage(input: SendTextMessageInput) {
    return this.graphClient.sendTextMessage(input);
  }
}

