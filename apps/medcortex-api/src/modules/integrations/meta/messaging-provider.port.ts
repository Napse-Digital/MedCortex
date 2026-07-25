export const MESSAGING_PROVIDER = Symbol("MESSAGING_PROVIDER");

export type SendTextMessageInput = {
  accessToken: string;
  phoneNumberId: string;
  toWaId: string;
  textBody: string;
  replyToProviderMessageId?: string | null;
};

export type SendTextMessageResult = {
  providerMessageId: string;
  raw: unknown;
};

export interface MessagingProviderPort {
  sendTextMessage(input: SendTextMessageInput): Promise<SendTextMessageResult>;
}

