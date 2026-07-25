import { config } from "../config.js";
import { getQueueRegistry } from "../modules/queues/queue.registry.js";
import {
  CORTEXOS_API_ROLE,
  CORTEXOS_API_SERVICE_NAME,
} from "../service-identity.js";

export function buildServiceHealthPayload() {
  const redisConfigured = Boolean(config.redisUrl);

  return {
    ok: true,
    service: CORTEXOS_API_SERVICE_NAME,
    role: CORTEXOS_API_ROLE,
    appEnvironment: config.appEnvironment,
    whatsapp: {
      publicRuntime: "node",
      workersEnabled: config.whatsappEnableWorkers,
      agentEnabled: config.whatsappEnableAgent,
      drainBatchSize: config.whatsappDrainBatchSize,
    },
    queues: {
      provider: "bullmq",
      backendRedisConfigured: redisConfigured,
      workerRedisExpected: redisConfigured,
      queuePrefix: config.redisQueuePrefix,
      cachePrefix: config.redisCachePrefix,
      registry: getQueueRegistry(),
      deadLetterConfigured: false,
    },
    persistence: {
      provider: "postgresql",
      configured: Boolean(config.databaseUrl),
    },
    integrations: {
      metaConfigured: Boolean(config.metaAppId && config.metaAppSecret),
      geminiConfigured: Boolean(config.geminiApiKey),
      asaasConfigured: Boolean(config.asaasApiKey),
      googleCalendarConfigured: Boolean(
        config.googleCalendarClientId && config.googleCalendarClientSecret
      ),
    },
  };
}
