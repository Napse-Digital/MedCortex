import type { IntegrationEvent } from "../integration-event.js";

export const CALENDAR_PROVIDER = Symbol("CALENDAR_PROVIDER");

export type CalendarEventInput = Record<string, unknown>;
export type CalendarEventResult = Record<string, unknown>;

export interface CalendarProviderPort {
  createEvent(input: CalendarEventInput): Promise<CalendarEventResult>;
  updateEvent(
    externalEventId: string,
    input: CalendarEventInput
  ): Promise<CalendarEventResult>;
  parseWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
    requestId: string
  ): Promise<IntegrationEvent>;
}

