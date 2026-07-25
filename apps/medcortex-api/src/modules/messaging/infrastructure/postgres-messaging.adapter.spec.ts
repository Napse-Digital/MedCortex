import { describe, expect, it, vi } from "vitest";
import { PostgresMessagingAdapter } from "./postgres-messaging.adapter.js";

function messageInput(overrides: Record<string, unknown> = {}) {
  return {
    clinic_id: "clinic-1",
    connection_id: "connection-1",
    provider: "meta_cloud_api" as const,
    provider_message_id: "provider-message-1",
    contact_wa_id: "5511999999999",
    from_me: true,
    message_type: "text",
    text_body: "Ola",
    raw_json: {},
    received_at: "2026-05-26T00:00:00.000Z",
    ...overrides,
  };
}

describe("PostgresMessagingAdapter outbound idempotency", () => {
  it("deduplicates outbound drafts using origin_job_id before provider send", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ id: "message-1" }] });
    const adapter = new PostgresMessagingAdapter({ query } as never);

    await adapter.upsertMessage(
      messageInput({ provider_message_id: null, origin_job_id: "job-1" })
    );

    expect(String(query.mock.calls[0][0])).toContain(
      "on conflict (origin_job_id) where origin_job_id is not null"
    );
  });

  it("deduplicates received/provider-status messages using provider message id", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ id: "message-1" }] });
    const adapter = new PostgresMessagingAdapter({ query } as never);

    await adapter.upsertMessage(messageInput());

    expect(String(query.mock.calls[0][0])).toContain(
      "on conflict (connection_id,provider_message_id)"
    );
  });
});
