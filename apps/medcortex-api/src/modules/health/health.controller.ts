import { Controller, Get, Inject } from "@nestjs/common";
import { buildServiceHealthPayload } from "../../logging/health.js";
import { RedisCacheService } from "../cache/redis-cache.service.js";
import { INTEGRATION_QUEUE_NAMES } from "../queues/queue.names.js";
import { getQueueRegistry } from "../queues/queue.registry.js";
import { QueueService } from "../queues/queue.service.js";
import { PostgresDatabase } from "../persistence/postgres/postgres.database.js";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(RedisCacheService)
    private readonly cache: RedisCacheService,
    @Inject(QueueService)
    private readonly queues: QueueService,
    @Inject(PostgresDatabase)
    private readonly postgres: PostgresDatabase
  ) {}

  @Get()
  getHealth() {
    return buildServiceHealthPayload();
  }

  @Get("redis")
  getRedisHealth() {
    return this.cache.ping();
  }

  @Get("postgres")
  getPostgresHealth() {
    return this.postgres.ping();
  }

  @Get("queues")
  async getQueuesHealth() {
    return {
      registry: getQueueRegistry(),
      queues: await this.queues.getQueuesStatus(INTEGRATION_QUEUE_NAMES),
    };
  }

  @Get("workers")
  getWorkersHealth() {
    return {
      role: "expected",
      queues: getQueueRegistry().map(queue => ({
        queueName: queue.name,
        workerRole: queue.role,
        concurrency: queue.concurrency,
      })),
    };
  }
}
