import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Queue } from "bullmq";
import { config } from "../../config.js";
import { HttpError } from "../../errors.js";
import { buildRedisConnection } from "./queue.connection.js";
import type { IntegrationQueueName } from "./queue.names.js";
import type { QueueJobInput, QueueJobResult, QueuePort } from "./queue.port.js";

const QUEUE_OPERATION_TIMEOUT_MS = 2_500;

@Injectable()
export class QueueService implements QueuePort, OnModuleDestroy {
  private readonly queues = new Map<IntegrationQueueName, Queue>();

  private getQueue(name: IntegrationQueueName) {
    if (!config.redisUrl) return null;

    const current = this.queues.get(name);
    if (current) return current;

    const queue = new Queue(name, {
      connection: buildRedisConnection(config.redisUrl),
      prefix: config.redisQueuePrefix,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: "exponential",
          delay: 5_000,
        },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    });
    this.queues.set(name, queue);
    return queue;
  }

  private ensureQueueName(name: IntegrationQueueName) {
    return name;
  }

  async enqueue<T = unknown>(
    input: QueueJobInput<T>
  ): Promise<QueueJobResult> {
    this.ensureQueueName(input.queueName);
    const queue = this.getQueue(input.queueName);
    if (!queue) {
      return {
        queued: false,
        queueName: input.queueName,
        jobId: null,
        reason: "disabled",
      };
    }

    let job;
    try {
      const addJob = queue.add(input.jobName, input.payload, {
        jobId: input.idempotencyKey || undefined,
        attempts: input.attempts,
      });
      addJob.catch(() => undefined);
      job = await this.withQueueTimeout(addJob, input.queueName);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("queue_publish_timeout:")
      ) {
        this.queues.delete(input.queueName);
        queue.disconnect().catch(() => undefined);
      }

      throw new HttpError(
        503,
        "Não foi possível publicar o evento na fila assíncrona.",
        {
          errorCode: "queue_publish_failed",
          queueName: input.queueName,
          diagnostic: {
            message: error instanceof Error ? error.message : String(error),
          },
        }
      );
    }

    return {
      queued: true,
      queueName: input.queueName,
      jobId: job.id || null,
    };
  }

  async enqueueRequired<T = unknown>(input: QueueJobInput<T>) {
    const result = await this.enqueue(input);
    if (!result.queued) {
      throw new HttpError(503, "Fila assíncrona indisponível.", {
        errorCode: "queue_unavailable",
        queueName: input.queueName,
      });
    }
    return result;
  }

  async getQueueStatus(name: IntegrationQueueName) {
    const queue = this.getQueue(name);
    if (!queue) {
      return {
        queueName: name,
        configured: false,
        counts: null,
        oldestJobAgeMs: null,
      };
    }

    const counts = await queue.getJobCounts(
      "waiting",
      "active",
      "completed",
      "failed",
      "delayed",
      "paused",
      "prioritized",
      "waiting-children"
    );
    const pendingJobs = await queue.getJobs(
      ["waiting", "delayed", "failed"],
      0,
      100,
      true
    );
    const oldestTimestamp = pendingJobs.reduce<number | null>(
      (current, job) =>
        current === null || job.timestamp < current ? job.timestamp : current,
      null
    );

    return {
      queueName: name,
      configured: true,
      counts: {
        ...counts,
        stalled: 0,
      },
      oldestJobAgeMs: oldestTimestamp ? Date.now() - oldestTimestamp : null,
    };
  }

  async getQueuesStatus(names: readonly IntegrationQueueName[]) {
    return Promise.all(names.map(name => this.getQueueStatus(name)));
  }

  async onModuleDestroy() {
    await Promise.all([...this.queues.values()].map(queue => queue.close()));
  }

  private withQueueTimeout<T>(
    operation: Promise<T>,
    queueName: IntegrationQueueName
  ) {
    let timeout: ReturnType<typeof setTimeout>;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(
        () =>
          reject(
            new Error(
              `queue_publish_timeout:${queueName}:${QUEUE_OPERATION_TIMEOUT_MS}`
            )
          ),
        QUEUE_OPERATION_TIMEOUT_MS
      );
    });

    return Promise.race([operation, timeoutPromise]).finally(() =>
      clearTimeout(timeout)
    );
  }
}
