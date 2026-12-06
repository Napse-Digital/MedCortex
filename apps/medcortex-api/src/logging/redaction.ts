const LOG_REDACTION_CENSOR = "[REDACTED]";
const LOG_CIRCULAR_CENSOR = "[CIRCULAR]";
const LOG_DEPTH_CENSOR = "[TRUNCATED]";
const MAX_LOG_DEPTH = 8;
const MAX_SAFE_CODE_LENGTH = 80;

const SENSITIVE_LOG_KEYS = new Set([
  "authorization",
  "cookie",
  "setcookie",
  "password",
  "passcode",
  "secret",
  "clientsecret",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "apikey",
  "rawbody",
  "body",
  "payload",
  "content",
  "message",
  "prompt",
  "email",
  "phone",
  "telephone",
  "phonenumber",
  "taxid",
  "cpf",
  "cnpj",
  "address",
  "postalcode",
  "fullname",
  "patientname",
  "cardnumber",
  "cvv",
  "cvc",
]);

function normalizeLogKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isSensitiveLogKey(key: string) {
  return SENSITIVE_LOG_KEYS.has(normalizeLogKey(key));
}

function readSafeCode(value: unknown) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (
    !normalized ||
    normalized.length > MAX_SAFE_CODE_LENGTH ||
    !/^[a-z0-9_.:-]+$/i.test(normalized)
  ) {
    return undefined;
  }
  return normalized;
}

export function safeErrorMetadata(error: unknown) {
  if (!error || typeof error !== "object") {
    return { name: "UnknownError" };
  }

  const candidate = error as {
    name?: unknown;
    code?: unknown;
    details?: unknown;
  };
  const details =
    candidate.details && typeof candidate.details === "object"
      ? (candidate.details as Record<string, unknown>)
      : undefined;

  return {
    name: readSafeCode(candidate.name) || "Error",
    code:
      readSafeCode(candidate.code) ||
      readSafeCode(details?.errorCode) ||
      undefined,
    category: readSafeCode(details?.category),
  };
}

export function redactLogValue(value: unknown): unknown {
  const visited = new WeakSet<object>();

  function redact(current: unknown, depth: number): unknown {
    if (
      current === null ||
      current === undefined ||
      typeof current === "boolean" ||
      typeof current === "number" ||
      typeof current === "string"
    ) {
      return current;
    }

    if (typeof current === "bigint") return current.toString();
    if (current instanceof Error) return safeErrorMetadata(current);
    if (Buffer.isBuffer(current)) return LOG_REDACTION_CENSOR;
    if (current instanceof Date) return current.toISOString();
    if (typeof current !== "object") return String(current);
    if (depth >= MAX_LOG_DEPTH) return LOG_DEPTH_CENSOR;
    if (visited.has(current)) return LOG_CIRCULAR_CENSOR;

    visited.add(current);

    if (Array.isArray(current)) {
      return current.map(item => redact(item, depth + 1));
    }

    const output: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(current)) {
      output[key] = isSensitiveLogKey(key)
        ? LOG_REDACTION_CENSOR
        : redact(nestedValue, depth + 1);
    }
    return output;
  }

  return redact(value, 0);
}

export function sanitizeRequestPath(value: string | undefined) {
  const normalized = String(value || "").trim();
  const path = normalized.split(/[?#]/, 1)[0]?.trim();
  return (path || "/").slice(0, 2_048);
}

export { LOG_REDACTION_CENSOR };
