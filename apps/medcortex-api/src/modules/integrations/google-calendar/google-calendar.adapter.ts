import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import { createIntegrationEvent, toIntegrationEnvironment } from "../integration-event.js";
import type {
  CalendarEventInput,
  CalendarEventResult,
  CalendarProviderPort,
} from "./calendar-provider.port.js";

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
) {
  const value = headers[name.toLowerCase()] || headers[name];
  return Array.isArray(value) ? value[0] : value;
}

@Injectable()
export class GoogleCalendarAdapter implements CalendarProviderPort {
  async createEvent(
    _input: CalendarEventInput
  ): Promise<CalendarEventResult> {
    throw new HttpError(
      501,
      "Google Calendar ainda não possui criação de evento implementada."
    );
  }

  async updateEvent(
    _externalEventId: string,
    _input: CalendarEventInput
  ): Promise<CalendarEventResult> {
    throw new HttpError(
      501,
      "Google Calendar ainda não possui atualização de evento implementada."
    );
  }

  async parseWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
    requestId: string
  ) {
    if (!config.googleCalendarWebhookToken) {
      throw new HttpError(
        503,
        "GOOGLE_CALENDAR_WEBHOOK_TOKEN não está configurado."
      );
    }

    const channelToken = getHeader(headers, "x-goog-channel-token");
    if (channelToken !== config.googleCalendarWebhookToken) {
      throw new HttpError(401, "Webhook do Google Calendar não autorizado.");
    }

    const resourceId = String(getHeader(headers, "x-goog-resource-id") || "");
    const channelId = String(getHeader(headers, "x-goog-channel-id") || "");
    const eventType = String(
      getHeader(headers, "x-goog-resource-state") || "unknown"
    );
    const idempotencyKey = createHash("sha256")
      .update(`google-calendar:${channelId}:${resourceId}:${eventType}`)
      .digest("hex");

    return createIntegrationEvent({
      provider: "google-calendar" as const,
      eventType,
      environment: toIntegrationEnvironment(config.appEnvironment),
      idempotencyKey,
      clinicId: null,
      payload: {
        headers,
        rawBody: rawBody || null,
      },
      receivedAt: new Date().toISOString(),
      requestId,
    });
  }
}
