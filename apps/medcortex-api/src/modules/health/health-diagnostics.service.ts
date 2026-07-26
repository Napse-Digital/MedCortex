import { Inject, Injectable } from "@nestjs/common";
import { config } from "../../config.js";
import {
  CORTEXOS_API_ROLE,
  CORTEXOS_API_SERVICE_NAME,
} from "../../service-identity.js";
import { RedisCacheService } from "../cache/redis-cache.service.js";
import { INTEGRATION_QUEUE_NAMES } from "../queues/queue.names.js";
import { getQueueRegistry } from "../queues/queue.registry.js";
import { QueueService } from "../queues/queue.service.js";
import { PostgresDatabase } from "../persistence/postgres/postgres.database.js";

type ProbeStatus = "ok" | "error" | "disabled";

async function safeProbe<T>(
  probe: () => Promise<T>,
  onFailure: T
): Promise<T> {
  try {
    return await probe();
  } catch {
    return onFailure;
  }
}

@Injectable()
export class HealthDiagnosticsService {
  constructor(
    @Inject(RedisCacheService)
    private readonly cache: RedisCacheService,
    @Inject(QueueService)
    private readonly queues: QueueService,
    @Inject(PostgresDatabase)
    private readonly postgres: PostgresDatabase
  ) {}

  async getDiagnostics() {
    const [postgres, redis, queues] = await Promise.all([
      safeProbe(
        async () => {
          const result = await this.postgres.ping();
          return {
            status: (result.ok ? "ok" : "error") as ProbeStatus,
            latencyMs: result.latencyMs as number | null,
          };
        },
        { status: "error" as ProbeStatus, latencyMs: null }
      ),
      safeProbe(
        async () => {
          const result = await this.cache.ping();
          return {
            status: (
              result.configured ? (result.ok ? "ok" : "error") : "disabled"
            ) as ProbeStatus,
            latencyMs:
              "durationMs" in result && typeof result.durationMs === "number"
                ? (result.durationMs as number | null)
                : null,
          };
        },
        {
          status: (config.redisUrl ? "error" : "disabled") as ProbeStatus,
          latencyMs: null,
        }
      ),
      safeProbe(
        async () => {
          const statuses = await this.queues.getQueuesStatus(
            INTEGRATION_QUEUE_NAMES
          );
          const configured = statuses.some(queue => queue.configured);
          return {
            status: (configured ? "ok" : "disabled") as ProbeStatus,
            items: statuses.map(queue => ({
              queueName: queue.queueName,
              configured: queue.configured,
              counts: queue.counts,
              oldestJobAgeMs: queue.oldestJobAgeMs,
            })),
          };
        },
        {
          status: (config.redisUrl ? "error" : "disabled") as ProbeStatus,
          items: [],
        }
      ),
    ]);

    const healthy =
      postgres.status === "ok" &&
      redis.status !== "error" &&
      queues.status !== "error";

    return {
      ok: healthy,
      diagnosticsVersion: 1,
      generatedAt: new Date().toISOString(),
      service: {
        name: CORTEXOS_API_SERVICE_NAME,
        role: CORTEXOS_API_ROLE,
        environment: config.appEnvironment,
      },
      dependencies: {
        postgres,
        redis,
        queues,
      },
      workers: {
        enabled: Boolean(config.redisUrl),
        role: config.workerRole,
        queues: getQueueRegistry().map(queue => ({
          queueName: queue.name,
          workerRole: queue.role,
          concurrency: queue.concurrency,
        })),
      },
      capabilities: {
        whatsappWorkers: config.whatsappEnableWorkers,
        whatsappAgent: config.whatsappEnableAgent,
        meta: Boolean(config.metaAppId && config.metaAppSecret),
        gemini: Boolean(config.geminiApiKey),
        asaas: Boolean(config.asaasApiKey),
        googleOAuth: Boolean(
          config.googleCalendarClientId && config.googleCalendarClientSecret
        ),
      },
    };
  }
}
