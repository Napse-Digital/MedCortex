import type { BillingModuleService } from "../../billing/application/billing.service.js";
import { AiProcessingProcessor } from "./ai-processing.processor.js";
import { BillingEventProcessor } from "./billing-event.processor.js";
import { CalendarSyncProcessor } from "./calendar-sync.processor.js";
import { DeadLetterProcessor } from "./dead-letter.processor.js";
import { NotificationProcessor } from "./notification.processor.js";
import { WhatsAppEventProcessor } from "./whatsapp-event.processor.js";
import type { WorkerProcessor } from "./worker-processor.js";

export function buildWorkerProcessors(args: {
  billingService: BillingModuleService;
}): WorkerProcessor[] {
  return [
    new BillingEventProcessor(args.billingService),
    new CalendarSyncProcessor(),
    new WhatsAppEventProcessor(),
    new NotificationProcessor(),
    new AiProcessingProcessor(),
    new DeadLetterProcessor(),
  ];
}
