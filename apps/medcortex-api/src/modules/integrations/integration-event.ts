import {
  createCortexEvent,
  type CortexEvent,
  type CortexEventSource,
} from "../events/cortex-event.js";
import type { AppEnvironment } from "../../config.js";

export type IntegrationProvider = CortexEventSource;

export function toIntegrationEnvironment(
  value: AppEnvironment
): AppEnvironment {
  return value;
}

export type IntegrationEvent = CortexEvent & {
  provider: IntegrationProvider;
  eventType: string;
  receivedAt: string;
};

export function createIntegrationEvent(input: {
  provider: IntegrationProvider;
  eventType: string;
  environment: AppEnvironment;
  idempotencyKey: string;
  clinicId?: string | null;
  payload: unknown;
  receivedAt?: string | null;
  requestId: string;
  metadata?: Record<string, unknown>;
}): IntegrationEvent {
  const event = createCortexEvent({
    id: input.idempotencyKey,
    source: input.provider,
    type: input.eventType,
    environment: input.environment,
    clinicId: input.clinicId ?? null,
    idempotencyKey: input.idempotencyKey,
    requestId: input.requestId,
    occurredAt: input.receivedAt || new Date().toISOString(),
    payload: input.payload,
    metadata: input.metadata,
  });

  return {
    ...event,
    provider: input.provider,
    eventType: input.eventType,
    receivedAt: event.occurredAt,
  };
}
