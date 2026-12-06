import { Inject, Injectable, OnModuleDestroy } from "@nestjs/common";
import { Worker, type Job } from "bullmq";
import type pino from "pino";
import { config } from "../../config.js";
import { safeErrorMetadata } from "../../logging/redaction.js";
import { validateCortexEventPayload } from "../events/cortex-event.js";
import { BillingModuleService } from "../billing/application/billing.service.js";
import {
  CORTEXOS_API_LOGGER,
} from "../infrastructure/infrastructure.module.js";
import { buildRedisConnection } from "../queues/queue.connection.js";
import { QUEUE_ROLE_MAP } from "../queues/queue.names.js";
import { buildWorkerProcessors } from "./processors/index.js";
import type { WorkerProcessor } from "./processors/worker-processor.js";

@Injectable()
export class WorkerRuntimeService implements OnModuleDestroy {
  private keepAlive: ReturnType<typeof setInterval> | null = null;
  private readonly workers: Worker[] = [];
  private readonly processors: WorkerProcessor[];

  constructor(
    @Inject(CORTEXOS_API_LOGGER)
    private readonly logger: pino.Logger,
    @Inject(BillingModuleService)
    private readonly billingService: BillingModuleService
  ) {
    this.processors = buildWorkerProcessors({
      billingService: this.billingService,
    });
  }

  async start() {
    this.logger.info(
      {
        role: "worker",
        redisEnabled: Boolean(config.redisUrl),
        queuePrefix: config.redisQueuePrefix,
        workerRole: config.workerRole,
      },
      "CortexOS worker runtime starting"
    );

    if (!config.redisUrl) {
      this.logger.warn(
        "REDIS_URL is not configured. Queue workers are disabled."
      );
      this.keepAlive = setInterval(() => undefined, 60_000);
      return;
    }

    const connection = buildRedisConnection(config.redisUrl);
    const processors = this.getProcessorsForRole(config.workerRole);
    for (const processor of processors) {
      const worker = new Worker(
        processor.queueName,
        async (job: Job) => {
          const startedAt = Date.now();
          const event = validateCortexEventPayload(job.data);
          await processor.process(event, {
            job,
            logger: this.logger,
          });
          const durationMs = Date.now() - startedAt;

          this.logger.info(
            {
              role: "worker",
              queueName: processor.queueName,
              jobId: job.id || null,
              jobName: job.name,
              processor: processor.processorName,
              source: event.source,
              eventType: event.type,
              idempotencyKey: event.idempotencyKey,
              requestId: event.requestId,
              attempt: job.attemptsMade + 1,
              durationMs,
            },
            "CortexOS worker job completed"
          );

          return {
            accepted: true,
            handledBy: processor.processorName,
            durationMs,
          };
        },
        {
          connection,
          prefix: config.redisQueuePrefix,
          concurrency: processor.concurrency,
          metrics: {
            maxDataPoints: 120,
          },
        }
      );

      worker.on("failed", (job, error) => {
        this.logger.warn(
          {
            role: "worker",
            queueName: processor.queueName,
            jobId: job?.id || null,
            jobName: job?.name || null,
            processor: processor.processorName,
            attemptsMade: job?.attemptsMade ?? null,
            error: safeErrorMetadata(error),
          },
          "CortexOS worker job failed"
        );
      });

      worker.on("error", error => {
        this.logger.error(
          {
            role: "worker",
            queueName: processor.queueName,
            processor: processor.processorName,
            error: safeErrorMetadata(error),
          },
          "CortexOS worker error"
        );
      });

      this.workers.push(worker);
    }

    this.logger.info(
      {
        role: "worker",
        workerRole: config.workerRole,
        queues: processors.map(processor => processor.queueName),
      },
      "CortexOS workers are consuming queues"
    );

    this.keepAlive = setInterval(() => undefined, 60_000);
  }

  async onModuleDestroy() {
    if (this.keepAlive) clearInterval(this.keepAlive);
    await Promise.all(this.workers.map(worker => worker.close()));
  }

  private getProcessorsForRole(role: string): WorkerProcessor[] {
    if (role === "all") return this.processors;
    return this.processors.filter(
      processor => QUEUE_ROLE_MAP[processor.queueName] === role
    );
  }
}
