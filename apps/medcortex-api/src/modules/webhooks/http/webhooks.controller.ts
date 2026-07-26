import { Inject, Controller, Param, Post, Req, HttpCode } from "@nestjs/common";
import type { Request } from "express";
import { getRequestId } from "../../../common/http/request-id.middleware.js";
import { getTrustedClientIp } from "../../../common/security/client-ip.js";
import { BillingModuleService } from "../../billing/application/billing.service.js";
import {
  CALENDAR_PROVIDER,
  type CalendarProviderPort,
} from "../../integrations/google-calendar/calendar-provider.port.js";
import {
  QUEUE_PUBLISHER,
  type QueuePublisherPort,
} from "../../queues/queue.publisher.js";
import type { WhatsAppService } from "../../whatsapp/service.js";
import { WHATSAPP_SERVICE } from "../../whatsapp/whatsapp.tokens.js";
import { RateLimitService } from "../../security/rate-limit.service.js";
import { RATE_LIMIT_POLICIES } from "../../security/rate-limit.types.js";

function getRawBody(request: Request) {
  const rawBody = (request as Request & { rawBody?: Buffer }).rawBody;
  if (Buffer.isBuffer(rawBody)) return rawBody.toString("utf8");
  if (typeof rawBody === "string") return rawBody;
  if (request.body && typeof request.body === "object") {
    return JSON.stringify(request.body);
  }
  return "";
}

function extractSignatureHeader(
  headers: Record<string, string | string[] | undefined>
) {
  const primary = headers["x-hub-signature-256"];
  const fallback = headers["x-hub-signature"];
  const value = Array.isArray(primary)
    ? primary[0]
    : primary || (Array.isArray(fallback) ? fallback[0] : fallback);
  const normalized = String(value || "").trim();
  return normalized || undefined;
}

@Controller("webhooks")
export class WebhooksController {
  constructor(
    @Inject(WHATSAPP_SERVICE)
    private readonly whatsAppService: WhatsAppService,
    @Inject(BillingModuleService)
    private readonly billingService: BillingModuleService,
    @Inject(CALENDAR_PROVIDER)
    private readonly calendarProvider: CalendarProviderPort,
    @Inject(QUEUE_PUBLISHER)
    private readonly queuePublisher: QueuePublisherPort,
    @Inject(RateLimitService)
    private readonly rateLimits: RateLimitService
  ) {}

  private limitProvider(request: Request, provider: string) {
    return this.rateLimits.assertWithinLimit(RATE_LIMIT_POLICIES.provider, {
      provider,
      ip: getTrustedClientIp(request),
    });
  }

  @Post("meta")
  @HttpCode(200)
  async receiveMeta(@Req() request: Request) {
    await this.limitProvider(request, "meta");
    return this.whatsAppService.ingestWebhook(
      getRawBody(request),
      extractSignatureHeader(request.headers)
    );
  }

  @Post("evolution")
  @HttpCode(200)
  async receiveEvolution(@Req() request: Request) {
    await this.limitProvider(request, "evolution");
    return this.whatsAppService.ingestEvolutionWebhook({
      rawBody: getRawBody(request),
      headers: request.headers,
    });
  }

  @Post("evolution/:eventSlug")
  @HttpCode(200)
  async receiveEvolutionEvent(
    @Req() request: Request,
    @Param("eventSlug") eventSlug: string
  ) {
    await this.limitProvider(request, "evolution");
    return this.whatsAppService.ingestEvolutionWebhook({
      rawBody: getRawBody(request),
      headers: request.headers,
      eventSlug,
    });
  }

  @Post("asaas")
  @HttpCode(200)
  async receiveAsaas(@Req() request: Request) {
    await this.limitProvider(request, "asaas");
    return this.billingService.ingestProviderWebhook({
      provider: "asaas",
      rawBody: getRawBody(request),
      headers: request.headers,
      requestId: getRequestId(request),
    });
  }

  @Post("google-calendar")
  @HttpCode(200)
  async receiveGoogleCalendar(@Req() request: Request) {
    await this.limitProvider(request, "google-calendar");
    const event = await this.calendarProvider.parseWebhook(
      getRawBody(request),
      request.headers,
      getRequestId(request)
    );
    const queued = await this.queuePublisher.publishEvent(
      "calendar-sync-events",
      event
    );
    return { received: true, queued };
  }
}
