import { resolveDatabaseUrl } from "./database-url.js";

function readOptionalEnv(name: string, fallbacks: string[] = []) {
  const names = [name, ...fallbacks];

  for (const candidate of names) {
    const value = process.env[candidate]?.trim();
    if (value) return value;
  }

  return undefined;
}

function readPort(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readPositiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readNonNegativeInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function readBoolean(value: string | undefined, fallback = false) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  if (!normalized) return fallback;
  if (normalized === "1" || normalized === "true" || normalized === "yes") {
    return true;
  }
  if (normalized === "0" || normalized === "false" || normalized === "no") {
    return false;
  }
  return fallback;
}

export type AppEnvironment = "local" | "homolog" | "production";
export type WhatsAppProviderName = "meta" | "evolution";

function normalizeEnvironment(
  value: string | undefined
): AppEnvironment {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  if (
    normalized === "local" ||
    normalized === "homolog" ||
    normalized === "production"
  ) {
    return normalized;
  }

  return process.env.NODE_ENV === "production" ? "production" : "local";
}

function normalizeWhatsAppProvider(
  value: string | undefined
): WhatsAppProviderName {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  if (normalized === "evolution") return "evolution";
  return "meta";
}

function normalizeOrigin(value: string, name: string) {
  try {
    return new URL(value).origin.replace(/\/+$/, "");
  } catch {
    throw new Error(
      `Environment variable ${name} must be an absolute origin URL.`
    );
  }
}

function readOptionalOriginEnv(name: string, fallbacks: string[] = []) {
  const value = readOptionalEnv(name, fallbacks);
  return value ? normalizeOrigin(value, name) : undefined;
}

function normalizeAbsoluteUrl(value: string, name: string) {
  try {
    return new URL(value).toString();
  } catch {
    throw new Error(
      `Environment variable ${name} must be an absolute URL.`
    );
  }
}

function readOptionalAbsoluteUrlEnv(name: string, fallbacks: string[] = []) {
  const value = readOptionalEnv(name, fallbacks);
  return value ? normalizeAbsoluteUrl(value, name) : undefined;
}

function readCsv(value: string | undefined, fallback: string[]) {
  const source = value?.trim();
  if (!source) return fallback;

  const parsed = source
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);

  return parsed.length ? parsed : fallback;
}

const appEnvironment = normalizeEnvironment(
  readOptionalEnv("APP_ENV", ["VITE_APP_ENV", "NODE_ENV"])
);

const defaultAsaasApiBaseUrl =
  appEnvironment === "production"
    ? "https://api.asaas.com/v3"
    : "https://api-sandbox.asaas.com/v3";

