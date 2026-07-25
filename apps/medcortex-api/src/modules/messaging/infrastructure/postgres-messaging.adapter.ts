import { Injectable } from "@nestjs/common";
import { PostgresDatabase } from "../../persistence/postgres/postgres.database.js";
import type {
  ConnectionUpdate,
  MessagingPort,
  MessageUpsertInput,
  WhatsAppConnectionCredentialRow,
  WhatsAppConnectionRow,
} from "../domain/messaging.port.js";
import type {
  AgentRunRow,
  ConversationJobRow,
  JsonValue,
  WebhookEventRow,
  WhatsAppMessageRow,
} from "../../whatsapp/shared.js";

type Row = Record<string, any>;

@Injectable()
export class PostgresMessagingAdapter implements MessagingPort {
  constructor(private readonly db: PostgresDatabase) {}

  private async connection(column: string, value: string) {
    const result = await this.db.query<WhatsAppConnectionRow>(
      `select * from whatsapp_connections where ${column} = $1 and deleted_at is null limit 1`,
      [value]
    );
    return result.rows[0] || null;
  }
  getConnectionById(id: string) { return this.connection("id", id); }
  getConnectionByClinicId(id: string) { return this.connection("clinic_id", id); }
  private getConnectionByPhoneNumberId(id: string) { return this.connection("phone_number_id", id); }
  private getConnectionByWabaId(id: string) { return this.connection("waba_id", id); }
  private getConnectionByBusinessAccountId(id: string) { return this.connection("business_account_id", id); }
  async findConnectionByMetaIdentifiers(input: { phoneNumberId?: string | null; wabaId?: string | null; businessAccountId?: string | null }) {
    if (input.phoneNumberId) {
      const connection = await this.getConnectionByPhoneNumberId(input.phoneNumberId);
      if (connection) return connection;
    }
    if (input.wabaId) {
      const connection = await this.getConnectionByWabaId(input.wabaId);
      if (connection) return connection;
    }
    return input.businessAccountId ? this.getConnectionByBusinessAccountId(input.businessAccountId) : null;
  }
  async findConnectionByEvolutionInstance(name: string) {
    const result = await this.db.query<WhatsAppConnectionRow>(
      "select * from whatsapp_connections where provider='evolution_api' and connection_metadata @> $1::jsonb and deleted_at is null limit 1",
      [JSON.stringify({ evolutionInstanceName: name })]
    );
    return result.rows[0] || null;
  }
  async createConnection(input: { id: string; clinic_id: string }) {
    const result = await this.db.query<WhatsAppConnectionRow>(
      `insert into whatsapp_connections(id,clinic_id) values ($1,$2)
       on conflict do nothing returning *`,
      [input.id, input.clinic_id]
    );
    return result.rows[0] || this.getConnectionByClinicId(input.clinic_id);
  }
  async updateConnection(id: string, input: ConnectionUpdate) {
    const allowed = [
      "provider","operational_status","onboarding_status","verification_status","webhook_status",
      "business_account_id","waba_id","phone_number_id","display_phone_number","verified_name",
      "onboarding_state","onboarding_started_at","last_error","last_event_code","last_event_message",
      "last_event_at","last_webhook_at","connection_metadata","deleted_at","updated_at",
    ] as const;
    const fields = allowed.filter(field => input[field] !== undefined);
    if (!fields.length) return this.getConnectionById(id);
    const values = fields.map(field => input[field]);
    const sets = fields.map((field, index) => `${field}=$${index + 1}`).join(",");
    const result = await this.db.query<WhatsAppConnectionRow>(
      `update whatsapp_connections set ${sets} where id=$${fields.length + 1} and deleted_at is null returning *`,
      [...values, id]
    );
    return result.rows[0] || null;
  }
  async touchConnectionWebhook(id: string, occurredAt: string) {
    await this.db.query("update whatsapp_connections set last_webhook_at=$1 where id=$2", [occurredAt, id]);
  }
  async getConnectionCredentials(id: string) {
    const result = await this.db.query<WhatsAppConnectionCredentialRow>(
      "select * from whatsapp_connection_credentials where connection_id=$1 and revoked_at is null limit 1",
      [id]
    );
    return result.rows[0] || null;
  }
  async upsertConnectionCredentials(input: {
    connection_id: string; encrypted_access_token: string; granted_scopes?: string[] | null;
    token_obtained_at?: string | null; token_expires_at?: string | null; revoked_at?: string | null; metadata?: unknown;
  }) {
    const result = await this.db.query<WhatsAppConnectionCredentialRow>(
      `insert into whatsapp_connection_credentials(connection_id,encrypted_access_token,granted_scopes,token_obtained_at,token_expires_at,revoked_at,metadata)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (connection_id) do update set encrypted_access_token=excluded.encrypted_access_token,
         granted_scopes=excluded.granted_scopes,token_obtained_at=excluded.token_obtained_at,
         token_expires_at=excluded.token_expires_at,revoked_at=excluded.revoked_at,metadata=excluded.metadata
       returning *`,
      [input.connection_id,input.encrypted_access_token,input.granted_scopes ?? null,input.token_obtained_at ?? null,input.token_expires_at ?? null,input.revoked_at ?? null,input.metadata ?? null]
    );
    return result.rows[0] || null;
  }
  async upsertWebhookEvents(rows: Array<Record<string, JsonValue>>) {
    for (const row of rows) {
      await this.db.query(
        `insert into whatsapp_webhook_events(connection_id,clinic_id,provider,provider_object,provider_event_hash,event_kind,payload,received_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (provider_event_hash) do nothing`,
        [row.connection_id ?? null,row.clinic_id ?? null,row.provider ?? "meta_cloud_api",row.provider_object ?? null,row.provider_event_hash,row.event_kind,row.payload,row.received_at ?? new Date().toISOString()]
      );
    }
  }
  async claimWebhookEvents(batchSize: number, workerId: string) {
    const result = await this.db.query<WebhookEventRow>(
      `with candidates as (
         select id from whatsapp_webhook_events
         where processing_status='pending' or (processing_status='processing' and processing_started_at < now() - interval '10 minutes')
         order by received_at for update skip locked limit $1
       )
       update whatsapp_webhook_events e set processing_status='processing', processing_attempts=processing_attempts+1,
         processing_started_at=now(), processing_worker=$2, last_processing_error=null
       from candidates c where e.id=c.id returning e.*`,
      [batchSize, workerId]
    );
    return result.rows;
  }
  async markWebhookEventProcessed(id: string, occurredAt: string) {
    await this.db.query("update whatsapp_webhook_events set processing_status='processed',processed_at=$1,last_processing_error=null where id=$2", [occurredAt,id]);
  }
  async markWebhookEventFailed(id: string, message: string) {
    await this.db.query("update whatsapp_webhook_events set processing_status='failed',last_processing_error=$1 where id=$2", [message,id]);
  }
  async messageExists(connectionId: string, providerMessageId: string) {
    const result = await this.db.query("select 1 from whatsapp_messages where connection_id=$1 and provider_message_id=$2 limit 1", [connectionId,providerMessageId]);
    return Boolean(result.rowCount);
  }
  async upsertMessage(input: MessageUpsertInput) {
    const conflictTarget = input.origin_job_id
      ? "(origin_job_id) where origin_job_id is not null"
      : "(connection_id,provider_message_id)";
    const result = await this.db.query<WhatsAppMessageRow>(
      `insert into whatsapp_messages(clinic_id,connection_id,provider,provider_message_id,contact_wa_id,from_me,message_type,text_body,provider_message_status,provider_timestamp,conversation_category,pricing_payload,error_code,error_message,raw_json,received_at,created_at,reply_to_message_id,origin_job_id,agent_run_id,send_state)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       on conflict ${conflictTarget} do update set provider_message_id=coalesce(excluded.provider_message_id,whatsapp_messages.provider_message_id),
         provider_message_status=excluded.provider_message_status,
         text_body=coalesce(excluded.text_body,whatsapp_messages.text_body),conversation_category=excluded.conversation_category,
         pricing_payload=excluded.pricing_payload,error_code=excluded.error_code,error_message=excluded.error_message,
         raw_json=excluded.raw_json,send_state=excluded.send_state,agent_run_id=coalesce(excluded.agent_run_id,whatsapp_messages.agent_run_id)
       returning *`,
      [input.clinic_id,input.connection_id,input.provider,input.provider_message_id,input.contact_wa_id,input.from_me,input.message_type,input.text_body,input.provider_message_status ?? null,input.provider_timestamp ?? null,input.conversation_category ?? null,input.pricing_payload ?? null,input.error_code ?? null,input.error_message ?? null,input.raw_json,input.received_at,input.created_at ?? input.received_at,input.reply_to_message_id ?? null,input.origin_job_id ?? null,input.agent_run_id ?? null,input.send_state ?? null]
    );
    return result.rows[0] || null;
  }
  async updateMessageStatus(connectionId: string, providerMessageId: string, input: Partial<MessageUpsertInput>) {
    await this.db.query(
      `update whatsapp_messages set provider_message_status=coalesce($1,provider_message_status),
       conversation_category=coalesce($2,conversation_category),pricing_payload=coalesce($3,pricing_payload),
       error_code=coalesce($4,error_code),error_message=coalesce($5,error_message),send_state=coalesce($6,send_state)
       where connection_id=$7 and provider_message_id=$8`,
      [input.provider_message_status ?? null,input.conversation_category ?? null,input.pricing_payload ?? null,input.error_code ?? null,input.error_message ?? null,input.send_state ?? null,connectionId,providerMessageId]
    );
  }
  async insertMessageStatusEvent(input: Record<string, unknown>) {
    await this.db.query(
      `insert into whatsapp_message_status_events(clinic_id,connection_id,provider,provider_message_id,status,conversation_category,pricing_payload,error_code,error_message,raw_json,occurred_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [input.clinic_id,input.connection_id,input.provider,input.provider_message_id,input.status,input.conversation_category ?? null,input.pricing_payload ?? null,input.error_code ?? null,input.error_message ?? null,input.raw_json,input.occurred_at]
    );
  }
  async enqueueConversationJob(input: { clinic_id: string; connection_id: string; source_message_id: string; contact_wa_id: string; occurredAt: string }) {
    await this.db.query(
      `insert into whatsapp_conversation_jobs(clinic_id,connection_id,source_message_id,contact_wa_id,created_at,updated_at)
       values ($1,$2,$3,$4,$5,$5) on conflict (source_message_id,job_kind) do nothing`,
      [input.clinic_id,input.connection_id,input.source_message_id,input.contact_wa_id,input.occurredAt]
    );
  }
  async getClinicAssistantPrompt(clinicId: string) {
    const result = await this.db.query<{ assistant_prompt: string | null }>("select assistant_prompt from clinics where id=$1", [clinicId]);
    return result.rows[0]?.assistant_prompt?.trim() || null;
  }
  async getMessageById(id: string) {
    const result = await this.db.query<WhatsAppMessageRow>("select * from whatsapp_messages where id=$1 limit 1", [id]);
    return result.rows[0] || null;
  }
  async getMessageByProviderMessageId(connectionId: string, providerMessageId: string) {
    const result = await this.db.query<WhatsAppMessageRow>("select * from whatsapp_messages where connection_id=$1 and provider_message_id=$2 limit 1", [connectionId,providerMessageId]);
    return result.rows[0] || null;
  }
  async getOutboundByOriginJobId(id: string) {
    const result = await this.db.query<WhatsAppMessageRow>("select * from whatsapp_messages where origin_job_id=$1 limit 1", [id]);
    return result.rows[0] || null;
  }
  async listConversationHistory(input: { clinicId: string; connectionId: string; contactWaId: string; limit: number }) {
    const result = await this.db.query<WhatsAppMessageRow>(
      "select * from whatsapp_messages where clinic_id=$1 and connection_id=$2 and contact_wa_id=$3 order by provider_timestamp desc nulls last, received_at desc limit $4",
      [input.clinicId,input.connectionId,input.contactWaId,Math.max(input.limit * 3, input.limit)]
    );
    return result.rows.map(row => ({ id: row.id, fromMe: Boolean(row.from_me), text: String(row.text_body || "").replace(/\s+/g, " ").trim(), occurredAt: row.provider_timestamp || row.received_at || null })).filter(row => row.text).slice(0,input.limit).reverse();
  }
  async createAgentRun(payload: Record<string, unknown>) {
    const result = await this.db.query<AgentRunRow>(
      `insert into whatsapp_agent_runs(job_id,attempt_number,clinic_id,connection_id,source_message_id,contact_wa_id,decision,model_provider,model_name,prompt_snapshot,history_snapshot,request_payload,response_payload,reply_text,handoff_reason,error_message,completed_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning *`,
      [payload.job_id,payload.attempt_number,payload.clinic_id,payload.connection_id,payload.source_message_id,payload.contact_wa_id,payload.decision,payload.model_provider ?? null,payload.model_name ?? null,payload.prompt_snapshot ?? null,payload.history_snapshot ?? null,payload.request_payload ?? null,payload.response_payload ?? null,payload.reply_text ?? null,payload.handoff_reason ?? null,payload.error_message ?? null,payload.completed_at ?? null]
    );
    return result.rows[0];
  }
  async updateAgentRun(id: string, payload: Record<string, unknown>) {
    const result = await this.db.query<AgentRunRow>(
      `update whatsapp_agent_runs set decision=coalesce($1,decision),model_name=coalesce($2,model_name),
       response_payload=coalesce($3,response_payload),reply_text=coalesce($4,reply_text),
       handoff_reason=coalesce($5,handoff_reason),error_message=coalesce($6,error_message),completed_at=coalesce($7,completed_at)
       where id=$8 returning *`,
      [payload.decision ?? null,payload.model_name ?? null,payload.response_payload ?? null,payload.reply_text ?? null,payload.handoff_reason ?? null,payload.error_message ?? null,payload.completed_at ?? null,id]
    );
    return result.rows[0];
  }
  async claimConversationJobs(batchSize: number, workerId: string) {
    const result = await this.db.query<ConversationJobRow>(
      `with candidates as (
         select id from whatsapp_conversation_jobs
         where status='pending' or (status='processing' and locked_at < now() - interval '10 minutes') or (status='failed' and attempt_count < 10)
         order by created_at for update skip locked limit $1
       )
       update whatsapp_conversation_jobs j set status='processing',attempt_count=attempt_count+1,locked_at=now(),locked_by=$2,last_error=null
       from candidates c where j.id=c.id returning j.*`,
      [batchSize,workerId]
    );
    return result.rows;
  }
  async markConversationJobCompleted(id: string, occurredAt: string) {
    await this.db.query("update whatsapp_conversation_jobs set status='completed',locked_at=null,locked_by=null,last_error=null,completed_at=$1 where id=$2", [occurredAt,id]);
  }
  async markConversationJobFailed(id: string, occurredAt: string, message: string) {
    await this.db.query("update whatsapp_conversation_jobs set status='failed',locked_at=null,locked_by=null,last_error=$1,updated_at=$2 where id=$3", [message,occurredAt,id]);
  }
  async markConversationJobCancelled(id: string, occurredAt: string, message: string) {
    await this.db.query("update whatsapp_conversation_jobs set status='cancelled',locked_at=null,locked_by=null,last_error=$1,cancelled_at=$2 where id=$3", [message,occurredAt,id]);
  }
}
