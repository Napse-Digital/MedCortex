export const INTEGRATION_QUEUE_NAMES = [
  "billing-events",
  "calendar-sync-events",
  "whatsapp-events",
  "notifications",
  "ai-processing",
  "dead-letter",
] as const;

export type IntegrationQueueName = (typeof INTEGRATION_QUEUE_NAMES)[number];

export type WorkerRole =
  | "all"
  | "billing"
  | "calendar"
  | "whatsapp"
  | "notifications"
  | "ai"
  | "dead-letter";

export const QUEUE_ROLE_MAP = {
  "billing-events": "billing",
  "calendar-sync-events": "calendar",
  "whatsapp-events": "whatsapp",
  notifications: "notifications",
  "ai-processing": "ai",
  "dead-letter": "dead-letter",
} as const satisfies Record<IntegrationQueueName, WorkerRole>;