export const config = {
  appEnvironment,
  port: readPort(process.env.CORTEXOS_API_PORT, 3002),
  databaseUrl: resolveDatabaseUrl(),
  databaseSsl: readBoolean(process.env.DATABASE_SSL, appEnvironment !== "local"),
  sessionCookieName:
    readOptionalEnv("SESSION_COOKIE_NAME") || "medcortex_session",
  csrfCookieName: readOptionalEnv("CSRF_COOKIE_NAME") || "medcortex_csrf",
  authBootstrapToken: readOptionalEnv("AUTH_BOOTSTRAP_TOKEN"),
  publicSignupEnabled: readBoolean(
    process.env.PUBLIC_SIGNUP_ENABLED,
    appEnvironment === "local"
  ),
  publicSignupEmailHourlyLimit: readPositiveInteger(
    process.env.PUBLIC_SIGNUP_EMAIL_HOURLY_LIMIT,
    3
  ),
  publicSignupIpHourlyLimit: readPositiveInteger(
    process.env.PUBLIC_SIGNUP_IP_HOURLY_LIMIT,
    10
  ),
  sessionTtlHours: readPositiveInteger(process.env.SESSION_TTL_HOURS, 168),
  trustProxyHops: readNonNegativeInteger(
    process.env.TRUST_PROXY_HOPS,
    appEnvironment === "local" ? 0 : 1
  ),
  rateLimitKeySecret:
    readOptionalEnv("RATE_LIMIT_KEY_SECRET") ||
    (appEnvironment === "local"
      ? "medcortex-local-rate-limit-key-change-me"
      : ""),
  diagnosticsToken:
    readOptionalEnv("DIAGNOSTICS_TOKEN") ||
    (appEnvironment === "local"
      ? "medcortex-local-diagnostics-token-change-me"
      : ""),
  smtpHost: readOptionalEnv("SMTP_HOST"),
  smtpPort: readPort(process.env.SMTP_PORT, 587),
  smtpSecure: readBoolean(process.env.SMTP_SECURE, false),
  smtpUser: readOptionalEnv("SMTP_USER"),
  smtpPassword: readOptionalEnv("SMTP_PASSWORD"),
  emailFrom: readOptionalEnv("EMAIL_FROM"),
  publicLandingOrigin: readOptionalOriginEnv("PUBLIC_LANDING_ORIGIN", [
    "VITE_PUBLIC_LANDING_ORIGIN",
  ]),
  publicAppOrigin: readOptionalOriginEnv("PUBLIC_APP_ORIGIN", [
    "VITE_PUBLIC_APP_ORIGIN",
  ]),
  publicWaOrigin: readOptionalOriginEnv("PUBLIC_WA_ORIGIN", [
    "VITE_INTERNAL_SERVICE_ORIGIN",
  ]),
  metaWebhookVerifyToken: process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() || "",
  metaWebhookAppSecret:
    readOptionalEnv("META_WEBHOOK_APP_SECRET", ["META_APP_SECRET"]) || "",
  metaAppId: readOptionalEnv("META_APP_ID"),
  metaAppSecret: readOptionalEnv("META_APP_SECRET"),
  metaGraphVersion: process.env.META_GRAPH_VERSION?.trim() || "v23.0",
  metaEmbeddedSignupConfigId: readOptionalEnv("META_EMBEDDED_SIGNUP_CONFIG_ID"),
  metaEmbeddedSignupRedirectUri: readOptionalAbsoluteUrlEnv(
    "META_EMBEDDED_SIGNUP_REDIRECT_URI"
  ),
  metaEmbeddedSignupScopes: readCsv(process.env.META_EMBEDDED_SIGNUP_SCOPES, []),
  whatsappTokenEncryptionKey: readOptionalEnv("WHATSAPP_TOKEN_ENCRYPTION_KEY"),
  whatsappEnableWorkers: readBoolean(
    process.env.WHATSAPP_ENABLE_WORKERS,
    false
  ),
  whatsappEnableAgent: readBoolean(process.env.WHATSAPP_ENABLE_AGENT, false),
  whatsappDrainToken:
    readOptionalEnv("WHATSAPP_DRAIN_TOKEN") || "",
  whatsappDrainBatchSize: readPositiveInteger(
    process.env.WHATSAPP_DRAIN_BATCH_SIZE,
    10
  ),
  whatsappAgentHistoryLimit: readPositiveInteger(
    process.env.WHATSAPP_AGENT_HISTORY_LIMIT,
    16
  ),
  whatsappAgentModel: readOptionalEnv("WHATSAPP_AGENT_MODEL"),
  whatsappProvider: normalizeWhatsAppProvider(
    readOptionalEnv("WHATSAPP_PROVIDER")
  ),
  evolutionApiBaseUrl: readOptionalOriginEnv("EVOLUTION_API_BASE_URL"),
  evolutionApiKey: readOptionalEnv("EVOLUTION_API_KEY"),
  evolutionInstancePrefix:
    readOptionalEnv("EVOLUTION_INSTANCE_PREFIX") || "cc",
  evolutionWebhookToken: readOptionalEnv("EVOLUTION_WEBHOOK_TOKEN"),
  evolutionWebhookEvents: readCsv(
    process.env.EVOLUTION_WEBHOOK_EVENTS,
    ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "SEND_MESSAGE", "CONNECTION_UPDATE"]
  ),
  geminiApiKey: readOptionalEnv("GEMINI_API_KEY"),
  redisUrl: readOptionalEnv("REDIS_URL"),
  redisQueuePrefix:
    readOptionalEnv("REDIS_QUEUE_PREFIX") || `bull:${appEnvironment}`,
  redisCachePrefix:
    readOptionalEnv("REDIS_CACHE_PREFIX") || `cc:${appEnvironment}:cache`,
  cacheDefaultTtlSeconds: readPositiveInteger(
    process.env.CACHE_DEFAULT_TTL_SECONDS,
    60
  ),
  workerRole: readOptionalEnv("WORKER_ROLE") || "all",
  workerBillingConcurrency: readPositiveInteger(
    process.env.WORKER_BILLING_CONCURRENCY,
    5
  ),
  workerCalendarConcurrency: readPositiveInteger(
    process.env.WORKER_CALENDAR_CONCURRENCY,
    5
  ),
  workerWhatsappConcurrency: readPositiveInteger(
    process.env.WORKER_WHATSAPP_CONCURRENCY,
    10
  ),
  workerNotificationsConcurrency: readPositiveInteger(
    process.env.WORKER_NOTIFICATIONS_CONCURRENCY,
    10
  ),
  workerAiConcurrency: readPositiveInteger(
    process.env.WORKER_AI_CONCURRENCY,
    2
  ),
  asaasApiBaseUrl:
    readOptionalEnv("ASAAS_API_BASE_URL") || defaultAsaasApiBaseUrl,
  asaasApiKey: readOptionalEnv("ASAAS_API_KEY"),
  asaasWebhookToken: readOptionalEnv("ASAAS_WEBHOOK_TOKEN"),
  googleCalendarClientId: readOptionalEnv("GOOGLE_CALENDAR_CLIENT_ID"),
  googleCalendarClientSecret: readOptionalEnv("GOOGLE_CALENDAR_CLIENT_SECRET"),
  googleCalendarWebhookToken: readOptionalEnv("GOOGLE_CALENDAR_WEBHOOK_TOKEN"),
  logLevel: process.env.CORTEXOS_API_LOG_LEVEL?.trim() || "info",
};

