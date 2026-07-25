import { config } from "../../../config.js";
import type { BillingModuleService } from "../../billing/application/billing.service.js";
import type { WorkerProcessor } from "./worker-processor.js";

export class BillingEventProcessor implements WorkerProcessor {
  readonly queueName = "billing-events" as const;
  readonly processorName = "BillingEventProcessor";
  readonly concurrency = config.workerBillingConcurrency;

  constructor(private readonly billingService: BillingModuleService) {}

  async process(event: Parameters<WorkerProcessor["process"]>[0]) {
    return this.billingService.processQueuedEvent(event);
  }
}
