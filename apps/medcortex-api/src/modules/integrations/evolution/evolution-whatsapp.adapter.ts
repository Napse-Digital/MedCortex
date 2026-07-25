import { HttpError } from "../../../errors.js";

export type EvolutionAdapterConfig = {
  baseUrl?: string;
  apiKey?: string;
};

export type EvolutionInstanceResult = {
  alreadyExists: boolean;
  raw: unknown;
};

export type EvolutionWebhookSettings = {
  instanceName: string;
  url: string;
  token: string;
  events: string[];
  webhookByEvents?: boolean;
  webhookBase64?: boolean;
};

export type EvolutionSendTextInput = {
  instanceName: string;
  number: string;
  text: string;
};

export type EvolutionSendTextResult = {
  providerMessageId: string;
  raw: unknown;
};

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getProviderMessageId(payload: unknown) {
  const root = isRecord(payload) ? payload : {};
  const key = isRecord(root.key) ? root.key : {};
  return cleanString(key.id) || cleanString(root.id);
}

function isAlreadyExistsResponse(statusCode: number, payload: unknown) {
  if (statusCode !== 400 && statusCode !== 409) return false;
  const raw = JSON.stringify(payload || {}).toLowerCase();
  return (
    raw.includes("already") ||
    raw.includes("exists") ||
    raw.includes("exist") ||
    raw.includes("ja existe") ||
    raw.includes("já existe")
  );
}

export class EvolutionWhatsAppAdapter {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(config: EvolutionAdapterConfig) {
    this.baseUrl = cleanString(config.baseUrl).replace(/\/+$/, "");
    this.apiKey = cleanString(config.apiKey);
  }

  isConfigured() {
    return Boolean(this.baseUrl && this.apiKey);
  }

  private ensureConfigured() {
    if (!this.isConfigured()) {
      throw new HttpError(
        503,
        "Evolution API não está configurada para este ambiente."
      );
    }
  }

  private buildUrl(path: string) {
    this.ensureConfigured();
    return `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  }

  private async requestJson<T>(
    path: string,
    init: {
      method: "GET" | "POST";
      body?: unknown;
    }
  ): Promise<T> {
    const response = await fetch(this.buildUrl(path), {
      method: init.method,
      headers: {
        "Content-Type": "application/json",
        apikey: this.apiKey,
      },
      body:
        init.body === undefined ? undefined : JSON.stringify(init.body),
    });

    let payload: unknown = null;
    const text = await response.text();
    if (text.trim()) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { raw: text };
      }
    }

    if (!response.ok) {
      throw new HttpError(
        response.status >= 500 ? 502 : response.status,
        "Evolution API rejeitou a operação do WhatsApp.",
        {
          statusCode: response.status,
          response: payload,
        }
      );
    }

    return payload as T;
  }

  async createBusinessInstance(input: {
    instanceName: string;
    webhookUrl?: string;
    webhookToken?: string;
    webhookEvents?: string[];
  }): Promise<EvolutionInstanceResult> {
    const webhook =
      input.webhookUrl && input.webhookEvents?.length
        ? {
            url: input.webhookUrl,
            byEvents: true,
            base64: false,
            headers: input.webhookToken
              ? {
                  authorization: `Bearer ${input.webhookToken}`,
                  "Content-Type": "application/json",
                }
              : undefined,
            events: input.webhookEvents,
          }
        : undefined;

    try {
      const raw = await this.requestJson<unknown>("/instance/create", {
        method: "POST",
        body: {
          instanceName: input.instanceName,
          integration: "WHATSAPP-BUSINESS",
          qrcode: false,
          webhook,
        },
      });
      return { alreadyExists: false, raw };
    } catch (error) {
      if (
        error instanceof HttpError &&
        isAlreadyExistsResponse(error.statusCode, error.details)
      ) {
        return { alreadyExists: true, raw: error.details };
      }
      throw error;
    }
  }

  connectInstance(instanceName: string) {
    return this.requestJson<unknown>(
      `/instance/connect/${encodeURIComponent(instanceName)}`,
      { method: "GET" }
    );
  }

  getConnectionState(instanceName: string) {
    return this.requestJson<unknown>(
      `/instance/connectionState/${encodeURIComponent(instanceName)}`,
      { method: "GET" }
    );
  }

  setWebhook(input: EvolutionWebhookSettings) {
    return this.requestJson<unknown>(
      `/webhook/set/${encodeURIComponent(input.instanceName)}`,
      {
        method: "POST",
        body: {
          enabled: true,
          url: input.url,
          webhookByEvents: input.webhookByEvents ?? true,
          webhookBase64: input.webhookBase64 ?? false,
          events: input.events,
        },
      }
    );
  }

  async sendText(input: EvolutionSendTextInput): Promise<EvolutionSendTextResult> {
    const raw = await this.requestJson<unknown>(
      `/message/sendText/${encodeURIComponent(input.instanceName)}`,
      {
        method: "POST",
        body: {
          number: input.number,
          text: input.text,
        },
      }
    );
    const providerMessageId = getProviderMessageId(raw);
    if (!providerMessageId) {
      throw new HttpError(
        502,
        "Evolution API confirmou o envio, mas não retornou o identificador da mensagem.",
        raw
      );
    }
    return { providerMessageId, raw };
  }
}
