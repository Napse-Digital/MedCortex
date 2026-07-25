import { randomUUID } from "node:crypto";
import type { AppEnvironment } from "../../config.js";

export type CortexEventSource =
  | "meta"
  | "asaas"
  | "google-calendar"
  | "cortexos";

export type CortexEvent = {
  id: string;
  version: 1;
  source: CortexEventSource;
  type: string;
  environment: AppEnvironment;
  clinicId?: string | null;
  idempotencyKey: string;
  requestId: string;
  occurredAt: string;
  payload: unknown;
  metadata?: Record<string, unknown>;
};

export type CreateCortexEventInput = {
  id?: string | null;
  source: CortexEventSource;
  type: string;
  environment: AppEnvironment;
  clinicId?: string | null;
  idempotencyKey?: string | null;
  requestId: string;
  occurredAt?: string | null;
  payload: unknown;
  metadata?: Record<string, unknown>;
};

export function createCortexEvent(input: CreateCortexEventInput): CortexEvent {
  const idempotencyKey = input.idempotencyKey || input.id || randomUUID();

  return {
    id: input.id || idempotencyKey,
    version: 1,
    source: input.source,
    type: input.type,
    environment: input.environment,
    clinicId: input.clinicId ?? null,
    idempotencyKey,
    requestId: input.requestId,
    occurredAt: input.occurredAt || new Date().toISOString(),
    payload: input.payload,
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

export function validateCortexEventPayload(payload: unknown): CortexEvent {
  if (!payload || typeof payload !== "object") {
    throw new Error("CortexEvent payload must be an object.");
  }

  const event = payload as Partial<CortexEvent>;
  if (
    event.version !== 1 ||
    !event.id ||
    !event.source ||
    !event.type ||
    !event.environment ||
    !event.idempotencyKey ||
    !event.requestId ||
    !event.occurredAt
  ) {
    throw new Error(
      "CortexEvent payload must include id, version, source, type, environment, idempotencyKey, requestId and occurredAt."
    );
  }

  return event as CortexEvent;
}