export function validateDiagnosticsConfig() {
  if (
    config.appEnvironment !== "local" &&
    config.diagnosticsToken.length < 32
  ) {
    throw new Error(
      "Environment variable DIAGNOSTICS_TOKEN must have at least 32 characters outside local."
    );
  }
}

const META_EMBEDDED_SIGNUP_CALLBACK_PATH =
  "/integrations/whatsapp/meta/callback";
const META_EMBEDDED_SIGNUP_INVALID_SCOPES = new Set(["business_management"]);

function isNumericMetaIdentifier(value: string | undefined) {
  return Boolean(value && /^\d+$/.test(value));
}

function normalizeMetaScope(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function getInvalidMetaEmbeddedSignupScopes(scopes: string[]) {
  return scopes.filter(scope =>
    META_EMBEDDED_SIGNUP_INVALID_SCOPES.has(normalizeMetaScope(scope))
  );
}

function isPlaceholderMetaConfigId(value: string | undefined) {
  const normalized = String(value || "").trim();
  return normalized === "1234567890" || /^0+$/.test(normalized);
}

function getExpectedMetaRedirectOrigin() {
  if (config.publicAppOrigin) return config.publicAppOrigin;
  if (config.appEnvironment === "local") {
    return "https://localhost:3000";
  }
  return undefined;
}

export type MetaEmbeddedSignupConfigIssue = {
  field: string;
  message: string;
  value?: string;
  expected?: string;
};

export function getMetaEmbeddedSignupConfigIssues() {
  const issues: MetaEmbeddedSignupConfigIssue[] = [];
  const invalidLegacyScopes = getInvalidMetaEmbeddedSignupScopes(
    config.metaEmbeddedSignupScopes
  );

  if (!config.metaAppId) {
    issues.push({
      field: "META_APP_ID",
      message:
        "META_APP_ID precisa ser configurado para iniciar o onboarding oficial da Meta.",
    });
  } else if (!isNumericMetaIdentifier(config.metaAppId)) {
    issues.push({
      field: "META_APP_ID",
      message: "META_APP_ID precisa ser um identificador numérico da Meta.",
      value: config.metaAppId,
    });
  }

  if (!config.metaAppSecret) {
    issues.push({
      field: "META_APP_SECRET",
      message:
        "META_APP_SECRET precisa ser configurado antes de iniciar o onboarding oficial da Meta.",
    });
  }

  if (!config.metaEmbeddedSignupConfigId) {
    issues.push({
      field: "META_EMBEDDED_SIGNUP_CONFIG_ID",
      message:
        "META_EMBEDDED_SIGNUP_CONFIG_ID precisa ser configurado com o config_id real do Embedded Signup.",
    });
  } else if (isPlaceholderMetaConfigId(config.metaEmbeddedSignupConfigId)) {
    issues.push({
      field: "META_EMBEDDED_SIGNUP_CONFIG_ID",
      message:
        "META_EMBEDDED_SIGNUP_CONFIG_ID ainda está com valor placeholder e precisa ser substituído pelo config_id real do Embedded Signup.",
      value: config.metaEmbeddedSignupConfigId,
    });
  } else if (!isNumericMetaIdentifier(config.metaEmbeddedSignupConfigId)) {
    issues.push({
      field: "META_EMBEDDED_SIGNUP_CONFIG_ID",
      message:
        "META_EMBEDDED_SIGNUP_CONFIG_ID precisa ser um identificador numérico da Meta.",
      value: config.metaEmbeddedSignupConfigId,
    });
  }

  if (!config.metaEmbeddedSignupRedirectUri) {
    issues.push({
      field: "META_EMBEDDED_SIGNUP_REDIRECT_URI",
      message:
        "META_EMBEDDED_SIGNUP_REDIRECT_URI precisa ser configurado com o callback oficial da aplicação.",
    });
  } else {
    const redirectUrl = new URL(config.metaEmbeddedSignupRedirectUri);
    const expectedOrigin = getExpectedMetaRedirectOrigin();

    if (expectedOrigin && redirectUrl.origin !== expectedOrigin) {
      issues.push({
        field: "META_EMBEDDED_SIGNUP_REDIRECT_URI",
        message: `META_EMBEDDED_SIGNUP_REDIRECT_URI precisa usar a origem ${expectedOrigin} neste ambiente.`,
        value: redirectUrl.origin,
        expected: expectedOrigin,
      });
    }

    if (redirectUrl.pathname !== META_EMBEDDED_SIGNUP_CALLBACK_PATH) {
      issues.push({
        field: "META_EMBEDDED_SIGNUP_REDIRECT_URI",
        message: `META_EMBEDDED_SIGNUP_REDIRECT_URI precisa apontar para ${META_EMBEDDED_SIGNUP_CALLBACK_PATH}.`,
        value: redirectUrl.pathname,
        expected: META_EMBEDDED_SIGNUP_CALLBACK_PATH,
      });
    }
  }

  if (invalidLegacyScopes.length) {
    issues.push({
      field: "META_EMBEDDED_SIGNUP_SCOPES",
      message:
        "META_EMBEDDED_SIGNUP_SCOPES não pode incluir business_management no Embedded Signup. Deixe o config_id governar as permissões oficiais da Meta.",
      value: invalidLegacyScopes.join(","),
    });
  }

  return issues;
}

function validateConfig() {
  if (config.whatsappEnableAgent) {
    throw new Error(
      "WHATSAPP_ENABLE_AGENT must remain false until the LangGraph runtime change is specified and validated."
    );
  }

  if (config.whatsappProvider === "evolution") {
    if (!config.evolutionApiBaseUrl) {
      throw new Error(
        "Environment variable EVOLUTION_API_BASE_URL is required when WHATSAPP_PROVIDER=evolution."
      );
    }

    if (!config.evolutionApiKey) {
      throw new Error(
        "Environment variable EVOLUTION_API_KEY is required when WHATSAPP_PROVIDER=evolution."
      );
    }

    if (!config.evolutionWebhookToken) {
      throw new Error(
        "Environment variable EVOLUTION_WEBHOOK_TOKEN is required when WHATSAPP_PROVIDER=evolution."
      );
    }
  }

  if (config.appEnvironment === "local") {
    return;
  }

  if (config.rateLimitKeySecret.length < 32) {
    throw new Error(
      "Environment variable RATE_LIMIT_KEY_SECRET must have at least 32 characters outside local."
    );
  }

  if (!config.publicAppOrigin) {
    throw new Error(
      "Environment variable PUBLIC_APP_ORIGIN is required outside local."
    );
  }

  if (!config.publicLandingOrigin) {
    throw new Error(
      "Environment variable PUBLIC_LANDING_ORIGIN is required outside local."
    );
  }

  if (!config.publicWaOrigin) {
    throw new Error(
      "Environment variable PUBLIC_WA_ORIGIN is required outside local."
    );
  }

}

validateConfig();
