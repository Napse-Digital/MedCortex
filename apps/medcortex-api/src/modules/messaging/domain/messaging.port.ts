import type {
  AgentRunRow,
  ConversationJobRow,
  JsonValue,
  WebhookEventRow,
  WhatsAppMessageRow,
  ConnectionRow,
} from "../../whatsapp/shared.js";

export const MESSAGING_PORT = Symbol("MESSAGING_PORT");
export type WhatsAppProvider = "meta_cloud_api" | "evolution_api";
export type OperationalStatus = "not_connected" | "onboarding" | "active" | "action_required" | "disconnected";
export type OnboardingStatus = "not_started" | "embedded_signup_started" | "authorization_granted" | "credentials_received" | "completed" | "failed";
export type VerificationStatus = "unknown" | "pending" | "verified" | "restricted" | "failed";
export type WebhookStatus = "not_configured" | "verify_pending" | "verified" | "subscribed" | "failed";
export type MessageDeliveryStatus = "accepted" | "sent" | "delivered" | "read" | "failed" | null;
export type WhatsAppConnectionRow = ConnectionRow & {
  provider: WhatsAppProvider;
  operational_status: OperationalStatus;
  onboarding_status: OnboardingStatus;
  verification_status: VerificationStatus;
  webhook_status: WebhookStatus;
};
export type WhatsAppConnectionCredentialRow = {
  id: string;
  connection_id: string;
  encrypted_access_token: string;
  granted_scopes: string[] | null;
  token_obtained_at: string | null;
  token_expires_at: string | null;
  revoked_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};
export type ConnectionUpdate = Partial<{
  provider: WhatsAppProvider;
  operational_status: OperationalStatus;
  onboarding_status: OnboardingStatus;
  verification_status: VerificationStatus;
  webhook_status: WebhookStatus;
  business_account_id: string | null;
  waba_id: string | null;
  phone_number_id: string | null;
  display_phone_number: string | null;
  verified_name: string | null;
  onboarding_state: string | null;
  onboarding_started_at: string | null;
  last_error: string | null;
  last_event_code: string | null;
  last_event_message: string | null;
  last_event_at: string | null;
  last_webhook_at: string | null;
  connection_metadata: unknown;
  deleted_at: string | null;
  updated_at: string;
}>;
export type MessageUpsertInput = {
  clinic_id: string;
  connection_id: string;
  provider: WhatsAppProvider;
  provider_message_id: string | null;
  contact_wa_id: string | null;
  from_me: boolean;
  message_type: string | null;
  text_body: string | null;
  provider_message_status?: MessageDeliveryStatus;
  provider_timestamp?: string | null;
  conversation_category?: string | null;
  pricing_payload?: unknown;
  error_code?: string | null;
  error_message?: string | null;
  raw_json: unknown;
  received_at: string;
  created_at?: string;
  updated_at?: string;
  reply_to_message_id?: string | null;
  origin_job_id?: string | null;
  agent_run_id?: string | null;
  send_state?: string | null;
};

export interface MessagingPort {
  getConnectionById(id: string): Promise<WhatsAppConnectionRow | null>;
  getConnectionByClinicId(id: string): Promise<WhatsAppConnectionRow | null>;
  findConnectionByMetaIdentifiers(input: { phoneNumberId?: string | null; wabaId?: string | null; businessAccountId?: string | null }): Promise<WhatsAppConnectionRow | null>;
  findConnectionByEvolutionInstance(name: string): Promise<WhatsAppConnectionRow | null>;
  createConnection(input: { id: string; clinic_id: string }): Promise<WhatsAppConnectionRow | null>;
  updateConnection(id: string, input: ConnectionUpdate): Promise<WhatsAppConnectionRow | null>;
  touchConnectionWebhook(id: string, occurredAt: string): Promise<void>;
  getConnectionCredentials(id: string): Promise<WhatsAppConnectionCredentialRow | null>;
  upsertConnectionCredentials(input: {
    connection_id: string;
    encrypted_access_token: string;
    granted_scopes?: string[] | null;
    token_obtained_at?: string | null;
    token_expires_at?: string | null;
    revoked_at?: string | null;
    metadata?: unknown;
  }): Promise<WhatsAppConnectionCredentialRow | null>;
  upsertWebhookEvents(rows: Array<Record<string, JsonValue>>): Promise<void>;
  claimWebhookEvents(batchSize: number, workerId: string): Promise<WebhookEventRow[]>;
  markWebhookEventProcessed(id: string, occurredAt: string): Promise<void>;
  markWebhookEventFailed(id: string, message: string): Promise<void>;
  messageExists(connectionId: string, providerMessageId: string): Promise<boolean>;
  upsertMessage(input: MessageUpsertInput): Promise<WhatsAppMessageRow | null>;
  updateMessageStatus(connectionId: string, providerMessageId: string, input: Partial<MessageUpsertInput>): Promise<void>;
  insertMessageStatusEvent(input: Record<string, unknown>): Promise<void>;
  enqueueConversationJob(input: { clinic_id: string; connection_id: string; source_message_id: string; contact_wa_id: string; occurredAt: string }): Promise<void>;
  getClinicAssistantPrompt(clinicId: string): Promise<string | null>;
  getMessageById(id: string): Promise<WhatsAppMessageRow | null>;
  getMessageByProviderMessageId(connectionId: string, providerMessageId: string): Promise<WhatsAppMessageRow | null>;
  getOutboundByOriginJobId(id: string): Promise<WhatsAppMessageRow | null>;
  listConversationHistory(input: { clinicId: string; connectionId: string; contactWaId: string; limit: number }): Promise<Array<{ id: string; fromMe: boolean; text: string; occurredAt: string | null }>>;
  createAgentRun(payload: Record<string, unknown>): Promise<AgentRunRow>;
  updateAgentRun(id: string, payload: Record<string, unknown>): Promise<AgentRunRow>;
  claimConversationJobs(batchSize: number, workerId: string): Promise<ConversationJobRow[]>;
  markConversationJobCompleted(id: string, occurredAt: string): Promise<void>;
  markConversationJobFailed(id: string, occurredAt: string, message: string): Promise<void>;
  markConversationJobCancelled(id: string, occurredAt: string, message: string): Promise<void>;
}
