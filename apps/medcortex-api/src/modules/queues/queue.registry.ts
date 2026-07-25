import { config } from "../../config.js";
import {
  INTEGRATION_QUEUE_NAMES,
  QUEUE_ROLE_MAP,
  type IntegrationQueueName,
  type WorkerRole,
} from "./queue.names.js";

export type QueueRuntimeConfig = {
  name: IntegrationQueueName;
  role: WorkerRole;
  concurrency: number;
};

export function getQueueRuntimeConfig(
  queueName: IntegrationQueueName
): QueueRuntimeConfig {
  const role = QUEUE_ROLE_MAP[queueName];
  const concurrency =
    queueName === "billing-events"
      ? config.workerBillingConcurrency
      : queueName === "calendar-sync-events"
        ? config.workerCalendarConcurrency
        : queueName === "whatsapp-events"
          ? config.workerWhatsappConcurrency
          : queueName === "notifications"
            ? config.workerNotificationsConcurrency
            : queueName === "ai-processing"
              ? config.workerAiConcurrency
              : 1;

  return {
    name: queueName,
    role,
    concurrency,
  };
}

export function getQueueRegistry() {
  return INTEGRATION_QUEUE_NAMES.map(getQueueRuntimeConfig);
}

export function getQueuesForWorkerRole(role: string) {
  if (role === "all") return getQueueRegistry();
  return getQueueRegistry().filter(queue => queue.role === role);
}
